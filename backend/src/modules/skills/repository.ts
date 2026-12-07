import type { Queryable } from '../../db/pool.js';
import { setClause } from '../../db/sql.js';

export interface SkillRow {
  id: number;
  name: string;
  slug: string;
  is_active: boolean;
  image_url: string | null;
  image_public_id: string | null;
}

export async function listAll(db: Queryable, activeOnly: boolean): Promise<SkillRow[]> {
  const { rows } = await db.query<SkillRow>(
    `SELECT * FROM skills ${activeOnly ? 'WHERE is_active' : ''} ORDER BY name`,
  );
  return rows;
}

export async function findById(db: Queryable, id: number): Promise<SkillRow | undefined> {
  const { rows } = await db.query<SkillRow>('SELECT * FROM skills WHERE id = $1', [id]);
  return rows[0];
}

export async function slugExists(db: Queryable, slug: string): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM skills WHERE slug = $1', [slug]);
  return Boolean(rowCount);
}

export async function isInUse(db: Queryable, id: number): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM electrician_skills WHERE skill_id = $1 LIMIT 1', [id]);
  return Boolean(rowCount);
}

export async function insert(db: Queryable, s: { name: string; slug: string; isActive?: boolean | undefined }) {
  const { rows } = await db.query<SkillRow>(
    'INSERT INTO skills (name, slug, is_active) VALUES ($1, $2, $3) RETURNING *',
    [s.name, s.slug, s.isActive ?? true],
  );
  return rows[0]!;
}

export async function update(
  db: Queryable,
  id: number,
  patch: {
    name?: string | undefined;
    slug?: string | undefined;
    isActive?: boolean | undefined;
    imageUrl?: string | null;
    imagePublicId?: string | null;
  },
): Promise<SkillRow | undefined> {
  const set = setClause(patch, { name: 'name', slug: 'slug', isActive: 'is_active', imageUrl: 'image_url', imagePublicId: 'image_public_id' }, 2);
  if (!set.values.length) return findById(db, id);
  const { rows } = await db.query<SkillRow>(`UPDATE skills SET ${set.sql} WHERE id = $1 RETURNING *`, [
    id,
    ...set.values,
  ]);
  return rows[0];
}

export async function remove(db: Queryable, id: number): Promise<void> {
  await db.query('DELETE FROM skills WHERE id = $1', [id]);
}
