import type { NextFunction, Request, Response } from 'express';
import { AppError } from './errors.js';

const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function makeRequireOrigin(appOrigin: string) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!STATE_CHANGING_METHODS.has(req.method)) {
      return next();
    }

    const origin = req.header('origin');
    if (!origin || origin !== appOrigin) {
      return next(new AppError(403, 'INVALID_ORIGIN', 'Request origin is not allowed.'));
    }

    next();
  };
}
