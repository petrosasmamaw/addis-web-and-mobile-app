import { createHmac } from 'node:crypto';
import { config } from '../config/env.js';

/** Guests are told apart by a keyed hash of their IP. The raw IP is never stored. */
export function ipHash(ip: string | undefined): string | null {
  if (!ip) return null;
  return createHmac('sha256', config.JWT_ACCESS_SECRET).update(ip).digest('hex');
}
