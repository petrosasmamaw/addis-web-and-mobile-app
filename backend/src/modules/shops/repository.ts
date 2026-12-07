import type { Queryable } from '../../db/pool.js';
import { likePattern, setClause } from '../../db/sql.js';
import { PUBLIC_SHOP_FROM, PUBLIC_SHOP_WHERE } from '../../db/visibility.js';
import type { ApprovalStatus } from '../../types/auth.js';
import { uniqueSlug } from '../../utils/slug.js';

export interface ShopRow {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  city: string | null;
  logo_url: string | null;
  cover_url: string | null;
  status: ApprovalStatus;
  rejection_reason: string | null;
  reviewed_by: string | null;
  reviewed_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

export interface NewShop {
  ownerId: string;
  name: string;
  city: string;
  description?: string | null;
}

export async function findByOwner(db: Queryable, ownerId: string): Promise<ShopRow | undefined> {
  const { rows } = await db.query<ShopRow>('SELECT * FROM shops WHERE owner_id = $1', [ownerId]);
  return rows[0];
}

export async function insert(db: Queryable, s: NewShop): Promise<ShopRow> {
  const slug = await uniqueSlug(s.name, async (candidate) => {
    const { rowCount } = await db.query('SELECT 1 FROM shops WHERE slug = $1', [candidate]);
    return Boolean(rowCount);
  });
  const { rows } = await db.query<ShopRow>(
    `INSERT INTO shops (owner_id, name, slug, city, description)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [s.ownerId, s.name, slug, s.city, s.description ?? null],
  );
  return rows[0]!;
}

export async function findByOwnerForUpdate(db: Queryable, ownerId: string): Promise<ShopRow | undefined> {
  const { rows } = await db.query<ShopRow>('SELECT * FROM shops WHERE owner_id = $1 FOR UPDATE', [ownerId]);
  return rows[0];
}

export interface PublicShopRow {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  city: string | null;
  logo_url: string | null;
  cover_url: string | null;
  product_count: number;
  created_at: Date;
}

/** An approved shop with an active owner, by slug. No contact columns. */
export async function findPublicBySlug(db: Queryable, slug: string): Promise<PublicShopRow | undefined> {
  const { rows } = await db.query<PublicShopRow>(
    `SELECT s.id, s.owner_id, s.name, s.slug, s.description, s.city, s.logo_url, s.cover_url, s.created_at,
            (SELECT count(*) FROM products p WHERE p.shop_id = s.id AND p.status = 'published') AS product_count
     FROM ${PUBLIC_SHOP_FROM} WHERE s.slug = $1 AND ${PUBLIC_SHOP_WHERE}`,
    [slug],
  );
  return rows[0];
}

export interface ShopSearchRow {
  name: string;
  slug: string;
  city: string | null;
  logo_url: string | null;
}

export async function searchPublic(db: Queryable, q: string, limit: number): Promise<ShopSearchRow[]> {
  const { rows } = await db.query<ShopSearchRow>(
    `SELECT s.name, s.slug, s.city, s.logo_url FROM ${PUBLIC_SHOP_FROM}
     WHERE ${PUBLIC_SHOP_WHERE} AND (s.name ILIKE $1 OR s.name % $2)
     ORDER BY similarity(s.name, $2) DESC, s.name LIMIT $3`,
    [likePattern(q), q, limit],
  );
  return rows;
}

/** Products of a shop by status (draft, published, archived, hidden all present, 0 when none). */
export async function productCounts(db: Queryable, shopId: string) {
  const { rows } = await db.query<{ status: string; n: number }>(
    'SELECT status, count(*) AS n FROM products WHERE shop_id = $1 GROUP BY status',
    [shopId],
  );
  const counts = { draft: 0, published: 0, archived: 0, hidden: 0 };
  for (const r of rows) counts[r.status as keyof typeof counts] = r.n;
  return counts;
}

const WRITABLE = { name: 'name', description: 'description', city: 'city' };

export async function update(db: Queryable, id: string, patch: Record<string, unknown>): Promise<void> {
  const { sql, values } = setClause(patch, WRITABLE, 2);
  if (sql) await db.query(`UPDATE shops SET ${sql} WHERE id = $1`, [id, ...values]);
}

/** Sets logo_url or cover_url. */
export async function setImage(db: Queryable, id: string, column: 'logo_url' | 'cover_url', url: string) {
  await db.query(`UPDATE shops SET ${column} = $2 WHERE id = $1`, [id, url]);
}

/** A rejected shop that was edited goes back to the review queue. */
export async function resubmit(db: Queryable, id: string): Promise<void> {
  await db.query(
    "UPDATE shops SET status = 'pending', rejection_reason = NULL WHERE id = $1 AND status = 'rejected'",
    [id],
  );
}
