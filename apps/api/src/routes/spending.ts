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

const upsertSpendingSchema = z.object({
  amountPaise: z
    .number()
    .int('Amount must be integer paise.')
    .min(0, 'Amount cannot be negative.')
    .max(MAX_ENTRY_PAISE, 'Amount cannot exceed ₹10,00,000.'),
});

export function createSpendingRouter(db: PrismaClient, clock: Clock) {
  const router = Router();
  const requireAuth = makeRequireAuth(db, clock);

  router.use(noStore, requireAuth);

  router.put(
    '/:date',
    asyncHandler(async (req, res) => {
      const dateISO = req.params.date;
      if (!isValidISODate(dateISO)) {
        throw new AppError(400, 'INVALID_DATE', 'Enter a valid date (YYYY-MM-DD).');
      }

      const data = upsertSpendingSchema.parse(req.body);
      const userId = req.auth!.id;
      const today = getTodayISTString(clock);

      const record = await db.$transaction(async (tx) => {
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
        if (dateISO < startISO || dateISO > today) {
          throw new AppError(
            400,
            'DATE_OUT_OF_RANGE',
            `Date must be between ${startISO} and ${today}.`,
            { spendingDate: [`Must be between ${startISO} and ${today}.`] },
          );
        }

        const spendingDate = parseISODateToUTC(dateISO);
        return tx.dailySpending.upsert({
          where: {
            cycleId_spendingDate: {
              cycleId: locked.id,
              spendingDate,
            },
          },
          create: {
            cycleId: locked.id,
            spendingDate,
            amountPaise: data.amountPaise,
          },
          update: {
            amountPaise: data.amountPaise,
          },
        });
      });

      res.json({
        spending: {
          id: record.id,
          cycleId: record.cycleId,
          spendingDate: formatUTCDateToISO(record.spendingDate),
          amountPaise: record.amountPaise,
          createdAt: record.createdAt.toISOString(),
          updatedAt: record.updatedAt.toISOString(),
        },
      });
    }),
  );

  router.delete(
    '/:date',
    asyncHandler(async (req, res) => {
      const dateISO = req.params.date;
      if (!isValidISODate(dateISO)) {
        throw new AppError(400, 'INVALID_DATE', 'Enter a valid date (YYYY-MM-DD).');
      }

      const userId = req.auth!.id;

      await db.$transaction(async (tx) => {
        const active = await tx.cycle.findFirst({ where: { userId, endDate: null } });
        if (!active) {
          throw new AppError(404, 'NOT_FOUND', 'Spending record not found.');
        }

        await tx.$executeRaw`SELECT id FROM cycles WHERE id = ${active.id} FOR UPDATE`;
        const locked = await tx.cycle.findUnique({ where: { id: active.id } });
        if (!locked || locked.endDate !== null) {
          throw new AppError(409, 'CYCLE_CLOSED', 'Closed cycles are read-only.');
        }

        const deleted = await tx.dailySpending.deleteMany({
          where: {
            cycleId: locked.id,
            spendingDate: parseISODateToUTC(dateISO),
          },
        });

        if (deleted.count === 0) {
          throw new AppError(404, 'NOT_FOUND', 'Spending record not found.');
        }
      });

      res.status(204).send();
    }),
  );

  return router;
}
