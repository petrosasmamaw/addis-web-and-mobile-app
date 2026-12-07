import type { Queryable } from '../../db/pool.js';

/**
 * The ONLY query in the app that reads contact columns for someone else to see (DECISIONS.md #27).
 * Callers must have checked that the target is public first.
 */
export async function ownerContact(db: Queryable, userId: string) {
  const { rows } = await db.query<{ phone: string; telegram_username: string | null; address: string | null }>(
    'SELECT phone, telegram_username, address FROM users WHERE id = $1 AND is_active',
    [userId],
  );
  return rows[0];
}
