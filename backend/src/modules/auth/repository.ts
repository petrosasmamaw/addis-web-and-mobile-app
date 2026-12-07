import type { Queryable } from '../../db/pool.js';

export interface RefreshTokenRow {
  id: string;
  user_id: string;
  expires_at: Date;
  revoked_at: Date | null;
}

export interface NewRefreshToken {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent?: string | undefined;
  ip?: string | undefined;
}

export async function insert(db: Queryable, t: NewRefreshToken): Promise<void> {
  await db.query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at, user_agent, ip)
     VALUES ($1, $2, $3, $4, $5)`,
    [t.userId, t.tokenHash, t.expiresAt, t.userAgent?.slice(0, 500) ?? null, t.ip?.slice(0, 64) ?? null],
  );
}

/** Locks the row so two parallel refreshes with the same token cannot both rotate it. */
export async function findByHashForUpdate(db: Queryable, tokenHash: string): Promise<RefreshTokenRow | undefined> {
  const { rows } = await db.query<RefreshTokenRow>(
    'SELECT id, user_id, expires_at, revoked_at FROM refresh_tokens WHERE token_hash = $1 FOR UPDATE',
    [tokenHash],
  );
  return rows[0];
}

export async function revoke(db: Queryable, id: string): Promise<void> {
  await db.query('UPDATE refresh_tokens SET revoked_at = now() WHERE id = $1 AND revoked_at IS NULL', [id]);
}

export async function revokeByHash(db: Queryable, tokenHash: string, userId: string): Promise<void> {
  await db.query(
    'UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND user_id = $2 AND revoked_at IS NULL',
    [tokenHash, userId],
  );
}

/** Every live token of the user, optionally keeping one (the current session). */
export async function revokeAllForUser(db: Queryable, userId: string, exceptHash?: string): Promise<void> {
  await db.query(
    `UPDATE refresh_tokens SET revoked_at = now()
     WHERE user_id = $1 AND revoked_at IS NULL AND ($2::text IS NULL OR token_hash <> $2)`,
    [userId, exceptHash ?? null],
  );
}
