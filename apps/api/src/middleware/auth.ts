import type { NextFunction, Request, Response } from 'express';
import type { PrismaClient } from '@prisma/client';
import { SESSION_COOKIE_NAME } from '../config/env.js';
import { hashSessionToken } from '../lib/crypto.js';
import type { Clock } from '../lib/clock.js';
import { AppError } from './errors.js';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthUser;
    }
  }
}

export function noStore(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('Cache-Control', 'no-store');
  next();
}

export function makeRequireAuth(db: PrismaClient, clock: Clock) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
      if (!rawToken || typeof rawToken !== 'string') {
        return next(new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue.'));
      }

      const tokenHash = hashSessionToken(rawToken);
      const session = await db.session.findUnique({
        where: { tokenHash },
        include: {
          user: {
            select: { id: true, name: true, email: true },
          },
        },
      });

      if (!session || session.expiresAt <= clock()) {
        if (session) {
          await db.session.delete({ where: { id: session.id } }).catch(() => {});
        }
        return next(new AppError(401, 'SESSION_EXPIRED', 'Your session has expired. Please sign in again.'));
      }

      req.auth = {
        id: session.user.id,
        name: session.user.name,
        email: session.user.email,
        sessionId: session.id,
      };
      next();
    } catch (err) {
      next(err);
    }
  };
}
