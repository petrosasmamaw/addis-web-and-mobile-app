import type { Queryable } from '../../db/pool.js';
import { likePattern, prefixTsQuery, setClause, Where } from '../../db/sql.js';
import { PUBLIC_PRODUCT_FROM, PUBLIC_PRODUCT_WHERE } from '../../db/visibility.js';
import type { UploadedImage } from '../uploads/uploader.js';
import type { CatalogQuery, CreateProductInput, OwnListQuery, UpdateProductInput } from './schema.js';

// ---------- row shapes ----------

export interface ProductRow {
  id: string;
  shop_id: string;
  category_id: number;
  title: string;
  slug: string;
  description: string | null;
  brand: string | null;
  model: string | null;
  price: string; // numeric comes back as a string
  currency: string;
  is_negotiable: boolean;
  condition: string;
  stock_status: string;
  quantity: number | null;
  warranty_months: number | null;
  specs: Record<string, string>;
  status: string;
  hidden_reason: string | null;
  view_count: number;
  created_at: Date;
  updated_at: Date;
}

/** Never `p.*`: that would also pull the search columns. */
const PRODUCT_COLUMNS = `p.id, p.shop_id, p.category_id, p.title, p.slug, p.description, p.brand, p.model,
  p.price, p.currency, p.is_negotiable, p.condition, p.stock_status, p.quantity, p.warranty_months,
  p.specs, p.status, p.hidden_reason, p.view_count, p.created_at, p.updated_at`;

export interface ProductCardRow {
  id: string;
  slug: string;
  title: string;
  price: string;
  currency: string;
  is_negotiable: boolean;
  condition: string;
  stock_status: string;
  brand: string | null;
  cover_image: string | null;
  shop_name: string;
  shop_slug: string;
  shop_city: string | null;
  created_at: Date;
}

/** Card columns. Needs `p` and `s` in the FROM clause. */
export const CARD_SELECT = `p.id, p.slug, p.title, p.price, p.currency, p.is_negotiable, p.condition,
  p.stock_status, p.brand, p.created_at, s.name AS shop_name, s.slug AS shop_slug, s.city AS shop_city,
  (SELECT i.url FROM product_images i WHERE i.product_id = p.id
   ORDER BY i.is_primary DESC, i.position, i.created_at LIMIT 1) AS cover_image`;

export interface ProductDetailRow extends ProductRow {
  owner_id: string;
  category_name: string;
  category_slug: string;
  shop_name: string;
  shop_slug: string;
  shop_logo_url: string | null;
  shop_city: string | null;
}

export interface OwnProductListRow extends ProductCardRow {
  status: string;
  hidden_reason: string | null;
  view_count: number;
  image_count: number;
  updated_at: Date;
}

export interface ImageRow {
  id: string;
  url: string;
  public_id: string;
  position: number;
  is_primary: boolean;
}

// ---------- public catalog ----------

export interface CatalogFilter extends Partial<Omit<CatalogQuery, 'page' | 'limit'>> {
  shopId?: string;
}

const ORDER = {
  newest: 'p.created_at DESC, p.id DESC',
  price_asc: 'p.price ASC, p.created_at DESC, p.id DESC',
  price_desc: 'p.price DESC, p.created_at DESC, p.id DESC',
  popular: 'p.view_count DESC, p.created_at DESC, p.id DESC',
  random: 'p.id',
} as const;

/** WHERE for public product lists: always starts with PUBLIC_PRODUCT_WHERE. */
function catalogWhere(f: CatalogFilter, skipBrand = false): { where: Where; orderBy: string } {
  const where = new Where().raw(PUBLIC_PRODUCT_WHERE);
  let relevance: string | null = null;

  if (f.q) {
    // docs/02-database.md "Search": full text (prefix, while typing) + trigram + phonetic (003).
    const tsq = where.next(prefixTsQuery(f.q));
    const q = where.next(f.q);
    where.raw(`(p.search_vector @@ to_tsquery('simple', ${tsq})
      OR p.title % ${q}
      OR p.phonetic @@ plainto_tsquery('simple', phonetic_words(${q})))`);
    relevance = `coalesce(ts_rank(p.search_vector, to_tsquery('simple', ${tsq})), 0) DESC, similarity(p.title, ${q}) DESC`;
  }
  if (f.category) {
    where.add(
      `p.category_id IN (SELECT c.id FROM categories c
        WHERE c.slug = ? OR c.parent_id = (SELECT pc.id FROM categories pc WHERE pc.slug = ?))`,
      f.category,
    );
  }
  if (f.minPrice !== undefined) where.add('p.price >= ?', f.minPrice);
  if (f.maxPrice !== undefined) where.add('p.price <= ?', f.maxPrice);
  if (f.brand && !skipBrand) where.add('lower(p.brand) = lower(?)', f.brand);
  if (f.condition) where.add('p.condition = ?', f.condition);
  if (f.inStock) where.raw("p.stock_status <> 'out_of_stock'");
  if (f.shop) where.add('s.slug = ?', f.shop);
  if (f.shopId) where.add('p.shop_id = ?', f.shopId);
  if (f.city) where.add('lower(s.city) = lower(?)', f.city);

  // seed is a validated integer, so inlining it is safe (and keeps count/list params identical).
  const orderBy = f.sort === 'random' ? `md5(p.id::text || '${f.seed ?? 0}'), p.id`
    : f.sort ? ORDER[f.sort] : relevance ? `${relevance}, ${ORDER.newest}` : ORDER.newest;
  return { where, orderBy };
}

/** SQL + params of the main public list query (also used by the EXPLAIN test). */
export function catalogSql(f: CatalogFilter, page: number, limit: number) {
  const { where, orderBy } = catalogWhere(f);
  const countSql = `SELECT count(*) AS n FROM ${PUBLIC_PRODUCT_FROM} ${where.sql}`;
  const countValues = [...where.values];
  const lim = where.next(limit);
  const off = where.next((page - 1) * limit);
  return {
    countSql,
    countValues,
    sql: `SELECT ${CARD_SELECT} FROM ${PUBLIC_PRODUCT_FROM} ${where.sql} ORDER BY ${orderBy} LIMIT ${lim} OFFSET ${off}`,
    values: where.values,
  };
}

export async function listPublic(
  db: Queryable,
  f: CatalogFilter,
  page: number,
  limit: number,
  withTotal = true,
): Promise<{ rows: ProductCardRow[]; total: number }> {
  const q = catalogSql(f, page, limit);
  const [rows, count] = await Promise.all([
    db.query<ProductCardRow>(q.sql, q.values),
    withTotal ? db.query<{ n: number }>(q.countSql, q.countValues) : null,
  ]);
  return { rows: rows.rows, total: count?.rows[0]?.n ?? rows.rows.length };
}

/** Distinct brands (case-insensitive) of the products matching every filter except `brand`. */
export async function brands(db: Queryable, f: CatalogFilter) {
  const { where } = catalogWhere({ ...f, sort: undefined, q: f.q }, true);
  where.raw("p.brand IS NOT NULL AND btrim(p.brand) <> ''");
  const { rows } = await db.query<{ name: string; count: number }>(
    `SELECT (array_agg(p.brand ORDER BY p.created_at, p.id))[1] AS name, count(*) AS count
     FROM ${PUBLIC_PRODUCT_FROM} ${where.sql}
     GROUP BY lower(p.brand) ORDER BY lower(p.brand) LIMIT 100`,
    where.values,
  );
  return rows;
}

/** One public product by id or slug, with what the detail page shows. */
export async function findPublic(db: Queryable, key: { id: string } | { slug: string }) {
  const [column, value] = 'id' in key ? ['p.id', key.id] : ['p.slug', key.slug];
  const { rows } = await db.query<ProductDetailRow>(
    `SELECT ${PRODUCT_COLUMNS}, s.owner_id, c.name AS category_name, c.slug AS category_slug,
            s.name AS shop_name, s.slug AS shop_slug, s.logo_url AS shop_logo_url, s.city AS shop_city
     FROM ${PUBLIC_PRODUCT_FROM} JOIN categories c ON c.id = p.category_id
     WHERE ${column} = $1 AND ${PUBLIC_PRODUCT_WHERE}`,
    [value],
  );
  return rows[0];
}

/** Public products of the same shop, most viewed first. */
export async function fromSameShop(db: Queryable, p: { id: string; shop_id: string }, limit: number) {
  const { rows } = await db.query<ProductCardRow>(
    `SELECT ${CARD_SELECT} FROM ${PUBLIC_PRODUCT_FROM}
     WHERE ${PUBLIC_PRODUCT_WHERE} AND p.shop_id = $1 AND p.id <> $2
     ORDER BY p.view_count DESC, p.created_at DESC LIMIT $3`,
    [p.shop_id, p.id, limit],
  );
  return rows;
}

/** Public products of the same category from other shops. */
export async function similar(db: Queryable, p: { id: string; shop_id: string; category_id: number }, limit: number) {
  const { rows } = await db.query<ProductCardRow>(
    `SELECT ${CARD_SELECT} FROM ${PUBLIC_PRODUCT_FROM}
     WHERE ${PUBLIC_PRODUCT_WHERE} AND p.category_id = $1 AND p.shop_id <> $2 AND p.id <> $3
     ORDER BY p.view_count DESC, p.created_at DESC LIMIT $4`,
    [p.category_id, p.shop_id, p.id, limit],
  );
  return rows;
}

export async function incrementViews(db: Queryable, id: string): Promise<void> {
  await db.query('UPDATE products SET view_count = view_count + 1 WHERE id = $1', [id]);
}

// ---------- shop's own products ----------

export async function listOwn(db: Queryable, shopId: string, f: OwnListQuery) {
  const where = new Where().add('p.shop_id = ?', shopId);
  if (f.q) where.add('p.title ILIKE ?', likePattern(f.q));
  if (f.status) where.add('p.status = ?', f.status);
  const from = 'products p JOIN shops s ON s.id = p.shop_id';
  const count = await db.query<{ n: number }>(`SELECT count(*) AS n FROM ${from} ${where.sql}`, where.values);
  const lim = where.next(f.limit);
  const off = where.next((f.page - 1) * f.limit);
  const { rows } = await db.query<OwnProductListRow>(
    `SELECT ${CARD_SELECT}, p.status, p.hidden_reason, p.view_count, p.updated_at,
            (SELECT count(*) FROM product_images i WHERE i.product_id = p.id) AS image_count
     FROM ${from} ${where.sql} ORDER BY p.updated_at DESC, p.id DESC LIMIT ${lim} OFFSET ${off}`,
    where.values,
  );
  return { rows, total: count.rows[0]?.n ?? 0 };
}

/** A product of this shop. Another shop's product is simply not found. */
export async function findOwn(db: Queryable, shopId: string, id: string, forUpdate = false) {
  const { rows } = await db.query<ProductRow>(
    `SELECT ${PRODUCT_COLUMNS} FROM products p WHERE p.id = $1 AND p.shop_id = $2${forUpdate ? ' FOR UPDATE' : ''}`,
    [id, shopId],
  );
  return rows[0];
}

export async function slugTaken(db: Queryable, slug: string): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM products WHERE slug = $1', [slug]);
  return Boolean(rowCount);
}

export async function categoryIsActive(db: Queryable, id: number): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM categories WHERE id = $1 AND is_active', [id]);
  return Boolean(rowCount);
}

/** Request field -> column. The only columns a shop can write. */
const WRITABLE: Record<string, string> = {
  title: 'title',
  categoryId: 'category_id',
  brand: 'brand',
  model: 'model',
  price: 'price',
  isNegotiable: 'is_negotiable',
  condition: 'condition',
  stockStatus: 'stock_status',
  quantity: 'quantity',
  warrantyMonths: 'warranty_months',
  description: 'description',
  specs: 'specs',
  status: 'status',
};

export async function insert(db: Queryable, shopId: string, slug: string, input: CreateProductInput): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    `INSERT INTO products (shop_id, slug, title, category_id, brand, model, price, is_negotiable, condition,
       stock_status, quantity, warranty_months, description, specs, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id`,
    [
      shopId,
      slug,
      input.title,
      input.categoryId,
      input.brand ?? null,
      input.model ?? null,
      input.price,
      input.isNegotiable ?? false,
      input.condition,
      input.stockStatus,
      input.quantity ?? null,
      input.warrantyMonths ?? null,
      input.description ?? null,
      JSON.stringify(input.specs ?? {}),
      input.status ?? 'published',
    ],
  );
  return rows[0]!.id;
}

export async function update(db: Queryable, id: string, patch: UpdateProductInput): Promise<void> {
  const { sql, values } = setClause(patch, WRITABLE, 2);
  if (!sql) return;
  await db.query(`UPDATE products SET ${sql} WHERE id = $1`, [
    id,
    ...values.map((v) => (v !== null && typeof v === 'object' ? JSON.stringify(v) : v)),
  ]);
}

export async function remove(db: Queryable, id: string): Promise<void> {
  await db.query('DELETE FROM products WHERE id = $1', [id]);
}

// ---------- images ----------

export async function images(db: Queryable, productId: string): Promise<ImageRow[]> {
  const { rows } = await db.query<ImageRow>(
    `SELECT id, url, public_id, position, is_primary FROM product_images
     WHERE product_id = $1 ORDER BY position, created_at`,
    [productId],
  );
  return rows;
}

export async function insertImages(
  db: Queryable,
  productId: string,
  uploaded: UploadedImage[],
  startPosition: number,
  firstIsPrimary: boolean,
): Promise<void> {
  await db.query(
    `INSERT INTO product_images (product_id, url, public_id, position, is_primary)
     SELECT $1, t.url, t.public_id, $4 + t.ord - 1, ($5 AND t.ord = 1)
     FROM unnest($2::text[], $3::text[]) WITH ORDINALITY AS t(url, public_id, ord)`,
    [productId, uploaded.map((u) => u.url), uploaded.map((u) => u.publicId), startPosition, firstIsPrimary],
  );
}

/** Positions follow `ids`; then exactly one primary: unset all, set one (same transaction). */
export async function reorderImages(db: Queryable, productId: string, ids: string[], coverId: string | undefined) {
  await db.query(
    `UPDATE product_images i SET position = t.ord - 1
     FROM unnest($2::uuid[]) WITH ORDINALITY AS t(id, ord)
     WHERE i.id = t.id AND i.product_id = $1`,
    [productId, ids],
  );
  if (coverId) {
    await db.query('UPDATE product_images SET is_primary = false WHERE product_id = $1 AND is_primary', [productId]);
    await db.query('UPDATE product_images SET is_primary = true WHERE id = $1 AND product_id = $2', [coverId, productId]);
  }
}

/** Deletes one image; if it was the primary, the next by position becomes primary. Returns its public id. */
export async function deleteImage(db: Queryable, productId: string, imageId: string): Promise<string | undefined> {
  const { rows } = await db.query<{ public_id: string; is_primary: boolean }>(
    'DELETE FROM product_images WHERE id = $1 AND product_id = $2 RETURNING public_id, is_primary',
    [imageId, productId],
  );
  const deleted = rows[0];
  if (deleted?.is_primary) {
    await db.query(
      `UPDATE product_images SET is_primary = true WHERE id = (
         SELECT id FROM product_images WHERE product_id = $1 ORDER BY position, created_at LIMIT 1)`,
      [productId],
    );
  }
  return deleted?.public_id;
}
