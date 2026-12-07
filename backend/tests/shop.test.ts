import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { API, app, bearer } from './helpers.js';
import {
  childCategory,
  createProduct,
  JPEG,
  makeCustomer,
  makeShop,
  PNG,
  productBody,
  setShopStatus,
  TEXT,
  uploadImages,
  WEBP,
  type ShopFixture,
} from './fixtures.js';

let category: { id: number; slug: string };

beforeAll(async () => {
  category = await childCategory();
});

describe('Gate 1: only approved shops can change products', () => {
  it('pending shop -> 403 ACCOUNT_PENDING; suspended -> ACCOUNT_SUSPENDED; rejected -> ACCOUNT_PENDING', async () => {
    const shop = await makeShop({ approve: false });
    const send = () => request(app).post(`${API}/shop/products`).set(bearer(shop.token)).send(productBody(category.id));

    const pending = await send();
    expect(pending.status).toBe(403);
    expect(pending.body.error.code).toBe('ACCOUNT_PENDING');

    await setShopStatus(shop.shopId, 'suspended');
    const suspended = await send();
    expect(suspended.status).toBe(403);
    expect(suspended.body.error.code).toBe('ACCOUNT_SUSPENDED');

    await setShopStatus(shop.shopId, 'rejected');
    expect((await send()).body.error.code).toBe('ACCOUNT_PENDING');

    const { rows } = await pool.query('SELECT 1 FROM products WHERE shop_id = $1', [shop.shopId]);
    expect(rows).toHaveLength(0);
  });

  it('no token -> 401; a customer -> 403 on /shop routes', async () => {
    expect((await request(app).get(`${API}/shop/products`)).status).toBe(401);
    const customer = await makeCustomer();
    expect((await request(app).get(`${API}/shop/products`).set(bearer(customer.token))).status).toBe(403);
  });
});

describe('Gate 2: product with images', () => {
  let shop: ShopFixture;
  beforeAll(async () => {
    shop = await makeShop();
  });

  it('creates a product with 3 images; deleting the primary promotes the next; a 9th image -> 422', async () => {
    const product = await createProduct(shop.token, productBody(category.id));
    expect(product.status).toBe('published');

    const up = await uploadImages(shop.token, product.id, [PNG, JPEG, WEBP]);
    expect(up.status, JSON.stringify(up.body)).toBe(201);
    const images = up.body.data.images as { id: string; isPrimary: boolean; position: number }[];
    expect(images).toHaveLength(3);
    expect(images.map((i) => i.position)).toEqual([0, 1, 2]);
    expect(images.filter((i) => i.isPrimary).map((i) => i.id)).toEqual([images[0]!.id]);

    const del = await request(app)
      .delete(`${API}/shop/products/${product.id}/images/${images[0]!.id}`)
      .set(bearer(shop.token));
    expect(del.status).toBe(200);
    const after = del.body.data.images as { id: string; isPrimary: boolean }[];
    expect(after).toHaveLength(2);
    expect(after.find((i) => i.isPrimary)?.id).toBe(images[1]!.id);

    // 2 left + 6 = 8 (the max); one more -> 422
    expect((await uploadImages(shop.token, product.id, [PNG, PNG, PNG, PNG, PNG, PNG])).status).toBe(201);
    const ninth = await uploadImages(shop.token, product.id, [PNG]);
    expect(ninth.status).toBe(422);
    expect(ninth.body.error.details[0].field).toBe('images');
    const { rows } = await pool.query('SELECT count(*)::int AS n FROM product_images WHERE product_id = $1', [product.id]);
    expect(rows[0].n).toBe(8);
  });

  it('rejects a file that is not really an image (magic bytes), and a request with no file', async () => {
    const product = await createProduct(shop.token, productBody(category.id));
    const fake = await uploadImages(shop.token, product.id, [TEXT]);
    expect(fake.status).toBe(422);
    expect(fake.body.error.message).toMatch(/JPEG, PNG or WebP/);
    expect((await uploadImages(shop.token, product.id, [])).status).toBe(422);
  });

  it('reorders images and sets exactly one cover in one go', async () => {
    const product = await createProduct(shop.token, productBody(category.id));
    const up = await uploadImages(shop.token, product.id, [PNG, JPEG, WEBP]);
    const ids = (up.body.data.images as { id: string }[]).map((i) => i.id);
    const reversed = [...ids].reverse();
    const res = await request(app)
      .patch(`${API}/shop/products/${product.id}/images/order`)
      .set(bearer(shop.token))
      .send({ imageIds: reversed, coverId: ids[1] });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    const images = res.body.data.images as { id: string; isPrimary: boolean }[];
    expect(images.map((i) => i.id)).toEqual(reversed);
    expect(images.filter((i) => i.isPrimary).map((i) => i.id)).toEqual([ids[1]]);

    const partial = await request(app)
      .patch(`${API}/shop/products/${product.id}/images/order`)
      .set(bearer(shop.token))
      .send({ imageIds: ids.slice(1) });
    expect(partial.status).toBe(422);
  });

  it('validates specs, makes unique slugs, and hard-deletes', async () => {
    const tooMany = Object.fromEntries(Array.from({ length: 21 }, (_, i) => [`k${i}`, 'v']));
    const bad = await request(app)
      .post(`${API}/shop/products`)
      .set(bearer(shop.token))
      .send(productBody(category.id, { specs: tooMany }));
    expect(bad.status).toBe(422);

    const longValue = await request(app)
      .post(`${API}/shop/products`)
      .set(bearer(shop.token))
      .send(productBody(category.id, { specs: { Voltage: 'x'.repeat(201) } }));
    expect(longValue.status).toBe(422);

    const a = await createProduct(shop.token, productBody(category.id, { title: 'Same Title Breaker 16A' }));
    const b = await createProduct(shop.token, productBody(category.id, { title: 'Same Title Breaker 16A' }));
    expect(a.slug).not.toBe(b.slug);
    expect(b.slug).toMatch(/^same-title-breaker-16a-[a-z0-9]{4}$/);

    const del = await request(app).delete(`${API}/shop/products/${a.id}`).set(bearer(shop.token));
    expect(del.status).toBe(200);
    expect((await request(app).get(`${API}/shop/products/${a.id}`).set(bearer(shop.token))).status).toBe(404);
  });

  it('a hidden product cannot change status, but its other fields can be edited', async () => {
    const product = await createProduct(shop.token, productBody(category.id));
    await pool.query("UPDATE products SET status = 'hidden', hidden_reason = 'Fake listing' WHERE id = $1", [product.id]);
    const publish = await request(app)
      .patch(`${API}/shop/products/${product.id}`)
      .set(bearer(shop.token))
      .send({ status: 'published' });
    expect(publish.status).toBe(409);

    const edit = await request(app)
      .patch(`${API}/shop/products/${product.id}`)
      .set(bearer(shop.token))
      .send({ price: 99.99, description: 'Fixed listing' });
    expect(edit.status).toBe(200);
    expect(edit.body.data).toMatchObject({ status: 'hidden', price: 99.99 });
  });

  it('lists own products in every status, filtered by status', async () => {
    const draft = await createProduct(shop.token, productBody(category.id, { status: 'draft' }));
    const res = await request(app).get(`${API}/shop/products?status=draft`).set(bearer(shop.token));
    expect(res.status).toBe(200);
    expect(res.body.data.map((p: { id: string }) => p.id)).toContain(draft.id);
    expect(res.body.data.every((p: { status: string }) => p.status === 'draft')).toBe(true);
  });
});

describe('Gate 3: shops only touch their own products', () => {
  it('shop B reading, editing, deleting or uploading to shop A’s product -> 404', async () => {
    const a = await makeShop();
    const b = await makeShop();
    const product = await createProduct(a.token, productBody(category.id));

    const as = (r: request.Test) => r.set(bearer(b.token));
    expect((await as(request(app).get(`${API}/shop/products/${product.id}`))).status).toBe(404);
    expect((await as(request(app).patch(`${API}/shop/products/${product.id}`)).send({ price: 1 })).status).toBe(404);
    expect((await as(request(app).delete(`${API}/shop/products/${product.id}`))).status).toBe(404);
    expect((await uploadImages(b.token, product.id, [PNG])).status).toBe(404);

    const { rows } = await pool.query('SELECT price FROM products WHERE id = $1', [product.id]);
    expect(Number(rows[0].price)).toBe(1250.5);
  });
});

describe('shop self-service', () => {
  it('PATCH /shop/me on a rejected shop saves, resubmits to pending, clears the reason, and audits it', async () => {
    const shop = await makeShop({ approve: false });
    await pool.query("UPDATE shops SET status = 'rejected', rejection_reason = 'Blurry logo' WHERE id = $1", [shop.shopId]);

    const res = await request(app).patch(`${API}/shop/me`).set(bearer(shop.token)).send({ description: 'Better now' });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'pending', rejectionReason: null, description: 'Better now' });

    const { rows } = await pool.query("SELECT 1 FROM audit_logs WHERE action = 'shop.resubmit' AND entity_id = $1", [shop.shopId]);
    expect(rows).toHaveLength(1);

    // Now pending: further edits wait for the review.
    const again = await request(app).patch(`${API}/shop/me`).set(bearer(shop.token)).send({ description: 'x y z' });
    expect(again.body.error.code).toBe('ACCOUNT_PENDING');
  });

  it('approved shop uploads a logo; the slug stays the same after a rename', async () => {
    const shop = await makeShop();
    const logo = await request(app).post(`${API}/shop/me/logo`).set(bearer(shop.token)).attach('image', PNG, 'logo.png');
    expect(logo.status, JSON.stringify(logo.body)).toBe(200);
    expect(logo.body.data.logoUrl).toMatch(/^https:\/\/res\.cloudinary\.com\//);

    const renamed = await request(app).patch(`${API}/shop/me`).set(bearer(shop.token)).send({ name: 'Renamed Shop' });
    expect(renamed.body.data).toMatchObject({ name: 'Renamed Shop', slug: shop.slug, status: 'approved' });
  });

  it('/shop/stats returns totals, a daily series of `days` points, and top products', async () => {
    const shop = await makeShop();
    await createProduct(shop.token, productBody(category.id));
    const res = await request(app).get(`${API}/shop/stats?days=7`).set(bearer(shop.token));
    expect(res.status).toBe(200);
    expect(res.body.data.totals).toEqual({ products: 1, views: 0, contactClicks: 0, shopViews: 0 });
    expect(res.body.data.daily).toHaveLength(7);
    expect(res.body.data.topProducts).toHaveLength(1);
    expect((await request(app).get(`${API}/shop/stats?days=0`).set(bearer(shop.token))).status).toBe(422);
  });
});
