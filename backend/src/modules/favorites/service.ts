import { pool } from '../../db/pool.js';
import { pageMeta } from '../../utils/response.js';
import { toProductCard } from '../products/dto.js';
import { publicProduct } from '../products/service.js';
import * as repo from './repository.js';

export async function list(userId: string, page: number, limit: number) {
  const { rows, total } = await repo.list(pool, userId, page, limit);
  return { items: rows.map(toProductCard), meta: pageMeta(page, limit, total) };
}

/** Idempotent. Only a public product can be saved (404 otherwise). */
export async function add(userId: string, productId: string) {
  await publicProduct(productId);
  await repo.add(pool, userId, productId);
  return { productId, isFavorite: true };
}

/** Idempotent: removing something not saved is still 200. */
export async function remove(userId: string, productId: string) {
  await repo.remove(pool, userId, productId);
  return { productId, isFavorite: false };
}
