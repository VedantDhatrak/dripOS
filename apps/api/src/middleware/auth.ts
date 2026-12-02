import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env';
import { AppError } from './errorHandler';

declare global {
  namespace Express {
    interface Request {
      ownerId?: string;
    }
  }
}

export function getOwnerId(req: Request): string {
  if (!req.ownerId) {
    throw new AppError(401, 'UNAUTHORIZED', 'Missing authenticated ownerId');
  }
  return req.ownerId;
}

function timingSafeMatch(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) {
    return false;
  }
  return crypto.timingSafeEqual(a, b);
}

/**
 * Single-user personal API authentication middleware.
 * Validates `Authorization: Bearer <API_SECRET_TOKEN>` using timing-safe comparison.
 */
export function requirePersonalAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Missing Bearer authorization token',
    });
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!timingSafeMatch(token, env.API_SECRET_TOKEN)) {
    res.status(401).json({
      error: 'UNAUTHORIZED',
      message: 'Invalid authorization token',
    });
    return;
  }

  req.ownerId = env.PERSONAL_OWNER_ID;
  next();
}
