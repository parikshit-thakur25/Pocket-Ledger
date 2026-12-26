import express from 'express';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import type { PrismaClient } from '@prisma/client';
import { env } from './config/env.js';
import { prisma as defaultPrisma } from './db/prisma.js';
import { systemClock, type Clock } from './lib/clock.js';
import { makeRequireOrigin } from './middleware/origin.js';
import { errorHandler } from './middleware/errors.js';
import { createAuthRouter } from './routes/auth.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createCyclesRouter } from './routes/cycles.js';
import { createReceiptsRouter } from './routes/receipts.js';
import { createSpendingRouter } from './routes/spending.js';

export interface AppOptions {
  db?: PrismaClient;
  clock?: Clock;
  appOrigin?: string;
  enableRateLimit?: boolean;
  trustProxy?: number;
}

export function createApp(options: AppOptions = {}) {
  const db = options.db ?? defaultPrisma;
  const clock = options.clock ?? systemClock;
  const appOrigin = options.appOrigin ?? env.APP_ORIGIN;
  const enableRateLimit = options.enableRateLimit ?? env.NODE_ENV !== 'test';
  const trustProxy = options.trustProxy ?? env.TRUST_PROXY;

  const app = express();

  if (trustProxy > 0) {
    app.set('trust proxy', trustProxy);
  }

  app.use(helmet());
  app.use(express.json({ limit: '32kb' }));
  app.use(cookieParser());

  // Health liveness check (no Origin check needed)
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'pocketledger-api' });
  });

  // Require matching Origin on all state-changing API requests
  app.use('/api', makeRequireOrigin(appOrigin));

  app.use('/api/auth', createAuthRouter(db, clock, enableRateLimit));
  app.use('/api/dashboard', createDashboardRouter(db, clock));
  app.use('/api/cycles', createCyclesRouter(db, clock));
  app.use('/api/receipts', createReceiptsRouter(db, clock));
  app.use('/api/spending', createSpendingRouter(db, clock));

  app.use('/api/*', (_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'API endpoint not found.',
        fields: {},
      },
    });
  });

  app.use(errorHandler);

  return app;
}
