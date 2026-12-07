import { pool } from '../../db/pool.js';
import { toElectricianCard } from '../electricians/dto.js';
import * as electricians from '../electricians/repository.js';
import { toProductCard } from '../products/dto.js';
import * as products from '../products/repository.js';
import { toShopSearchItem } from '../shops/dto.js';
import * as shops from '../shops/repository.js';

/** The header search dropdown: a few of each, public only. */
export async function search(q: string) {
  const [p, s, e] = await Promise.all([
    products.listPublic(pool, { q }, 1, 5, false),
    shops.searchPublic(pool, q, 3),
    electricians.searchPublic(pool, q, 3),
  ]);
  return {
    products: p.rows.map(toProductCard),
    shops: s.map(toShopSearchItem),
    electricians: e.map(toElectricianCard),
  };
}
