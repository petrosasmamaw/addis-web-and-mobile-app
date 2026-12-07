import type { Queryable } from '../../db/pool.js';
import { PUBLIC_PRODUCT_FROM, PUBLIC_PRODUCT_WHERE } from '../../db/visibility.js';
import { CARD_SELECT, type ProductCardRow } from '../products/repository.js';

export async function exists(db: Queryable, userId: string, productId: string): Promise<boolean> {
  const { rowCount } = await db.query('SELECT 1 FROM favorites WHERE user_id = $1 AND product_id = $2', [
    userId,
    productId,
  ]);
  return Boolean(rowCount);
}

/** Saved products that are still public, most recently saved first. */
export async function list(db: Queryable, userId: string, page: number, limit: number) {
  const from = `favorites f JOIN ${PUBLIC_PRODUCT_FROM} ON p.id = f.product_id`;
  const where = `WHERE f.user_id = $1 AND ${PUBLIC_PRODUCT_WHERE}`;
  const [rows, count] = await Promise.all([
    db.query<ProductCardRow>(
      `SELECT ${CARD_SELECT} FROM ${from} ${where} ORDER BY f.created_at DESC, p.id LIMIT $2 OFFSET $3`,
      [userId, limit, (page - 1) * limit],
    ),
    db.query<{ n: number }>(`SELECT count(*) AS n FROM ${from} ${where}`, [userId]),
  ]);
  return { rows: rows.rows, total: count.rows[0]?.n ?? 0 };
}

export async function add(db: Queryable, userId: string, productId: string): Promise<void> {
  await db.query('INSERT INTO favorites (user_id, product_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [
    userId,
    productId,
  ]);
}

export async function remove(db: Queryable, userId: string, productId: string): Promise<void> {
  await db.query('DELETE FROM favorites WHERE user_id = $1 AND product_id = $2', [userId, productId]);
}
