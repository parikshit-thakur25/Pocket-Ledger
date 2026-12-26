import { Router } from 'express';
import type { PrismaClient } from '@prisma/client';
import { formatUTCDateToISO, getTodayISTString, type Clock } from '../lib/clock.js';
import { calculateCycleMetrics } from '../services/calculations.js';
import { asyncHandler } from '../middleware/errors.js';
import { makeRequireAuth, noStore } from '../middleware/auth.js';

export function serializeCycle(cycle: {
  id: string;
  userId: string;
  startDate: Date;
  nextExpectedDate: Date;
  carriedForwardPaise: number;
  endDate: Date | null;
  createdAt: Date;
}) {
  return {
    id: cycle.id,
    startDate: formatUTCDateToISO(cycle.startDate),
    nextExpectedDate: formatUTCDateToISO(cycle.nextExpectedDate),
    carriedForwardPaise: cycle.carriedForwardPaise,
    endDate: cycle.endDate ? formatUTCDateToISO(cycle.endDate) : null,
    createdAt: cycle.createdAt.toISOString(),
  };
}

export function createDashboardRouter(db: PrismaClient, clock: Clock) {
  const router = Router();
  const requireAuth = makeRequireAuth(db, clock);

  router.get(
    '/',
    noStore,
    requireAuth,
    asyncHandler(async (req, res) => {
      const userId = req.auth!.id;
      const today = getTodayISTString(clock);

      const activeCycle = await db.cycle.findFirst({
        where: { userId, endDate: null },
        include: {
          receipts: { orderBy: [{ receivedDate: 'desc' }, { createdAt: 'desc' }] },
          dailySpending: { orderBy: { spendingDate: 'desc' } },
        },
      });

      if (!activeCycle) {
        res.json({
          today,
          activeCycle: null,
          metrics: null,
          receipts: [],
          dailySpending: [],
        });
        return;
      }

      const receipts = activeCycle.receipts.map((r) => ({
        id: r.id,
        cycleId: r.cycleId,
        amountPaise: r.amountPaise,
        receivedDate: formatUTCDateToISO(r.receivedDate),
        createdAt: r.createdAt.toISOString(),
      }));

      const dailySpending = activeCycle.dailySpending.map((s) => ({
        id: s.id,
        cycleId: s.cycleId,
        spendingDate: formatUTCDateToISO(s.spendingDate),
        amountPaise: s.amountPaise,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      }));

      const metrics = calculateCycleMetrics({
        startDate: formatUTCDateToISO(activeCycle.startDate),
        nextExpectedDate: formatUTCDateToISO(activeCycle.nextExpectedDate),
        carriedForwardPaise: activeCycle.carriedForwardPaise,
        receipts,
        spending: dailySpending,
        today,
      });

      res.json({
        today,
        activeCycle: serializeCycle(activeCycle),
        metrics,
        receipts,
        dailySpending,
      });
    }),
  );

  return router;
}
