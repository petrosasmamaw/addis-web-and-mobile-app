import type { NextFunction, Request, Response } from 'express';
import { pool } from '../db/pool.js';
import * as users from '../modules/users/repository.js';
import type { AuthUser } from '../types/auth.js';
import { AppError } from '../utils/AppError.js';
import { verifyAccessToken } from '../utils/tokens.js';

function bearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

/** Token payload -> current DB user. Role and is_active are always read fresh, never trusted from the JWT. */
async function resolveUser(token: string): Promise<AuthUser | null> {
  const payload = verifyAccessToken(token);
  if (!payload) return null;
  const user = await users.findById(pool, payload.id);
  if (!user || !user.is_active) return null;
  return { id: user.id, role: user.role };
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token = bearerToken(req);
  if (!token) throw AppError.unauthenticated();
  const user = await resolveUser(token);
  if (!user) throw AppError.unauthenticated('Your session has expired, please log in again');
  req.user = user;
  next();
}

/** Public routes that show extra fields (isFavorite) when the caller is logged in. Never fails. */
export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = bearerToken(req);
  if (token) {
    const user = await resolveUser(token);
    if (user) req.user = user;
  }
  next();
}

/** The logged-in user. Only call behind requireAuth. */
export function currentUser(req: Request): AuthUser {
  if (!req.user) throw AppError.unauthenticated();
  return req.user;
}
