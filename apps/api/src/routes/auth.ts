import { Router } from 'express';
import { z } from 'zod';
import type { PrismaClient } from '@prisma/client';
import { SESSION_COOKIE_NAME, SESSION_TTL_DAYS, isProd } from '../config/env.js';
import {
  DUMMY_PASSWORD_HASH,
  generateSessionToken,
  hashPassword,
  hashSessionToken,
  verifyPassword,
} from '../lib/crypto.js';
import type { Clock } from '../lib/clock.js';
import { AppError, asyncHandler } from '../middleware/errors.js';
import { makeRequireAuth, noStore } from '../middleware/auth.js';
import { makeAuthRateLimiter } from '../middleware/rateLimit.js';

const registerSchema = z.object({
  name: z.string().trim().min(1, 'Name is required.').max(80),
  email: z.string().trim().email('Enter a valid email address.').toLowerCase().max(160),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').toLowerCase(),
  password: z.string().min(1, 'Password is required.').max(128, 'Password is too long.'),
});

function setCookie(res: import('express').Response, rawToken: string, expiresAt: Date) {
  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    expires: expiresAt,
  });
}

export function createAuthRouter(db: PrismaClient, clock: Clock, enableRateLimit: boolean) {
  const router = Router();
  const requireAuth = makeRequireAuth(db, clock);
  const authLimiter = makeAuthRateLimiter(enableRateLimit);

  router.post(
    '/register',
    noStore,
    authLimiter,
    asyncHandler(async (req, res) => {
      const data = registerSchema.parse(req.body);
      const existing = await db.user.findUnique({ where: { email: data.email } });
      if (existing) {
        throw new AppError(409, 'EMAIL_EXISTS', 'An account with this email already exists.', {
          email: ['An account with this email already exists.'],
        });
      }

      const passwordHash = await hashPassword(data.password);
      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(clock().getTime() + SESSION_TTL_DAYS * 86_400_000);

      const user = await db.user.create({
        data: {
          name: data.name,
          email: data.email,
          passwordHash,
          sessions: {
            create: { tokenHash, expiresAt },
          },
        },
        select: { id: true, name: true, email: true, createdAt: true },
      });

      setCookie(res, rawToken, expiresAt);
      res.status(201).json({ user });
    }),
  );

  router.post(
    '/login',
    noStore,
    authLimiter,
    asyncHandler(async (req, res) => {
      const data = loginSchema.parse(req.body);
      const user = await db.user.findUnique({ where: { email: data.email } });
      const passwordValid = await verifyPassword(
        data.password,
        user ? user.passwordHash : DUMMY_PASSWORD_HASH,
      );
      if (!user || !passwordValid) {
        throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
      }

      const rawToken = generateSessionToken();
      const tokenHash = hashSessionToken(rawToken);
      const expiresAt = new Date(clock().getTime() + SESSION_TTL_DAYS * 86_400_000);

      await db.session.create({
        data: { userId: user.id, tokenHash, expiresAt },
      });

      setCookie(res, rawToken, expiresAt);
      res.json({
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          createdAt: user.createdAt,
        },
      });
    }),
  );

  router.post(
    '/logout',
    noStore,
    asyncHandler(async (req, res) => {
      const rawToken = req.cookies?.[SESSION_COOKIE_NAME];
      if (rawToken && typeof rawToken === 'string') {
        await db.session.deleteMany({ where: { tokenHash: hashSessionToken(rawToken) } });
      }
      res.clearCookie(SESSION_COOKIE_NAME, {
        httpOnly: true,
        secure: isProd,
        sameSite: 'lax',
        path: '/',
      });
      res.status(204).send();
    }),
  );

  router.get(
    '/me',
    noStore,
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await db.user.findUnique({
        where: { id: req.auth!.id },
        select: { id: true, name: true, email: true, createdAt: true },
      });
      if (!user) {
        throw new AppError(401, 'UNAUTHORIZED', 'Please sign in to continue.');
      }
      res.json({ user });
    }),
  );

  return router;
}
