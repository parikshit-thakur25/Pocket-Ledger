import { Router } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import {
  formatUTCDateToISO,
  getTodayISTString,
  isValidISODate,
  parseISODateToUTC,
  type Clock,
} from '../lib/clock.js';
import { MAX_ENTRY_PAISE } from '../services/calculations.js';
import { AppError, asyncHandler } from '../middleware/errors.js';
import { makeRequireAuth, noStore } from '../middleware/auth.js';

const isoDateSchema = z.string().refine(isValidISODate, 'Enter a valid date (YYYY-MM-DD).');
const uuidSchema = z.string().uuid();

const createReceiptSchema = z.object({
  amountPaise: z
    .number()
    .int('Amount must be integer paise.')
    .positive('Amount must be greater than ₹0.')
    .max(MAX_ENTRY_PAISE, 'Amount cannot exceed ₹10,00,000.'),
  receivedDate: isoDateSchema,
});

const patchReceiptSchema = createReceiptSchema.partial().refine(
  (d) => d.amountPaise !== undefined || d.receivedDate !== undefined,
  { message: 'Provide amount or date to update.' },
);

export function createReceiptsRouter(db: PrismaClient, clock: Clock) {
  const router = Router();
  const requireAuth = makeRequireAuth(db, clock);

  router.use(noStore, requireAuth);

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const data = createReceiptSchema.parse(req.body);
      const userId = req.auth!.id;
      const today = getTodayISTString(clock);

      const receipt = await db.$transaction(async (tx) => {
        const active = await tx.cycle.findFirst({ where: { userId, endDate: null } });
        if (!active) {
          throw new AppError(409, 'NO_ACTIVE_CYCLE', 'Start your first allowance cycle first.');
        }

        await tx.$executeRaw`SELECT id FROM cycles WHERE id = ${active.id} FOR UPDATE`;
        const locked = await tx.cycle.findUnique({ where: { id: active.id } });
        if (!locked || locked.endDate !== null) {
          throw new AppError(409, 'CYCLE_CLOSED', 'The active cycle was just closed. Please refresh.');
        }

        const startISO = formatUTCDateToISO(locked.startDate);
        if (data.receivedDate > today) {
          throw new AppError(
            400,
            'DATE_OUT_OF_RANGE',
            `Date received cannot be in the future (must be ${today} or earlier).`,
            { receivedDate: [`Must be ${today} or earlier.`] },
          );
        }

        if (data.receivedDate < startISO) {
          const previousCycle = await tx.cycle.findFirst({
            where: {
              userId,
              endDate: { not: null },
              id: { not: locked.id },
            },
            orderBy: { endDate: 'desc' },
          });
          if (previousCycle && formatUTCDateToISO(previousCycle.endDate!) >= data.receivedDate) {
            const prevEndISO = formatUTCDateToISO(previousCycle.endDate!);
            throw new AppError(
              400,
              'CYCLE_OVERLAP',
              `Date overlaps with your previous cycle (ended ${prevEndISO}).`,
              { receivedDate: [`Must be after ${prevEndISO}.`] },
            );
          }

          await tx.cycle.update({
            where: { id: locked.id },
            data: { startDate: parseISODateToUTC(data.receivedDate) },
          });
        }

        return tx.moneyReceipt.create({
          data: {
            cycleId: locked.id,
            amountPaise: data.amountPaise,
            receivedDate: parseISODateToUTC(data.receivedDate),
          },
        });
      });

      res.status(201).json({
        receipt: {
          id: receipt.id,
          cycleId: receipt.cycleId,
          amountPaise: receipt.amountPaise,
          receivedDate: formatUTCDateToISO(receipt.receivedDate),
          createdAt: receipt.createdAt.toISOString(),
        },
      });
    }),
  );

  router.patch(
    '/:id',
    asyncHandler(async (req, res) => {
      if (!uuidSchema.safeParse(req.params.id).success) {
        throw new AppError(404, 'NOT_FOUND', 'Receipt not found.');
      }
      const data = patchReceiptSchema.parse(req.body);
      const userId = req.auth!.id;
      const today = getTodayISTString(clock);

      const updated = await db.$transaction(async (tx) => {
        const existing = await tx.moneyReceipt.findUnique({
          where: { id: req.params.id },
          include: { cycle: true },
        });
        if (!existing || existing.cycle.userId !== userId) {
          throw new AppError(404, 'NOT_FOUND', 'Receipt not found.');
        }

        await tx.$executeRaw`SELECT id FROM cycles WHERE id = ${existing.cycleId} FOR UPDATE`;
        const lockedCycle = await tx.cycle.findUnique({ where: { id: existing.cycleId } });
        if (!lockedCycle || lockedCycle.endDate !== null) {
          throw new AppError(409, 'CYCLE_CLOSED', 'Closed cycles are read-only.');
        }

        const nextDate = data.receivedDate ?? formatUTCDateToISO(existing.receivedDate);
        const startISO = formatUTCDateToISO(lockedCycle.startDate);
        if (nextDate > today) {
          throw new AppError(
            400,
            'DATE_OUT_OF_RANGE',
            `Date received cannot be in the future (must be ${today} or earlier).`,
            { receivedDate: [`Must be ${today} or earlier.`] },
          );
        }

        if (nextDate < startISO) {
          const previousCycle = await tx.cycle.findFirst({
            where: {
              userId,
              endDate: { not: null },
              id: { not: lockedCycle.id },
            },
            orderBy: { endDate: 'desc' },
          });
          if (previousCycle && formatUTCDateToISO(previousCycle.endDate!) >= nextDate) {
            const prevEndISO = formatUTCDateToISO(previousCycle.endDate!);
            throw new AppError(
              400,
              'CYCLE_OVERLAP',
              `Date overlaps with your previous cycle (ended ${prevEndISO}).`,
              { receivedDate: [`Must be after ${prevEndISO}.`] },
            );
          }

          await tx.cycle.update({
            where: { id: lockedCycle.id },
            data: { startDate: parseISODateToUTC(nextDate) },
          });
        }

        return tx.moneyReceipt.update({
          where: { id: existing.id },
          data: {
            ...(data.amountPaise !== undefined ? { amountPaise: data.amountPaise } : {}),
            ...(data.receivedDate !== undefined ? { receivedDate: parseISODateToUTC(data.receivedDate) } : {}),
          },
        });
      });

      res.json({
        receipt: {
          id: updated.id,
          cycleId: updated.cycleId,
          amountPaise: updated.amountPaise,
          receivedDate: formatUTCDateToISO(updated.receivedDate),
          createdAt: updated.createdAt.toISOString(),
        },
      });
    }),
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      if (!uuidSchema.safeParse(req.params.id).success) {
        throw new AppError(404, 'NOT_FOUND', 'Receipt not found.');
      }
      const userId = req.auth!.id;

      await db.$transaction(async (tx) => {
        const existing = await tx.moneyReceipt.findUnique({
          where: { id: req.params.id },
          include: { cycle: true },
        });
        if (!existing || existing.cycle.userId !== userId) {
          throw new AppError(404, 'NOT_FOUND', 'Receipt not found.');
        }

        await tx.$executeRaw`SELECT id FROM cycles WHERE id = ${existing.cycleId} FOR UPDATE`;
        const lockedCycle = await tx.cycle.findUnique({ where: { id: existing.cycleId } });
        if (!lockedCycle || lockedCycle.endDate !== null) {
          throw new AppError(409, 'CYCLE_CLOSED', 'Closed cycles are read-only.');
        }

        const count = await tx.moneyReceipt.count({ where: { cycleId: existing.cycleId } });
        if (count <= 1) {
          throw new AppError(
            409,
            'LAST_RECEIPT',
            'A cycle must keep at least one money receipt. Edit it instead of deleting.',
          );
        }

        await tx.moneyReceipt.delete({ where: { id: existing.id } });
      });

      res.status(204).send();
    }),
  );

  return router;
}
