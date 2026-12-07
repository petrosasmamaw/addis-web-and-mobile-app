import request from 'supertest';
import { expect } from 'vitest';
import { pool } from '../src/db/pool.js';
import { API, adminToken, app, bearer, customerBody, electricianBody, register, shopBody } from './helpers.js';

/** Smallest buffers whose magic bytes pass the real type check. */
export const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52]),
  Buffer.alloc(32),
]);
export const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 0x4a, 0x46, 0x49, 0x46, 0]), Buffer.alloc(32)]);
export const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(32)]);
export const TEXT = Buffer.from('this is not an image, just text pretending to be one');

let n = 0;
/** A short unique word so assertions do not depend on what other test files created. */
export const uniqueWord = (prefix = 'zq') => `${prefix}${Date.now().toString(36)}${(n++).toString(36)}`;

export interface ShopFixture {
  token: string;
  userId: string;
  shopId: string;
  slug: string;
  phone: string;
}

/** A shop owner, approved by the admin unless `approve` is false. */
export async function makeShop(opts: { name?: string; approve?: boolean; telegram?: string } = {}): Promise<ShopFixture> {
  const body = shopBody({ shopName: opts.name ?? `Shop ${uniqueWord()}` });
  const { user, accessToken } = await register('shop', body);
  if (opts.approve !== false) {
    const admin = await adminToken();
    const res = await request(app).post(`${API}/admin/shops/${user.shop!.id}/approve`).set(bearer(admin));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  }
  await pool.query("UPDATE users SET telegram_username = $2, address = 'Bole, Addis Ababa' WHERE id = $1", [
    user.id,
    opts.telegram ?? 'volt_shop_tg',
  ]);
  const { rows } = await pool.query<{ slug: string; phone: string }>(
    'SELECT s.slug, u.phone FROM shops s JOIN users u ON u.id = s.owner_id WHERE s.id = $1',
    [user.shop!.id],
  );
  return { token: accessToken, userId: user.id, shopId: user.shop!.id, slug: rows[0]!.slug, phone: rows[0]!.phone };
}

export async function makeCustomer() {
  const { user, accessToken } = await register('customer', customerBody());
  return { token: accessToken, userId: user.id };
}

export async function makeElectrician(opts: { approve?: boolean } = {}) {
  const { user, accessToken } = await register('electrician', electricianBody());
  if (opts.approve !== false) {
    const admin = await adminToken();
    const res = await request(app)
      .post(`${API}/admin/electricians/${user.electrician!.id}/approve`)
      .set(bearer(admin));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
  }
  const { rows } = await pool.query<{ phone: string }>('SELECT phone FROM users WHERE id = $1', [user.id]);
  return { token: accessToken, userId: user.id, profileId: user.electrician!.id, phone: rows[0]!.phone };
}

/** A seeded child category and its parent's slug. */
export async function childCategory() {
  const { rows } = await pool.query<{ id: number; slug: string; parent_slug: string }>(
    `SELECT c.id, c.slug, pc.slug AS parent_slug FROM categories c JOIN categories pc ON pc.id = c.parent_id
     WHERE c.is_active ORDER BY c.id LIMIT 1`,
  );
  return rows[0]!;
}

export async function otherChildCategory(notId: number) {
  const { rows } = await pool.query<{ id: number; slug: string }>(
    'SELECT id, slug FROM categories WHERE parent_id IS NOT NULL AND is_active AND id <> $1 ORDER BY id LIMIT 1',
    [notId],
  );
  return rows[0]!;
}

export function productBody(categoryId: number, overrides: Record<string, unknown> = {}) {
  return {
    title: `Product ${uniqueWord()}`,
    categoryId,
    price: 1250.5,
    condition: 'new',
    stockStatus: 'in_stock',
    brand: 'Schneider',
    specs: { Voltage: '220V' },
    ...overrides,
  };
}

export async function createProduct(token: string, body: Record<string, unknown>) {
  const res = await request(app).post(`${API}/shop/products`).set(bearer(token)).send(body);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.data as { id: string; slug: string; status: string; images: { id: string; isPrimary: boolean; position: number }[] };
}

export function uploadImages(token: string, productId: string, files: Buffer[]) {
  let req = request(app).post(`${API}/shop/products/${productId}/images`).set(bearer(token));
  files.forEach((f, i) => {
    req = req.attach('images', f, `img${i}.png`);
  });
  return req;
}

/** Sets an approval status directly (the admin flow itself is tested in admin.test.ts). */
export async function setShopStatus(shopId: string, status: string) {
  await pool.query('UPDATE shops SET status = $2 WHERE id = $1', [shopId, status]);
}
