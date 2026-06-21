import type { NextFunction, Request, Response } from 'express';
import { ZodError, type ZodSchema } from 'zod';
import { ValidationError } from '../utils/errors';

type Source = 'body' | 'params' | 'query';

/**
 * Validate and coerce a request segment against a Zod schema. The parsed,
 * typed result replaces the original segment so controllers receive clean data.
 */
export function validate(schema: ZodSchema, source: Source = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    try {
      const parsed = schema.parse(req[source]);
      // params/query are read-only getters in newer Express; assign safely.
      Object.defineProperty(req, source, {
        value: parsed,
        writable: true,
        configurable: true,
        enumerable: true,
      });
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        next(
          new ValidationError('Request validation failed', err.flatten()),
        );
        return;
      }
      next(err);
    }
  };
}
