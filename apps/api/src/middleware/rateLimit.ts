import rateLimit from 'express-rate-limit';

export function makeAuthRateLimiter(enabled: boolean) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 30,
    skip: () => !enabled,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many attempts. Please wait a few minutes and try again.',
          fields: {},
        },
      });
    },
  });
}
