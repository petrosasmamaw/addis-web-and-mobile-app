import type { Queryable } from '../../db/pool.js';
import { setClause } from '../../db/sql.js';

export interface CategoryRow {
  id: number;
  parent_id: number | null;
  name: string;
  slug: string;
  icon: string | null;
  sort_order: number;
  is_active: boolean;
  image_url: string | null;
  image_public_id: string | null;
}

export interface CategoryPatch {
  name?: string;
  slug?: string;
  parentId?: number | null;
  icon?: string | null;
  sortOrder?: number;
  isActive?: boolean;
  imageUrl?: string | null;
  imagePublicId?: string | null;
}

const COLUMNS = {
  name: 'name',
  slug: 'slug',
  parentId: 'parent_id',
  icon: 'icon',
  sortOrder: 'sort_order',
  isActive: 'is_active',
  imageUrl: 'image_url',
  imagePublicId: 'image_public_id',
};

export async function listAll(db: Queryable, activeOnly: boolean): Promise<CategoryRow[]> {
  const { rows } = await db.query<CategoryRow>(
    `SELECT * FROM categories ${activeOnly ? 'WHERE is_active' : ''} ORDER BY sort_order, name`,
  );
  return rows;
}

export async function findById(db: Queryable, id: number): Promise<CategoryRow | undefined> {
  const { rows } = await db.query<CategoryRow>('SELECT * FROM categories WHERE id = $1', [id]);
  return rows[0];
}

export async function slugExists(db: Queryable, slug: string): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM categories WHERE slug = $1', [slug]);
  return Boolean(rowCount);
}

export async function hasChildren(db: Queryable, id: number): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM categories WHERE parent_id = $1 LIMIT 1', [id]);
  return Boolean(rowCount);
}

export async function isInUse(db: Queryable, id: number): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM products WHERE category_id = $1 LIMIT 1', [id]);
  return Boolean(rowCount);
}

export async function insert(
  db: Queryable,
  c: Required<Pick<CategoryPatch, 'name' | 'slug'>> & CategoryPatch,
): Promise<CategoryRow> {
  const { rows } = await db.query<CategoryRow>(
    `INSERT INTO categories (name, slug, parent_id, icon, sort_order, is_active)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
    [c.name, c.slug, c.parentId ?? null, c.icon ?? null, c.sortOrder ?? 0, c.isActive ?? true],
  );
  return rows[0]!;
}

export async function update(db: Queryable, id: number, patch: CategoryPatch): Promise<CategoryRow | undefined> {
  const set = setClause({ ...patch }, COLUMNS, 2);
  if (!set.values.length) return findById(db, id);
  const { rows } = await db.query<CategoryRow>(
    `UPDATE categories SET ${set.sql} WHERE id = $1 RETURNING *`,
    [id, ...set.values],
  );
  return rows[0];
}

export async function remove(db: Queryable, id: number): Promise<void> {
  await db.query('DELETE FROM categories WHERE id = $1', [id]);
}
