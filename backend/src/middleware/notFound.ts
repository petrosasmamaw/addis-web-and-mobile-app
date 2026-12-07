import type { Request, Response } from 'express';
import { fail } from '../utils/response.js';

export function notFound(req: Request, res: Response) {
  fail(res, 404, 'NOT_FOUND', `Route ${req.method} ${req.path} not found`);
}
