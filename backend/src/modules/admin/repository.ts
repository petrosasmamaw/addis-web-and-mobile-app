import type { Queryable } from '../../db/pool.js';
import { Where } from '../../db/sql.js';
import type { ApprovalStatus } from '../../types/auth.js';
import type { AuditListQuery, ProductsListQuery } from './schema.js';

export type ApprovalKind = 'shop' | 'electrician';

/** Table names come only from this whitelist. */
const TABLE: Record<ApprovalKind, string> = { shop: 'shops', electrician: 'electrician_profiles' };

interface Paged<T> {
  rows: T[];
  total: number;
}

async function paged<T extends object>(
  db: Queryable,
  where: Where,
  from: string,
  select: string,
  orderBy: string,
  page: number,
  limit: number,
): Promise<Paged<T>> {
  const count = await db.query<{ n: number }>(`SELECT count(*) AS n FROM ${from} ${where.sql}`, where.values);
  const lim = where.next(limit);
  const off = where.next((page - 1) * limit);
  const { rows } = await db.query<T>(
    `SELECT ${select} FROM ${from} ${where.sql} ORDER BY ${orderBy} LIMIT ${lim} OFFSET ${off}`,
    where.values,
  );
  return { rows, total: count.rows[0]?.n ?? 0 };
}

// ---------- dashboard ----------

export async function dashboard(db: Queryable) {
  const counts = await db.query<Record<string, number>>(`
    SELECT
      (SELECT count(*) FROM users)                                          AS users,
      (SELECT count(*) FROM users WHERE role = 'customer')                  AS customers,
      (SELECT count(*) FROM users WHERE NOT is_active)                      AS inactive_users,
      (SELECT count(*) FROM shops)                                          AS shops,
      (SELECT count(*) FROM shops WHERE status = 'approved')                AS approved_shops,
      (SELECT count(*) FROM shops WHERE status = 'pending')                 AS pending_shops,
      (SELECT count(*) FROM electrician_profiles)                           AS electricians,
      (SELECT count(*) FROM electrician_profiles WHERE status = 'approved') AS approved_electricians,
      (SELECT count(*) FROM electrician_profiles WHERE status = 'pending')  AS pending_electricians,
      (SELECT count(*) FROM products)                                       AS products,
      (SELECT count(*) FROM products WHERE status = 'published')            AS published_products,
      (SELECT count(*) FROM products WHERE status = 'hidden')               AS hidden_products`);

  const signups = await db.query<{ date: string; count: number }>(`
    SELECT to_char(d, 'YYYY-MM-DD') AS date, count(u.id) AS count
    FROM generate_series(date_trunc('day', now()) - interval '29 days', date_trunc('day', now()), interval '1 day') AS d
    LEFT JOIN users u ON date_trunc('day', u.created_at) = d
    GROUP BY d ORDER BY d`);

  const topShops = await db.query<{ id: string; name: string; slug: string; views: number }>(`
    SELECT s.id, s.name, s.slug, count(e.id) AS views
    FROM shops s
    JOIN products p ON p.shop_id = s.id
    JOIN analytics_events e ON e.target_id = p.id AND e.type = 'product_view'
                           AND e.created_at > now() - interval '30 days'
    GROUP BY s.id ORDER BY views DESC, s.name LIMIT 5`);

  const activity = await db.query<{ type: string; total: number; last30d: number }>(`
    SELECT type, count(*) AS total, count(*) FILTER (WHERE created_at > now() - interval '30 days') AS last30d
    FROM analytics_events GROUP BY type`);

  const topElectricians = await db.query<{ id: string; full_name: string; views: number; contact_clicks: number }>(`
    SELECT ep.id, u.full_name,
           count(e.id) FILTER (WHERE e.type = 'electrician_view') AS views,
           count(e.id) FILTER (WHERE e.type = 'electrician_contact_click') AS contact_clicks
    FROM electrician_profiles ep
    JOIN users u ON u.id = ep.user_id
    JOIN analytics_events e ON e.target_id = ep.id AND e.type IN ('electrician_view', 'electrician_contact_click')
                           AND e.created_at > now() - interval '30 days'
    GROUP BY ep.id, u.full_name ORDER BY views DESC, contact_clicks DESC, u.full_name LIMIT 5`);

  return {
    counts: counts.rows[0] ?? {},
    signups: signups.rows,
    topShops: topShops.rows,
    activity: activity.rows,
    topElectricians: topElectricians.rows,
  };
}

// ---------- approval transitions ----------

/**
 * Moves the record to `to` only if its current status is in `from` (one atomic UPDATE).
 * Returns undefined when nothing matched (missing id or not an allowed transition).
 */
export async function transition(
  db: Queryable,
  kind: ApprovalKind,
  id: string,
  from: readonly ApprovalStatus[],
  to: ApprovalStatus,
  reviewerId: string,
  reason: string | null,
): Promise<{ id: string; status: ApprovalStatus } | undefined> {
  const { rows } = await db.query<{ id: string; status: ApprovalStatus }>(
    `UPDATE ${TABLE[kind]}
     SET status = $2, rejection_reason = $3, reviewed_by = $4, reviewed_at = now()
     WHERE id = $1 AND status = ANY($5::approval_status[])
     RETURNING id, status`,
    [id, to, reason, reviewerId, from],
  );
  return rows[0];
}

export async function currentStatus(db: Queryable, kind: ApprovalKind, id: string) {
  const { rows } = await db.query<{ status: ApprovalStatus }>(`SELECT status FROM ${TABLE[kind]} WHERE id = $1`, [
    id,
  ]);
  return rows[0]?.status;
}

// ---------- shops ----------

export interface AdminShopRow {
  id: string;
  name: string;
  slug: string;
  city: string | null;
  description: string | null;
  logo_url: string | null;
  cover_url: string | null;
  status: ApprovalStatus;
  rejection_reason: string | null;
  reviewed_at: Date | null;
  reviewed_by_name: string | null;
  created_at: Date;
  owner_id: string;
  owner_name: string;
  owner_phone: string;
  owner_email: string | null;
  owner_telegram: string | null;
  owner_address: string | null;
  owner_active: boolean;
  product_count: number;
  views_30d: number;
  contact_clicks_30d: number;
}

const SHOP_FROM = 'shops s JOIN users u ON u.id = s.owner_id LEFT JOIN users r ON r.id = s.reviewed_by';
const SHOP_SELECT = `s.id, s.name, s.slug, s.city, s.description, s.logo_url, s.cover_url, s.status,
  s.rejection_reason, s.reviewed_at, r.full_name AS reviewed_by_name, s.created_at,
  u.id AS owner_id, u.full_name AS owner_name, u.phone AS owner_phone, u.email AS owner_email,
  u.telegram_username AS owner_telegram, u.address AS owner_address, u.is_active AS owner_active,
  (SELECT count(*) FROM products p WHERE p.shop_id = s.id) AS product_count,
  (SELECT count(*) FROM analytics_events ae WHERE ae.created_at > now() - interval '30 days' AND (
     (ae.type = 'product_view' AND ae.target_id IN (SELECT id FROM products WHERE shop_id = s.id))
     OR (ae.type = 'shop_view' AND ae.target_id = s.id))) AS views_30d,
  (SELECT count(*) FROM analytics_events ae WHERE ae.created_at > now() - interval '30 days' AND (
     (ae.type = 'product_contact_click' AND ae.target_id IN (SELECT id FROM products WHERE shop_id = s.id))
     OR (ae.type = 'shop_contact_click' AND ae.target_id = s.id))) AS contact_clicks_30d`;

export async function listShops(
  db: Queryable,
  f: { status?: ApprovalStatus | undefined; q?: string | undefined; page: number; limit: number },
) {
  const where = new Where();
  if (f.status) where.add('s.status = ?', f.status);
  if (f.q) where.add('(s.name ILIKE ? OR u.full_name ILIKE ? OR u.phone ILIKE ?)', `%${f.q}%`);
  // pending first (oldest first, it is a queue), then newest
  return paged<AdminShopRow>(
    db,
    where,
    SHOP_FROM,
    SHOP_SELECT,
    "(s.status = 'pending') DESC, CASE WHEN s.status = 'pending' THEN s.created_at END ASC, s.created_at DESC, s.id",
    f.page,
    f.limit,
  );
}

export async function getShop(db: Queryable, id: string): Promise<AdminShopRow | undefined> {
  const { rows } = await db.query<AdminShopRow>(`SELECT ${SHOP_SELECT} FROM ${SHOP_FROM} WHERE s.id = $1`, [id]);
  return rows[0];
}

export interface AdminElectricianRow {
  id: string;
  user_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  telegram_username: string | null;
  address: string | null;
  city: string | null;
  avatar_url: string | null;
  is_active: boolean;
  headline: string | null;
  bio: string | null;
  years_experience: number | null;
  service_area: string | null;
  portfolio_images: { url: string; public_id: string }[];
  is_available: boolean;
  status: ApprovalStatus;
  rejection_reason: string | null;
  reviewed_at: Date | null;
  reviewed_by_name: string | null;
  created_at: Date;
  skills: { id: number; name: string; slug: string }[];
  views_30d: number;
  contact_clicks_30d: number;
}

const ELEC_FROM =
  'electrician_profiles e JOIN users u ON u.id = e.user_id LEFT JOIN users r ON r.id = e.reviewed_by';
const ELEC_SELECT = `e.id, e.user_id, u.full_name, u.phone, u.email, u.telegram_username, u.address, u.city,
  u.avatar_url, u.is_active, e.headline, e.bio, e.years_experience, e.service_area, e.portfolio_images,
  e.is_available, e.status, e.rejection_reason, e.reviewed_at, r.full_name AS reviewed_by_name, e.created_at,
  coalesce((SELECT json_agg(json_build_object('id', k.id, 'name', k.name, 'slug', k.slug) ORDER BY k.name)
            FROM electrician_skills es JOIN skills k ON k.id = es.skill_id
            WHERE es.electrician_id = e.id), '[]') AS skills,
  (SELECT count(*) FROM analytics_events ae WHERE ae.type = 'electrician_view' AND ae.target_id = e.id
     AND ae.created_at > now() - interval '30 days') AS views_30d,
  (SELECT count(*) FROM analytics_events ae WHERE ae.type = 'electrician_contact_click' AND ae.target_id = e.id
     AND ae.created_at > now() - interval '30 days') AS contact_clicks_30d`;

export async function listElectricians(
  db: Queryable,
  f: { status?: ApprovalStatus | undefined; q?: string | undefined; page: number; limit: number },
) {
  const where = new Where();
  if (f.status) where.add('e.status = ?', f.status);
  if (f.q) where.add("(u.full_name ILIKE ? OR u.phone ILIKE ? OR coalesce(e.headline, '') ILIKE ?)", `%${f.q}%`);
  return paged<AdminElectricianRow>(
    db,
    where,
    ELEC_FROM,
    ELEC_SELECT,
    "(e.status = 'pending') DESC, CASE WHEN e.status = 'pending' THEN e.created_at END ASC, e.created_at DESC, e.id",
    f.page,
    f.limit,
  );
}

export async function getElectrician(db: Queryable, id: string): Promise<AdminElectricianRow | undefined> {
  const { rows } = await db.query<AdminElectricianRow>(
    `SELECT ${ELEC_SELECT} FROM ${ELEC_FROM} WHERE e.id = $1`,
    [id],
  );
  return rows[0];
}

// ---------- products ----------

export interface AdminProductRow {
  id: string;
  slug: string;
  title: string;
  price: string;
  currency: string;
  status: string;
  hidden_reason: string | null;
  stock_status: string;
  view_count: number;
  created_at: Date;
  shop_id: string;
  shop_name: string;
  shop_slug: string;
  category_id: number;
  category_name: string;
  cover_image: string | null;
}

const PRODUCT_FROM = 'products p JOIN shops s ON s.id = p.shop_id JOIN categories c ON c.id = p.category_id';
const PRODUCT_SELECT = `p.id, p.slug, p.title, p.price, p.currency, p.status, p.hidden_reason, p.stock_status,
  p.view_count, p.created_at, s.id AS shop_id, s.name AS shop_name, s.slug AS shop_slug,
  c.id AS category_id, c.name AS category_name,
  (SELECT i.url FROM product_images i WHERE i.product_id = p.id AND i.is_primary LIMIT 1) AS cover_image`;

export async function listProducts(
  db: Queryable,
  f: Omit<ProductsListQuery, 'shop'> & { shop?: string | undefined; shopId?: string | undefined },
) {
  const where = new Where();
  if (f.shopId) where.add('p.shop_id = ?', f.shopId);
  if (f.shop) where.add('s.slug = ?', f.shop);
  if (f.category) where.add('(c.slug = ? OR c.parent_id = (SELECT id FROM categories WHERE slug = ?))', f.category);
  if (f.status) where.add('p.status = ?', f.status);
  if (f.q) where.add("(p.title ILIKE ? OR coalesce(p.brand, '') ILIKE ?)", `%${f.q}%`);
  return paged<AdminProductRow>(db, where, PRODUCT_FROM, PRODUCT_SELECT, 'p.created_at DESC, p.id', f.page, f.limit);
}

export async function productStatus(db: Queryable, id: string) {
  const { rows } = await db.query<{ status: string }>('SELECT status FROM products WHERE id = $1 FOR UPDATE', [id]);
  return rows[0]?.status;
}

export async function setProductStatus(db: Queryable, id: string, status: string, hiddenReason: string | null) {
  await db.query('UPDATE products SET status = $2, hidden_reason = $3 WHERE id = $1', [id, status, hiddenReason]);
}

/** The status a product had before its most recent hide (from the audit log). */
export async function statusBeforeHide(db: Queryable, id: string): Promise<string | undefined> {
  const { rows } = await db.query<{ from: string | null }>(
    `SELECT meta->>'from' AS "from" FROM audit_logs
     WHERE entity = 'product' AND entity_id = $1 AND action = 'product.hide'
     ORDER BY id DESC LIMIT 1`,
    [id],
  );
  return rows[0]?.from ?? undefined;
}

// ---------- audit ----------

export interface AuditRow {
  id: number;
  action: string;
  entity: string;
  entity_id: string | null;
  meta: Record<string, unknown>;
  created_at: Date;
  actor_id: string | null;
  actor_name: string | null;
}

export async function listAudit(db: Queryable, f: AuditListQuery) {
  const where = new Where();
  if (f.entity) where.add('a.entity = ?', f.entity);
  if (f.action) where.add('a.action = ?', f.action);
  return paged<AuditRow>(
    db,
    where,
    'audit_logs a LEFT JOIN users u ON u.id = a.actor_id',
    'a.id, a.action, a.entity, a.entity_id, a.meta, a.created_at, a.actor_id, u.full_name AS actor_name',
    'a.id DESC',
    f.page,
    f.limit,
  );
}

// ---------- per-type statistics ----------

export async function shopStatsSummary(db: Queryable) {
  const { rows } = await db.query<Record<string, number>>(`
    SELECT
      (SELECT count(*) FROM shops)                                     AS total,
      (SELECT count(*) FROM shops WHERE status = 'approved')           AS approved,
      (SELECT count(*) FROM shops WHERE status = 'pending')            AS pending,
      (SELECT count(*) FROM shops WHERE status = 'rejected')           AS rejected,
      (SELECT count(*) FROM shops WHERE status = 'suspended')          AS suspended,
      (SELECT count(*) FROM products)                                  AS products,
      (SELECT count(*) FROM products WHERE status = 'published')       AS published_products,
      (SELECT count(*) FROM products WHERE status = 'hidden')          AS hidden_products,
      (SELECT count(*) FROM analytics_events
        WHERE type = 'product_view' AND created_at > now() - interval '30 days') AS views_30d,
      (SELECT count(*) FROM analytics_events
        WHERE type IN ('product_contact_click', 'shop_contact_click')
          AND created_at > now() - interval '30 days') AS contact_clicks_30d`);
  return rows[0] ?? {};
}

export async function electricianStatsSummary(db: Queryable) {
  const { rows } = await db.query<Record<string, number>>(`
    SELECT
      count(*)                                         AS total,
      count(*) FILTER (WHERE status = 'approved')      AS approved,
      count(*) FILTER (WHERE status = 'pending')       AS pending,
      count(*) FILTER (WHERE status = 'rejected')      AS rejected,
      count(*) FILTER (WHERE status = 'suspended')     AS suspended,
      count(*) FILTER (WHERE status = 'approved' AND is_available) AS available,
      (SELECT count(DISTINCT electrician_id) FROM electrician_skills) AS with_skills,
      (SELECT count(*) FROM analytics_events
        WHERE type = 'electrician_view' AND created_at > now() - interval '30 days') AS views_30d,
      (SELECT count(*) FROM analytics_events
        WHERE type = 'electrician_contact_click' AND created_at > now() - interval '30 days') AS contact_clicks_30d
    FROM electrician_profiles`);
  return rows[0] ?? {};
}
