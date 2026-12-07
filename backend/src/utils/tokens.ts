import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { ROLES, type AuthUser, type Role } from '../types/auth.js';

const UNIT_MS = { s: 1_000, m: 60_000, h: 3_600_000, d: 86_400_000 } as const;

/** "15m" -> 900000. The format is checked by the env schema. */
export function durationMs(value: string): number {
  const match = /^(\d+)([smhd])$/.exec(value);
  if (!match) throw new Error(`Invalid duration "${value}"`);
  return Number(match[1]) * UNIT_MS[match[2] as keyof typeof UNIT_MS];
}

/** Access JWT: { sub, role }, HS256, short lived. */
export function signAccessToken(user: AuthUser): string {
  return jwt.sign({ role: user.role }, config.JWT_ACCESS_SECRET, {
    subject: user.id,
    algorithm: 'HS256',
    expiresIn: Math.floor(durationMs(config.JWT_ACCESS_EXPIRES_IN) / 1000),
  });
}

/** Returns the token's user, or null when the token is invalid or expired. */
export function verifyAccessToken(token: string): AuthUser | null {
  try {
    const decoded = jwt.verify(token, config.JWT_ACCESS_SECRET, { algorithms: ['HS256'] });
    if (typeof decoded === 'string' || !decoded.sub) return null;
    const role = decoded.role as Role;
    return ROLES.includes(role) ? { id: decoded.sub, role } : null;
  } catch {
    return null;
  }
}

/** Opaque refresh token: 64 random bytes. Only its sha256 is stored. */
export function newRefreshToken(): string {
  return randomBytes(64).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

export function refreshExpiry(from = Date.now()): Date {
  return new Date(from + durationMs(config.JWT_REFRESH_EXPIRES_IN));
}
