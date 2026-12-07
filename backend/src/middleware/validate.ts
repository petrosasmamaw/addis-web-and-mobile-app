import type { Request } from 'express';
import { z } from 'zod';
import { AppError } from '../utils/AppError.js';

/**
 * Parse helpers for controllers. A ZodError thrown here becomes a 422 VALIDATION_ERROR
 * in errorHandler, so controllers get typed input with no casts.
 */
export function body<S extends z.ZodType>(req: Request, schema: S): z.output<S> {
  return schema.parse(req.body ?? {});
}

export function query<S extends z.ZodType>(req: Request, schema: S): z.output<S> {
  return schema.parse(req.query);
}

const uuid = z.uuid();

/** A route `:id` that must be a UUID. Anything else is simply "not found". */
export function uuidParam(req: Request, name = 'id'): string {
  const parsed = uuid.safeParse(req.params[name]);
  if (!parsed.success) throw AppError.notFound();
  return parsed.data;
}

const intId = z.coerce.number().int().positive().max(2_147_483_647);

/** A route `:id` for integer tables (categories, skills). */
export function intParam(req: Request, name = 'id'): number {
  const parsed = intId.safeParse(req.params[name]);
  if (!parsed.success) throw AppError.notFound();
  return parsed.data;
}
