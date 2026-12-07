import type { Queryable } from '../../db/pool.js';

export type EventType =
  | 'product_view'
  | 'product_contact_click'
  | 'shop_view'
  | 'shop_contact_click'
  | 'electrician_view'
  | 'electrician_contact_click';

export interface NewEvent {
  type: EventType;
  targetId: string;
  viewerId: string | null;
  ipHash: string | null;
}

/** Same viewer (or IP hash for guests) recorded this event in the last few seconds (a double tap or reload). */
export async function recentExists(db: Queryable, e: NewEvent): Promise<boolean> {
  const [who, value] = e.viewerId ? ['viewer_id = $3', e.viewerId] : ['viewer_id IS NULL AND ip_hash = $3', e.ipHash];
  const { rowCount } = await db.query(
    `SELECT 1 FROM analytics_events
     WHERE type = $1 AND target_id = $2 AND ${who} AND created_at > now() - interval '10 seconds'
     LIMIT 1`,
    [e.type, e.targetId, value],
  );
  return Boolean(rowCount);
}

export async function insert(db: Queryable, e: NewEvent): Promise<void> {
  await db.query('INSERT INTO analytics_events (type, target_id, viewer_id, ip_hash) VALUES ($1, $2, $3, $4)', [
    e.type,
    e.targetId,
    e.viewerId,
    e.viewerId ? null : e.ipHash,
  ]);
}

/** Events of one shop (its products' and its own page's) in the last `days` days. Params: $1 shop id, $2 days. */
const SHOP_EVENTS = `
  SELECT e.type, e.target_id, e.created_at
  FROM analytics_events e
  WHERE e.created_at >= date_trunc('day', now()) - ($2::int - 1) * interval '1 day'
    AND (
      (e.type IN ('product_view', 'product_contact_click')
        AND e.target_id IN (SELECT id FROM products WHERE shop_id = $1))
      OR (e.type IN ('shop_view', 'shop_contact_click') AND e.target_id = $1)
    )`;

const CLICK = "('product_contact_click', 'shop_contact_click')";

/** Shared by GET /shop/stats and GET /admin/shops/:id (docs/02-database.md "Stats queries"). */
export async function shopStats(db: Queryable, shopId: string, days: number) {
  const params = [shopId, days];
  const [totals, daily, top] = await Promise.all([
    db.query<{ products: number; views: number; contact_clicks: number; shop_views: number }>(
      `WITH ev AS (${SHOP_EVENTS})
       SELECT (SELECT count(*) FROM products WHERE shop_id = $1) AS products,
              count(*) FILTER (WHERE type = 'product_view') AS views,
              count(*) FILTER (WHERE type IN ${CLICK}) AS contact_clicks,
              count(*) FILTER (WHERE type = 'shop_view') AS shop_views
       FROM ev`,
      params,
    ),
    db.query<{ date: string; views: number; contact_clicks: number }>(
      `WITH ev AS (${SHOP_EVENTS})
       SELECT to_char(d, 'YYYY-MM-DD') AS date,
              count(ev.type) FILTER (WHERE ev.type = 'product_view') AS views,
              count(ev.type) FILTER (WHERE ev.type IN ${CLICK}) AS contact_clicks
       FROM generate_series(date_trunc('day', now()) - ($2::int - 1) * interval '1 day',
                            date_trunc('day', now()), interval '1 day') AS d
       LEFT JOIN ev ON date_trunc('day', ev.created_at) = d
       GROUP BY d ORDER BY d`,
      params,
    ),
    db.query<{ id: string; title: string; slug: string; status: string; views: number; contact_clicks: number }>(
      `WITH ev AS (${SHOP_EVENTS})
       SELECT p.id, p.title, p.slug, p.status,
              count(ev.type) FILTER (WHERE ev.type = 'product_view') AS views,
              count(ev.type) FILTER (WHERE ev.type = 'product_contact_click') AS contact_clicks
       FROM products p LEFT JOIN ev ON ev.target_id = p.id
       WHERE p.shop_id = $1
       GROUP BY p.id
       ORDER BY views DESC, contact_clicks DESC, p.created_at DESC
       LIMIT 500`,
      params,
    ),
  ]);
  const t = totals.rows[0];
  return {
    days,
    totals: {
      products: t?.products ?? 0,
      views: t?.views ?? 0,
      contactClicks: t?.contact_clicks ?? 0,
      shopViews: t?.shop_views ?? 0,
    },
    daily: daily.rows.map((r) => ({ date: r.date, views: r.views, contactClicks: r.contact_clicks })),
    topProducts: top.rows.map((r) => ({
      id: r.id,
      title: r.title,
      slug: r.slug,
      status: r.status,
      views: r.views,
      contactClicks: r.contact_clicks,
    })),
  };
}
