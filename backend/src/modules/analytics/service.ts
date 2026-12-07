import type { Request } from 'express';
import { config } from '../../config/env.js';
import type { Queryable } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { ipHash } from '../../utils/ipHash.js';
import * as repo from './repository.js';

export interface Viewer {
  userId: string | null;
  ip: string | undefined;
}

export const viewerOf = (req: Request): Viewer => ({ userId: req.user?.id ?? null, ip: req.ip });

/**
 * Records `type` for `targetId` on every visit or click (repeats within 10 s are ignored), never for
 * the owner. `onCount` runs in the same transaction when the event is recorded (view_count + 1).
 * Returns true when it was counted.
 */
export async function track(
  type: repo.EventType,
  targetId: string,
  ownerId: string,
  viewer: Viewer,
  onCount?: (db: Queryable) => Promise<void>,
): Promise<boolean> {
  if (viewer.userId === ownerId) return false;
  const event: repo.NewEvent = {
    type,
    targetId,
    viewerId: viewer.userId,
    ipHash: viewer.userId ? null : ipHash(viewer.ip),
  };
  if (!event.viewerId && !event.ipHash) return false;

  return tx(async (db) => {
    // Serialize check-then-insert for this viewer and target, so parallel requests count once.
    await db.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
      `${type}:${targetId}:${event.viewerId ?? event.ipHash}`,
    ]);
    if (await repo.recentExists(db, event)) return false;
    await repo.insert(db, event);
    if (onCount) await onCount(db);
    return true;
  });
}

/**
 * Same as track(), but the response does not wait for it: the database is remote, and the
 * transaction would add about a second to every page and contact click. Awaited in tests so
 * counts are exact when a test reads them. Resolves to whether a view will be counted.
 */
export function trackInBackground(...args: Parameters<typeof track>): Promise<boolean> {
  const done = track(...args).catch((err: unknown) => {
    console.error('Could not record analytics event', args[0], err);
    return false;
  });
  if (config.NODE_ENV === 'test') return done;
  return Promise.resolve(args[3].userId !== args[2]);
}
