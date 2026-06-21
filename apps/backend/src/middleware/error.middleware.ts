import type { NextFunction, Request, Response } from 'express';
import type { ApiError } from '@credit-scoring/shared-types';
import { isProduction } from '../config/env';
import { AppError } from '../utils/errors';
import { logger } from '../utils/logger';

/** 404 handler for unmatched routes. */
export function notFoundHandler(req: Request, res: Response): void {
  const body: ApiError = {
    error: {
      message: `Route not found: ${req.method} ${req.originalUrl}`,
      code: 'NOT_FOUND',
    },
  };
  res.status(404).json(body);
}

/** Central error handler. Converts thrown errors into the ApiError envelope. */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _next: NextFunction,
): void {
  const appError =
    err instanceof AppError
      ? err
      : new AppError(
          err instanceof Error ? err.message : 'Unexpected error',
        );

  if (appError.statusCode >= 500) {
    logger.error(appError.message, { stack: appError.stack });
  } else {
    logger.warn(appError.message, { code: appError.code });
  }

  const body: ApiError = {
    error: {
      message: appError.message,
      code: appError.code,
      ...(appError.details !== undefined ? { details: appError.details } : {}),
    },
  };

  if (!isProduction && appError.statusCode >= 500) {
    body.error.details = { stack: appError.stack };
  }

  res.status(appError.statusCode).json(body);
}
