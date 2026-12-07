import type { Queryable } from '../../db/pool.js';
import { setClause, Where } from '../../db/sql.js';
import type { Role } from '../../types/auth.js';

export interface UserRow {
  id: string;
  role: Role;
  full_name: string;
  phone: string;
  email: string | null;
  password_hash: string;
  telegram_username: string | null;
  address: string | null;
  city: string | null;
  avatar_url: string | null;
  is_active: boolean;
  last_login_at: Date | null;
  created_at: Date;
}

export interface NewUser {
  role: Role;
  fullName: string;
  phone: string;
  passwordHash: string;
  email?: string | null;
  telegramUsername?: string | null;
  address?: string | null;
  city?: string | null;
}

export interface ProfilePatch {
  fullName?: string;
  email?: string | null;
  telegramUsername?: string | null;
  address?: string | null;
  city?: string | null;
}

const PROFILE_COLUMNS = {
  fullName: 'full_name',
  email: 'email',
  telegramUsername: 'telegram_username',
  address: 'address',
  city: 'city',
};

export async function findById(db: Queryable, id: string): Promise<UserRow | undefined> {
  const { rows } = await db.query<UserRow>('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0];
}

export async function findByPhone(db: Queryable, phone: string): Promise<UserRow | undefined> {
  const { rows } = await db.query<UserRow>('SELECT * FROM users WHERE phone = $1', [phone]);
  return rows[0];
}

export async function phoneExists(db: Queryable, phone: string): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM users WHERE phone = $1', [phone]);
  return Boolean(rowCount);
}

export async function insert(db: Queryable, u: NewUser): Promise<UserRow> {
  const { rows } = await db.query<UserRow>(
    `INSERT INTO users (role, full_name, phone, password_hash, email, telegram_username, address, city)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
    [
      u.role,
      u.fullName,
      u.phone,
      u.passwordHash,
      u.email ?? null,
      u.telegramUsername ?? null,
      u.address ?? null,
      u.city ?? null,
    ],
  );
  return rows[0]!;
}

export async function updateProfile(db: Queryable, id: string, patch: ProfilePatch): Promise<UserRow | undefined> {
  const set = setClause({ ...patch }, PROFILE_COLUMNS, 2);
  if (!set.values.length) return findById(db, id);
  const { rows } = await db.query<UserRow>(`UPDATE users SET ${set.sql} WHERE id = $1 RETURNING *`, [
    id,
    ...set.values,
  ]);
  return rows[0];
}

export async function setPasswordHash(db: Queryable, id: string, hash: string): Promise<void> {
  await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [id, hash]);
}

export async function touchLastLogin(db: Queryable, id: string): Promise<void> {
  await db.query('UPDATE users SET last_login_at = now() WHERE id = $1', [id]);
}

export async function setActive(db: Queryable, id: string, isActive: boolean): Promise<UserRow | undefined> {
  const { rows } = await db.query<UserRow>('UPDATE users SET is_active = $2 WHERE id = $1 RETURNING *', [
    id,
    isActive,
  ]);
  return rows[0];
}

export interface UserFilters {
  role?: Role | undefined;
  q?: string | undefined;
  active?: boolean | undefined;
  page: number;
  limit: number;
}

export async function list(db: Queryable, f: UserFilters): Promise<{ rows: UserRow[]; total: number }> {
  const where = new Where();
  if (f.role) where.add('role = ?', f.role);
  if (f.active !== undefined) where.add('is_active = ?', f.active);
  if (f.q) where.add("(full_name ILIKE ? OR phone ILIKE ? OR coalesce(email, '') ILIKE ?)", `%${f.q}%`);

  const total = await db.query<{ n: number }>(`SELECT count(*) AS n FROM users ${where.sql}`, where.values);
  const limit = where.next(f.limit);
  const offset = where.next((f.page - 1) * f.limit);
  const { rows } = await db.query<UserRow>(
    `SELECT * FROM users ${where.sql} ORDER BY created_at DESC, id LIMIT ${limit} OFFSET ${offset}`,
    where.values,
  );
  return { rows, total: total.rows[0]?.n ?? 0 };
}
