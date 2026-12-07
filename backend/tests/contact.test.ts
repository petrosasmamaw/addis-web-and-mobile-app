import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { API, app, bearer } from './helpers.js';
import {
  childCategory,
  createProduct,
  makeCustomer,
  makeElectrician,
  makeShop,
  productBody,
  setShopStatus,
  type ShopFixture,
} from './fixtures.js';

let shop: ShopFixture;
let productId: string;

beforeAll(async () => {
  const category = await childCategory();
  shop = await makeShop({ name: 'Contact Gate Shop', telegram: 'contact_gate_tg' });
  productId = (await createProduct(shop.token, productBody(category.id))).id;
});

const events = async (type: string, targetId: string) =>
  (
    await pool.query<{ n: number }>('SELECT count(*)::int AS n FROM analytics_events WHERE type = $1 AND target_id = $2', [
      type,
      targetId,
    ])
  ).rows[0]!.n;

describe('Gate 5: contact reveal', () => {
  it('guest and customer both get the contact, each click recorded; /shop/stats shows it', async () => {
    const guest = await request(app).post(`${API}/products/${productId}/contact`);
    expect(guest.status).toBe(200);
    expect(guest.body.data.phone).toBe(shop.phone);
    expect(await events('product_contact_click', productId)).toBe(1);

    const customer = await makeCustomer();
    const res = await request(app).post(`${API}/products/${productId}/contact`).set(bearer(customer.token));
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toEqual({
      name: 'Contact Gate Shop',
      phone: shop.phone,
      telegramUsername: 'contact_gate_tg',
      address: 'Bole, Addis Ababa',
    });
    expect(await events('product_contact_click', productId)).toBe(2);

    // Same customer again within seconds (double tap): data again, no second event.
    expect((await request(app).post(`${API}/products/${productId}/contact`).set(bearer(customer.token))).status).toBe(200);
    expect(await events('product_contact_click', productId)).toBe(2);

    const stats = await request(app).get(`${API}/shop/stats`).set(bearer(shop.token));
    expect(stats.status).toBe(200);
    expect(stats.body.data.totals.contactClicks).toBe(2);
    const today = stats.body.data.daily.at(-1);
    expect(today.contactClicks).toBe(2);
    expect(stats.body.data.topProducts[0]).toMatchObject({ id: productId, contactClicks: 2 });
  });

  it('the owner revealing their own contact is not counted', async () => {
    const before = await events('product_contact_click', productId);
    expect((await request(app).post(`${API}/products/${productId}/contact`).set(bearer(shop.token))).status).toBe(200);
    expect(await events('product_contact_click', productId)).toBe(before);
  });

  it('shop and electrician contacts work the same way', async () => {
    const customer = await makeCustomer();
    const s = await request(app).post(`${API}/shops/${shop.slug}/contact`).set(bearer(customer.token));
    expect(s.status).toBe(200);
    expect(s.body.data).toMatchObject({ name: 'Contact Gate Shop', phone: shop.phone });
    expect(await events('shop_contact_click', shop.shopId)).toBe(1);

    const e = await makeElectrician();
    const res = await request(app).post(`${API}/electricians/${e.profileId}/contact`).set(bearer(customer.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Tesfaye Alemu', phone: e.phone });
    expect(await events('electrician_contact_click', e.profileId)).toBe(1);
  });

  it('a target that is not public -> 404 and nothing is revealed', async () => {
    const customer = await makeCustomer();
    const other = await makeShop();
    const category = await childCategory();
    const p = await createProduct(other.token, productBody(category.id));
    await setShopStatus(other.shopId, 'suspended');

    for (const path of [`/products/${p.id}/contact`, `/shops/${other.slug}/contact`]) {
      const res = await request(app).post(`${API}${path}`).set(bearer(customer.token));
      expect(res.status, path).toBe(404);
      expect(JSON.stringify(res.body)).not.toContain(other.phone);
    }
    const pending = await makeElectrician({ approve: false });
    expect(
      (await request(app).post(`${API}/electricians/${pending.profileId}/contact`).set(bearer(customer.token))).status,
    ).toBe(404);
    expect((await request(app).post(`${API}/products/not-a-uuid/contact`).set(bearer(customer.token))).status).toBe(404);
  });
});
