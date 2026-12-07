import type { NextFunction, Request, Response } from 'express';
import type { Role } from '../types/auth.js';
import { AppError } from '../utils/AppError.js';

/** Use after requireAuth. */
export function requireRole(...roles: Role[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw AppError.unauthenticated();
    if (!roles.includes(req.user.role)) throw AppError.forbidden();
    next();
  };
}
