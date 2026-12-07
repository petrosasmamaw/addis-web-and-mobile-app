import type { NextFunction, Request, Response } from 'express';
import { pool } from '../db/pool.js';
import * as electricians from '../modules/electricians/repository.js';
import * as shops from '../modules/shops/repository.js';
import { AppError } from '../utils/AppError.js';

/**
 * Use after requireAuth + requireRole. Lets the request through only when the caller's
 * shop / electrician profile is approved.
 *   pending, rejected -> 403 ACCOUNT_PENDING
 *   suspended         -> 403 ACCOUNT_SUSPENDED
 */
export function requireApproved(kind: 'shop' | 'electrician') {
  return async (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) throw AppError.unauthenticated();
    const record =
      kind === 'shop'
        ? await shops.findByOwner(pool, req.user.id)
        : await electricians.findByUser(pool, req.user.id);
    if (!record) throw AppError.forbidden();

    const label = kind === 'shop' ? 'shop' : 'electrician profile';
    switch (record.status) {
      case 'approved':
        return next();
      case 'pending':
        throw new AppError('ACCOUNT_PENDING', `Your ${label} is waiting for approval`);
      case 'rejected':
        throw new AppError(
          'ACCOUNT_PENDING',
          `Your ${label} was not approved${record.rejection_reason ? `: ${record.rejection_reason}` : ''}`,
        );
      case 'suspended':
        throw new AppError('ACCOUNT_SUSPENDED', `Your ${label} is suspended`);
    }
  };
}
