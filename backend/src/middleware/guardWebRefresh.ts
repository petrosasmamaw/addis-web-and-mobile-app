import type { NextFunction, Request, Response } from 'express';
import { config } from '../config/env.js';
import { allowedBrowserOrigins } from '../utils/corsOrigins.js';
import { AppError } from '../utils/AppError.js';

const WEB_CLIENT = 'electro-market-web';

/** CSRF mitigation for cookie-based refresh: cross-site forms cannot set X-Client. */
export function guardWebRefresh(req: Request, _res: Response, next: NextFunction) {
  if (config.NODE_ENV === 'test') return next();
  if (req.get('x-client')?.toLowerCase() === 'mobile') return next();

  const cookie: unknown = req.cookies?.[config.REFRESH_COOKIE_NAME];
  if (typeof cookie !== 'string' || !cookie) return next();

  if (req.get('x-client')?.toLowerCase() !== WEB_CLIENT) {
    throw AppError.forbidden('Invalid client');
  }

  const origin = req.get('origin');
  if (origin && !allowedBrowserOrigins().has(origin)) {
    throw AppError.forbidden('Invalid origin');
  }

  next();
}