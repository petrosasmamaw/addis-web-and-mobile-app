import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import multer from 'multer';
import { config, isProd } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { fail } from '../utils/response.js';

interface TypedError {
  type?: string;
  code?: string;
}

// Express recognises an error handler by its 4 parameters, so _next must stay.
export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    return fail(res, err.status, err.code, err.message, err.details);
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({
      field: i.path.join('.') || (i.code === 'unrecognized_keys' ? i.keys.join(',') : '_'),
      message: i.message,
    }));
    return fail(res, 422, 'VALIDATION_ERROR', details[0]?.message ?? 'Invalid input', details);
  }

  const e = (typeof err === 'object' && err !== null ? err : {}) as TypedError;

  // body-parser errors
  if (e.type === 'entity.parse.failed') {
    return fail(res, 422, 'VALIDATION_ERROR', 'Request body is not valid JSON');
  }
  if (e.type === 'entity.too.large') {
    return fail(res, 422, 'VALIDATION_ERROR', 'Request body is too large');
  }

  // multer (uploads)
  if (err instanceof multer.MulterError) {
    const field = err.field ?? 'image';
    const message =
      err.code === 'LIMIT_FILE_SIZE'
        ? `Image must be at most ${config.MAX_IMAGE_SIZE_MB} MB`
        : err.code === 'LIMIT_FILE_COUNT'
          ? 'Too many images'
          : err.code === 'LIMIT_UNEXPECTED_FILE'
            ? 'Unexpected file field'
            : 'Upload failed';
    return fail(res, 422, 'VALIDATION_ERROR', message, [{ field, message }]);
  }

  // Postgres errors
  if (e.code === '23505') return fail(res, 409, 'CONFLICT', 'This record already exists');
  if (e.code === '22P02') return fail(res, 404, 'NOT_FOUND', 'Resource not found'); // bad uuid

  const msg = (err as Error)?.message ?? '';
  if (
    e.code === 'ETIMEDOUT' ||
    e.code === 'ECONNRESET' ||
    msg.includes('connection timeout') ||
    msg.includes('Connection terminated')
  ) {
    return fail(
      res,
      503,
      'SERVICE_UNAVAILABLE',
      isProd ? 'Database is temporarily unavailable' : msg || 'Database connection failed',
    );
  }

  // Full error (with stack) goes to the log only, tagged with the request ID.
  console.error(`[${res.locals.requestId ?? '-'}] ${req.method} ${req.originalUrl}`, err);
  return fail(
    res,
    500,
    'INTERNAL',
    isProd ? 'Something went wrong' : ((err as Error)?.message ?? 'Unknown error'),
  );
}
