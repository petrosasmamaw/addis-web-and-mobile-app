import type { Queryable } from '../../db/pool.js';
import { likePattern, setClause, Where } from '../../db/sql.js';
import { PUBLIC_ELECTRICIAN_FROM, PUBLIC_ELECTRICIAN_WHERE } from '../../db/visibility.js';
import type { ApprovalStatus } from '../../types/auth.js';

export interface ElectricianRow {
  id: string;
  user_id: string;
  headline: string | null;
  bio: string | null;
  years_experience: number | null;
  service_area: string | null;
  portfolio_images: { url: string; public_id: string }[];
  is_available: boolean;
  status: ApprovalStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export async function findByUser(db: Queryable, userId: string): Promise<ElectricianRow | undefined> {
  const { rows } = await db.query<ElectricianRow>('SELECT * FROM electrician_profiles WHERE user_id = $1', [
    userId,
  ]);
  return rows[0];
}

export async function insert(db: Queryable, userId: string): Promise<ElectricianRow> {
  const { rows } = await db.query<ElectricianRow>(
    'INSERT INTO electrician_profiles (user_id) VALUES ($1) RETURNING *',
    [userId],
  );
  return rows[0]!;
}

export async function findByUserForUpdate(db: Queryable, userId: string): Promise<ElectricianRow | undefined> {
  const { rows } = await db.query<ElectricianRow>(
    'SELECT * FROM electrician_profiles WHERE user_id = $1 FOR UPDATE',
    [userId],
  );
  return rows[0];
}

export interface SkillRef {
  id: number;
  name: string;
  slug: string;
}

export interface ElectricianCardRow {
  id: string;
  full_name: string;
  avatar_url: string | null;
  city: string | null;
  headline: string | null;
  years_experience: number | null;
  service_area: string | null;
  is_available: boolean;
  skills: SkillRef[];
}

export interface ElectricianDetailRow extends ElectricianCardRow {
  user_id: string;
  bio: string | null;
  portfolio_images: { url: string; public_id: string }[];
  created_at: Date;
}

const SKILLS_JSON = `coalesce((SELECT json_agg(json_build_object('id', k.id, 'name', k.name, 'slug', k.slug) ORDER BY k.name)
  FROM electrician_skills es JOIN skills k ON k.id = es.skill_id
  WHERE es.electrician_id = e.id AND k.is_active), '[]') AS skills`;

/** Card columns: no phone, telegram or address. */
const CARD_SELECT = `e.id, u.full_name, u.avatar_url, u.city, e.headline, e.years_experience, e.service_area,
  e.is_available, ${SKILLS_JSON}`;

export interface ElectricianFilter {
  q?: string;
  skill?: string[];
  city?: string;
  available?: boolean;
  minExperience?: number;
  /** Shuffle key: random order (available first), stable across pages. */
  seed?: number;
}

export async function listPublic(db: Queryable, f: ElectricianFilter, page: number, limit: number) {
  const where = new Where().raw(PUBLIC_ELECTRICIAN_WHERE);
  if (f.q) where.add('(u.full_name ILIKE ? OR e.headline ILIKE ? OR e.service_area ILIKE ?)', likePattern(f.q));
  if (f.skill?.length) {
    where.add(
      `EXISTS (SELECT 1 FROM electrician_skills es JOIN skills k ON k.id = es.skill_id
               WHERE es.electrician_id = e.id AND k.slug = ANY(?::text[]))`,
      f.skill,
    );
  }
  if (f.city) where.add('lower(u.city) = lower(?)', f.city);
  if (f.available) where.raw('e.is_available');
  if (f.minExperience !== undefined) where.add('e.years_experience >= ?', f.minExperience);

  const count = await db.query<{ n: number }>(
    `SELECT count(*) AS n FROM ${PUBLIC_ELECTRICIAN_FROM} ${where.sql}`,
    where.values,
  );
  // seed is a validated integer, so inlining it is safe.
  const order =
    f.seed !== undefined
      ? `e.is_available DESC, md5(e.id::text || '${f.seed}'), e.id`
      : 'e.is_available DESC, e.years_experience DESC NULLS LAST, e.created_at DESC, e.id';
  const lim = where.next(limit);
  const off = where.next((page - 1) * limit);
  const { rows } = await db.query<ElectricianCardRow>(
    `SELECT ${CARD_SELECT} FROM ${PUBLIC_ELECTRICIAN_FROM} ${where.sql}
     ORDER BY ${order}
     LIMIT ${lim} OFFSET ${off}`,
    where.values,
  );
  return { rows, total: count.rows[0]?.n ?? 0 };
}

export async function findPublic(db: Queryable, id: string): Promise<ElectricianDetailRow | undefined> {
  const { rows } = await db.query<ElectricianDetailRow>(
    `SELECT ${CARD_SELECT}, e.user_id, e.bio, e.portfolio_images, e.created_at
     FROM ${PUBLIC_ELECTRICIAN_FROM} WHERE e.id = $1 AND ${PUBLIC_ELECTRICIAN_WHERE}`,
    [id],
  );
  return rows[0];
}

export async function searchPublic(db: Queryable, q: string, limit: number): Promise<ElectricianCardRow[]> {
  const { rows } = await db.query<ElectricianCardRow>(
    `SELECT ${CARD_SELECT} FROM ${PUBLIC_ELECTRICIAN_FROM}
     WHERE ${PUBLIC_ELECTRICIAN_WHERE}
       AND (u.full_name ILIKE $1 OR e.headline ILIKE $1 OR u.full_name % $2
            OR EXISTS (SELECT 1 FROM electrician_skills es JOIN skills k ON k.id = es.skill_id
                       WHERE es.electrician_id = e.id AND k.name ILIKE $1))
     ORDER BY e.is_available DESC, similarity(u.full_name, $2) DESC LIMIT $3`,
    [likePattern(q), q, limit],
  );
  return rows;
}

export async function skillsOf(db: Queryable, electricianId: string): Promise<SkillRef[]> {
  const { rows } = await db.query<SkillRef>(
    `SELECT k.id, k.name, k.slug FROM electrician_skills es JOIN skills k ON k.id = es.skill_id
     WHERE es.electrician_id = $1 ORDER BY k.name`,
    [electricianId],
  );
  return rows;
}

/** How many of `ids` are active skills. */
export async function countActiveSkills(db: Queryable, ids: number[]): Promise<number> {
  const { rows } = await db.query<{ n: number }>(
    'SELECT count(*) AS n FROM skills WHERE id = ANY($1::int[]) AND is_active',
    [ids],
  );
  return rows[0]?.n ?? 0;
}

export async function setSkills(db: Queryable, electricianId: string, ids: number[]): Promise<void> {
  await db.query('DELETE FROM electrician_skills WHERE electrician_id = $1', [electricianId]);
  if (ids.length) {
    await db.query(
      'INSERT INTO electrician_skills (electrician_id, skill_id) SELECT $1, unnest($2::int[])',
      [electricianId, ids],
    );
  }
}

const WRITABLE = {
  headline: 'headline',
  bio: 'bio',
  yearsExperience: 'years_experience',
  serviceArea: 'service_area',
  isAvailable: 'is_available',
};

export async function update(db: Queryable, id: string, patch: Record<string, unknown>): Promise<void> {
  const { sql, values } = setClause(patch, WRITABLE, 2);
  if (sql) await db.query(`UPDATE electrician_profiles SET ${sql} WHERE id = $1`, [id, ...values]);
}

export async function setPortfolio(db: Queryable, id: string, images: { url: string; public_id: string }[]) {
  await db.query('UPDATE electrician_profiles SET portfolio_images = $2 WHERE id = $1', [id, JSON.stringify(images)]);
}

/** Sets users.avatar_url and returns the previous one. */
export async function setAvatar(db: Queryable, userId: string, url: string): Promise<string | null> {
  const { rows } = await db.query<{ old: string | null }>(
    `UPDATE users u SET avatar_url = $2 FROM users o WHERE u.id = $1 AND o.id = u.id RETURNING o.avatar_url AS old`,
    [userId, url],
  );
  return rows[0]?.old ?? null;
}

export async function resubmit(db: Queryable, id: string): Promise<void> {
  await db.query(
    "UPDATE electrician_profiles SET status = 'pending', rejection_reason = NULL WHERE id = $1 AND status = 'rejected'",
    [id],
  );
}

/** Profile fields shown with the account (city, avatar) live on users. */
export async function userBasics(db: Queryable, userId: string) {
  const { rows } = await db.query<{ full_name: string; city: string | null; avatar_url: string | null }>(
    'SELECT full_name, city, avatar_url FROM users WHERE id = $1',
    [userId],
  );
  return rows[0];
}
