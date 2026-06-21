import type { NextFunction, Request, Response } from 'express';
import { authService } from '../services/auth.service';
import { UnauthorizedError } from '../utils/errors';

/**
 * Verifies a Bearer JWT issued by POST /api/auth/login and injects
 * `req.userId`. Every downstream query is scoped to this id for tenant
 * isolation. Untrusted client-supplied user ids are never accepted.
 */
export function authMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction,
): void {
  const header = req.header('authorization');
  const raw = Array.isArray(header) ? header[0] : header;
  const match = raw?.match(/^Bearer\s+(.+)$/i);
  const token = match?.[1]?.trim();

  if (!token) {
    next(new UnauthorizedError('Missing or invalid Authorization header'));
    return;
  }

  try {
    req.userId = authService.verifyAccessToken(token);
    next();
  } catch (err) {
    next(err);
  }
}
