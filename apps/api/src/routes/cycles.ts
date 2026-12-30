import { Router } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import {
  addDaysISO,
  formatUTCDateToISO,
  getTodayISTString,
  isValidISODate,
  parseISODateToUTC,
  type Clock,
} from '../lib/clock.js';
import { MAX_ENTRY_PAISE, calculateCycleMetrics } from '../services/calculations.js';
import { AppError, asyncHandler } from '../middleware/errors.js';
import { makeRequireAuth, noStore } from '../middleware/auth.js';
import { serializeCycle } from './dashboard.js';

const isoDateSchema = z.string().refine(isValidISODate, 'Enter a valid date (YYYY-MM-DD).');
const uuidSchema = z.string().uuid();

const createFirstCycleSchema = z.object({
  amountPaise: z
    .number()
    .int('Amount must be integer paise.')
    .positive('Amount must be greater than ₹0.')
    .max(MAX_ENTRY_PAISE, 'Amount cannot exceed ₹10,00,000.'),
  receivedDate: isoDateSchema,
  nextExpectedDate: isoDateSchema,
});

const patchCycleSchema = z
  .object({
    startDate: isoDateSchema.optional(),
    nextExpectedDate: isoDateSchema.optional(),
  })
  .refine((d) => d.startDate !== undefined || d.nextExpectedDate !== undefined, {
    message: 'Provide at least one date to update.',
  });

const closeCycleSchema = z.object({
  amountPaise: z
    .number()
    .int('Amount must be integer paise.')
    .positive('Amount must be greater than ₹0.')
    .max(MAX_ENTRY_PAISE, 'Amount cannot exceed ₹10,00,000.'),
  receivedDate: isoDateSchema,
  nextExpectedDate: isoDateSchema,
  carryForward: z.boolean().default(true),
});

export function createCyclesRouter(db: PrismaClient, clock: Clock) {
  const router = Router();
  const requireAuth = makeRequireAuth(db, clock);

  router.use(noStore, requireAuth);

  // List past (closed) cycles with computed summary totals
  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const cycles = await db.cycle.findMany({
        where: { userId: req.auth!.id, endDate: { not: null } },
        include: {
          receipts: true,
          dailySpending: true,
        },
        orderBy: { startDate: 'desc' },
      });

      const items = cycles.map((cycle) => {
        const startISO = formatUTCDateToISO(cycle.startDate);
        const endISO = formatUTCDateToISO(cycle.endDate!);
        const metrics = calculateCycleMetrics({
          startDate: startISO,
          nextExpectedDate: formatUTCDateToISO(cycle.nextExpectedDate),
          carriedForwardPaise: cycle.carriedForwardPaise,
          receipts: cycle.receipts.map((r) => ({ amountPaise: r.amountPaise })),
          spending: cycle.dailySpending.map((s) => ({
            spendingDate: formatUTCDateToISO(s.spendingDate),
            amountPaise: s.amountPaise,
          })),
          today: endISO,
          endDate: endISO,
        });

        return {
          ...serializeCycle(cycle),
          metrics: {
            availablePaise: metrics.availablePaise,
            spentPaise: metrics.spentPaise,
            remainingPaise: metrics.remainingPaise,
            recordedDays: metrics.recordedDays,
            totalElapsedDays: metrics.totalElapsedDays,
            averagePerRecordedDayPaise: metrics.averagePerRecordedDayPaise,
          },
        };
      });

      res.json({ items });
    }),
  );

  // Get one cycle (active or past) with its records
  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      if (!uuidSchema.safeParse(req.params.id).success) {
        throw new AppError(404, 'NOT_FOUND', 'Cycle not found.');
      }
      const cycle = await db.cycle.findUnique({
        where: { id: req.params.id },
        include: {
          receipts: { orderBy: [{ receivedDate: 'desc' }, { createdAt: 'desc' }] },
          dailySpending: { orderBy: { spendingDate: 'desc' } },
        },
      });

      if (!cycle || cycle.userId !== req.auth!.id) {
        throw new AppError(404, 'NOT_FOUND', 'Cycle not found.');
      }

      const today = getTodayISTString(clock);
      const endISO = cycle.endDate ? formatUTCDateToISO(cycle.endDate) : null;
      const receipts = cycle.receipts.map((r) => ({
        id: r.id,
        cycleId: r.cycleId,
        amountPaise: r.amountPaise,
        receivedDate: formatUTCDateToISO(r.receivedDate),
        createdAt: r.createdAt.toISOString(),
      }));
      const dailySpending = cycle.dailySpending.map((s) => ({
        id: s.id,
        cycleId: s.cycleId,
        spendingDate: formatUTCDateToISO(s.spendingDate),
        amountPaise: s.amountPaise,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      }));

      const metrics = calculateCycleMetrics({
        startDate: formatUTCDateToISO(cycle.startDate),
        nextExpectedDate: formatUTCDateToISO(cycle.nextExpectedDate),
        carriedForwardPaise: cycle.carriedForwardPaise,
        receipts,
        spending: dailySpending,
        today: endISO ?? today,
        endDate: endISO,
      });

      res.json({
        cycle: serializeCycle(cycle),
        metrics,
        receipts,
        dailySpending,
      });
    }),
  );

  // Create first cycle (409 if an active cycle already exists)
  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const data = createFirstCycleSchema.parse(req.body);
      const today = getTodayISTString(clock);
      const userId = req.auth!.id;

      if (data.receivedDate > today) {
        throw new AppError(400, 'INVALID_DATE', 'Date received cannot be in the future.', {
          receivedDate: ['Date received must be today or earlier.'],
        });
      }
      if (data.nextExpectedDate <= today) {
        throw new AppError(400, 'INVALID_DATE', 'Next expected date must be after today.', {
          nextExpectedDate: ['Choose a date after today.'],
        });
      }

      const cycle = await db.$transaction(async (tx) => {
        const existing = await tx.cycle.findFirst({ where: { userId, endDate: null } });
        if (existing) {
          throw new AppError(409, 'ACTIVE_CYCLE_EXISTS', 'You already have an active cycle.');
        }

        return tx.cycle.create({
          data: {
            userId,
            startDate: parseISODateToUTC(data.receivedDate),
            nextExpectedDate: parseISODateToUTC(data.nextExpectedDate),
            carriedForwardPaise: 0,
            receipts: {
              create: {
                amountPaise: data.amountPaise,
                receivedDate: parseISODateToUTC(data.receivedDate),
              },
            },
          },
          include: { receipts: true },
        });
      });

      res.status(201).json({
        cycle: serializeCycle(cycle),
        receipts: cycle.receipts.map((r) => ({
          id: r.id,
          cycleId: r.cycleId,
          amountPaise: r.amountPaise,
          receivedDate: formatUTCDateToISO(r.receivedDate),
          createdAt: r.createdAt.toISOString(),
        })),
      });
    }),
  );

  // Correct dates of the active cycle
  router.patch(
    '/:id',
    asyncHandler(async (req, res) => {
      if (!uuidSchema.safeParse(req.params.id).success) {
        throw new AppError(404, 'NOT_FOUND', 'Cycle not found.');
      }
      const data = patchCycleSchema.parse(req.body);
      const userId = req.auth!.id;
      const today = getTodayISTString(clock);

      const updated = await db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT id FROM cycles WHERE id = ${req.params.id} AND user_id = ${userId} FOR UPDATE`;
        const cycle = await tx.cycle.findUnique({
          where: { id: req.params.id },
          include: { receipts: true, dailySpending: true },
        });

        if (!cycle || cycle.userId !== userId) {
          throw new AppError(404, 'NOT_FOUND', 'Cycle not found.');
        }
        if (cycle.endDate !== null) {
          throw new AppError(409, 'CYCLE_CLOSED', 'Closed cycles are read-only.');
        }

        const nextStart = data.startDate ?? formatUTCDateToISO(cycle.startDate);
        const nextExpected = data.nextExpectedDate ?? formatUTCDateToISO(cycle.nextExpectedDate);

        if (nextStart > today) {
          throw new AppError(400, 'INVALID_DATE', 'Start date cannot be in the future.', {
            startDate: ['Start date must be today or earlier.'],
          });
        }
        if (nextExpected <= nextStart) {
          throw new AppError(400, 'INVALID_DATE', 'Next expected date must be after the start date.', {
            nextExpectedDate: ['Must be after the cycle start date.'],
          });
        }

        if (data.startDate !== undefined) {
          const outOfRangeReceipt = cycle.receipts.find((r) => formatUTCDateToISO(r.receivedDate) < nextStart);
          if (outOfRangeReceipt) {
            throw new AppError(
              400,
              'RECORD_OUTSIDE_CYCLE',
              'Cannot move start date after an existing money receipt.',
              { startDate: ['A money receipt is dated before this start date.'] },
            );
          }

          const outOfRangeSpend = cycle.dailySpending.find(
            (s) => formatUTCDateToISO(s.spendingDate) < nextStart,
          );
          if (outOfRangeSpend) {
            throw new AppError(
              400,
              'RECORD_OUTSIDE_CYCLE',
              'Cannot move start date after an existing spending record.',
              { startDate: ['A spending record is dated before this start date.'] },
            );
          }

          // Check overlap with previous closed cycle
          const previousCycle = await tx.cycle.findFirst({
            where: {
              userId,
              endDate: { not: null },
              id: { not: cycle.id },
            },
            orderBy: { endDate: 'desc' },
          });
          if (previousCycle && formatUTCDateToISO(previousCycle.endDate!) >= nextStart) {
            throw new AppError(
              400,
              'CYCLE_OVERLAP',
              'Start date overlaps with the previous cycle.',
              { startDate: [`Must be after ${formatUTCDateToISO(previousCycle.endDate!)}.`] },
            );
          }
        }

        return tx.cycle.update({
          where: { id: cycle.id },
          data: {
            startDate: parseISODateToUTC(nextStart),
            nextExpectedDate: parseISODateToUTC(nextExpected),
          },
        });
      });

      res.json({ cycle: serializeCycle(updated) });
    }),
  );

  // Close the active cycle and start the next cycle in ONE transaction
  router.post(
    '/:id/close',
    asyncHandler(async (req, res) => {
      if (!uuidSchema.safeParse(req.params.id).success) {
        throw new AppError(404, 'NOT_FOUND', 'Cycle not found.');
      }
      const data = closeCycleSchema.parse(req.body);
      const userId = req.auth!.id;
      const today = getTodayISTString(clock);
      const S = data.receivedDate;

      if (S > today) {
        throw new AppError(400, 'INVALID_DATE', 'Received date cannot be in the future.', {
          receivedDate: ['Must be today or earlier.'],
        });
      }
      if (data.nextExpectedDate <= today) {
        throw new AppError(400, 'INVALID_DATE', 'Next expected date must be after today.', {
          nextExpectedDate: ['Choose a date after today.'],
        });
      }

      const result = await db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT id FROM cycles WHERE id = ${req.params.id} AND user_id = ${userId} FOR UPDATE`;
        const oldCycle = await tx.cycle.findUnique({
          where: { id: req.params.id },
          include: { receipts: true, dailySpending: true },
        });

        if (!oldCycle || oldCycle.userId !== userId) {
          throw new AppError(404, 'NOT_FOUND', 'Cycle not found.');
        }
        if (oldCycle.endDate !== null) {
          throw new AppError(409, 'CYCLE_ALREADY_CLOSED', 'This cycle has already been closed.');
        }

        const oldStartISO = formatUTCDateToISO(oldCycle.startDate);
        if (S < oldStartISO) {
          throw new AppError(
            400,
            'INVALID_DATE',
            'New allowance date cannot be before the current cycle start date.',
            { receivedDate: [`Must be ${oldStartISO} or later.`] },
          );
        }

        const SDate = parseISODateToUTC(S);
        const isSameDayReset = S === oldStartISO;
        const oldEndISO = isSameDayReset ? oldStartISO : addDaysISO(S, -1);

        // On same-day reset, preserve all existing records in the closed cycle;
        // otherwise move records dated S or later into the new cycle.
        const receiptsMoving = isSameDayReset
          ? []
          : oldCycle.receipts.filter((r) => formatUTCDateToISO(r.receivedDate) >= S);
        const receiptsStaying = isSameDayReset
          ? oldCycle.receipts
          : oldCycle.receipts.filter((r) => formatUTCDateToISO(r.receivedDate) < S);
        const spendingMoving = isSameDayReset
          ? []
          : oldCycle.dailySpending.filter((sp) => formatUTCDateToISO(sp.spendingDate) >= S);
        const spendingStaying = isSameDayReset
          ? oldCycle.dailySpending
          : oldCycle.dailySpending.filter((sp) => formatUTCDateToISO(sp.spendingDate) < S);

        // Compute old cycle closing balance AFTER moving records >= S
        const stayedAvailable =
          oldCycle.carriedForwardPaise + receiptsStaying.reduce((sum, r) => sum + r.amountPaise, 0);
        const stayedSpent = spendingStaying.reduce((sum, sp) => sum + sp.amountPaise, 0);
        const closingBalancePaise = stayedAvailable - stayedSpent;
        const carriedForwardPaise = data.carryForward ? closingBalancePaise : 0;

        // 1. Close old cycle first so partial unique index WHERE end_date IS NULL allows creating the new one
        const closedCycle = await tx.cycle.update({
          where: { id: oldCycle.id },
          data: { endDate: parseISODateToUTC(oldEndISO) },
        });

        // 2. Create the new active cycle and its first allowance receipt
        const newCycle = await tx.cycle.create({
          data: {
            userId,
            startDate: SDate,
            nextExpectedDate: parseISODateToUTC(data.nextExpectedDate),
            carriedForwardPaise,
            receipts: {
              create: {
                amountPaise: data.amountPaise,
                receivedDate: SDate,
              },
            },
          },
        });

        // 3. Move records dated S or later into the new cycle
        if (receiptsMoving.length > 0) {
          await tx.moneyReceipt.updateMany({
            where: { id: { in: receiptsMoving.map((r) => r.id) } },
            data: { cycleId: newCycle.id },
          });
        }
        if (spendingMoving.length > 0) {
          await tx.dailySpending.updateMany({
            where: { id: { in: spendingMoving.map((sp) => sp.id) } },
            data: { cycleId: newCycle.id },
          });
        }

        return {
          closedCycle: serializeCycle(closedCycle),
          newCycle: serializeCycle(newCycle),
          closingBalancePaise,
          carriedForwardPaise,
          movedReceiptsCount: receiptsMoving.length,
          movedSpendingCount: spendingMoving.length,
        };
      });

      res.status(201).json(result);
    }),
  );

  return router;
}
