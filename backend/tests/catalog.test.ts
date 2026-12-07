import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { catalogSql } from '../src/modules/products/repository.js';
import { API, adminToken, app, bearer } from './helpers.js';
import {
  childCategory,
  createProduct,
  makeCustomer,
  makeElectrician,
  makeShop,
  otherChildCategory,
  PNG,
  productBody,
  uniqueWord,
  uploadImages,
  type ShopFixture,
} from './fixtures.js';

let category: { id: number; slug: string; parent_slug: string };
let otherCategory: { id: number; slug: string };

beforeAll(async () => {
  category = await childCategory();
  otherCategory = await otherChildCategory(category.id);
});

const ids = (res: request.Response) => (res.body.data as { id: string }[]).map((p) => p.id);

describe('public catalog filters', () => {
  let shop: ShopFixture;
  const word = uniqueWord('flt');
  const made: Record<string, string> = {};

  beforeAll(async () => {
    shop = await makeShop();
    const t = shop.token;
    made.cheap = (await createProduct(t, productBody(category.id, { title: `${word} cheap`, price: 100, brand: 'ABB' }))).id;
    made.mid = (await createProduct(t, productBody(category.id, { title: `${word} mid`, price: 500, brand: 'abb', condition: 'used' }))).id;
    made.dear = (
      await createProduct(t, productBody(otherCategory.id, { title: `${word} dear`, price: 900, brand: 'Legrand', stockStatus: 'out_of_stock' }))
    ).id;
    made.draft = (await createProduct(t, productBody(category.id, { title: `${word} draft`, status: 'draft' }))).id;
    await uploadImages(t, made.cheap, [PNG]);
  });

  const list = (qs: string) => request(app).get(`${API}/products?shop=${shop.slug}&${qs}`);

  it('shows published products only, newest first, as product cards', async () => {
    const res = await list('');
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([made.dear, made.mid, made.cheap]);
    expect(res.body.meta).toMatchObject({ page: 1, limit: 20, total: 3 });
    const card = res.body.data.find((p: { id: string }) => p.id === made.cheap);
    expect(Object.keys(card).sort()).toEqual(
      ['brand', 'condition', 'coverImage', 'createdAt', 'currency', 'id', 'isNegotiable', 'price', 'shop', 'slug', 'stockStatus', 'title'].sort(),
    );
    expect(card.coverImage).toMatch(/^https:\/\//);
    expect(card.shop).toEqual({ name: expect.any(String), slug: shop.slug, city: 'Addis Ababa' });
  });

  it('filters by price, brand (case-insensitive), condition, stock, and category (parent includes children)', async () => {
    expect(ids(await list('minPrice=200&maxPrice=950&sort=price_asc'))).toEqual([made.mid, made.dear]);
    expect(ids(await list('brand=ABB&sort=price_asc'))).toEqual([made.cheap, made.mid]);
    expect(ids(await list('condition=used'))).toEqual([made.mid]);
    expect(ids(await list('inStock=true&sort=price_desc'))).toEqual([made.mid, made.cheap]);
    expect(ids(await list(`category=${category.slug}&sort=price_asc`))).toEqual([made.cheap, made.mid]);
    expect(ids(await list(`category=${category.parent_slug}`))).toEqual(expect.arrayContaining([made.cheap, made.mid]));
    expect(ids(await list('sort=price_desc'))).toEqual([made.dear, made.mid, made.cheap]);
  });

  it('caps limit at 50 and rejects minPrice > maxPrice', async () => {
    expect((await list('limit=500')).body.meta.limit).toBe(50);
    const bad = await list('minPrice=10&maxPrice=5');
    expect(bad.status).toBe(422);
    expect(bad.body.error.details[0].field).toBe('minPrice');
  });

  it('brands lists distinct brands with counts for the current filters', async () => {
    const res = await request(app).get(`${API}/products/brands?shop=${shop.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { name: 'ABB', count: 2 },
      { name: 'Legrand', count: 1 },
    ]);
  });

  it('detail works by id and by slug; a draft is 404', async () => {
    const byId = await request(app).get(`${API}/products/${made.cheap}`);
    expect(byId.status).toBe(200);
    expect(byId.body.data).toMatchObject({ id: made.cheap, specs: { Voltage: '220V' }, category: { id: category.id } });
    expect(byId.body.data).not.toHaveProperty('isFavorite');
    const bySlug = await request(app).get(`${API}/products/${byId.body.data.slug}`);
    expect(bySlug.body.data.id).toBe(made.cheap);
    expect((await request(app).get(`${API}/products/${made.draft}`)).status).toBe(404);
  });

  it('related: other products of the shop, and same-category products of other shops', async () => {
    const other = await makeShop();
    const sim = await createProduct(other.token, productBody(category.id, { title: `${word} other shop` }));
    const res = await request(app).get(`${API}/products/${made.cheap}/related`);
    expect(res.status).toBe(200);
    expect(res.body.data.fromShop.map((p: { id: string }) => p.id).sort()).toEqual([made.mid, made.dear].sort());
    expect(res.body.data.similar.map((p: { id: string }) => p.id)).toContain(sim.id);
    expect(res.body.data.similar.every((p: { shop: { slug: string } }) => p.shop.slug !== shop.slug)).toBe(true);
  });

  it('/shops/:slug is public without contact fields; /shops/:slug/products lists its products', async () => {
    const res = await request(app).get(`${API}/shops/${shop.slug}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ slug: shop.slug, productCount: 3 });
    const products = await request(app).get(`${API}/shops/${shop.slug}/products?sort=price_asc`);
    expect(ids(products)).toEqual([made.cheap, made.mid, made.dear]);
  });
});

describe('Gate 4: non-public shops and owners never leak into public lists', () => {
  const word = uniqueWord('vis');
  let good: ShopFixture;
  let goodProduct: string;
  let customer: { token: string };
  const hidden: { label: string; productId: string; slug: string }[] = [];

  beforeAll(async () => {
    customer = await makeCustomer();
    good = await makeShop();
    goodProduct = (await createProduct(good.token, productBody(category.id, { title: `${word} visible` }))).id;

    const breakers: [string, (s: ShopFixture) => Promise<unknown>][] = [
      ['pending', (s) => pool.query("UPDATE shops SET status = 'pending' WHERE id = $1", [s.shopId])],
      ['rejected', (s) => pool.query("UPDATE shops SET status = 'rejected' WHERE id = $1", [s.shopId])],
      ['suspended', (s) => pool.query("UPDATE shops SET status = 'suspended' WHERE id = $1", [s.shopId])],
      ['deactivated owner', (s) => pool.query('UPDATE users SET is_active = false WHERE id = $1', [s.userId])],
    ];
    for (const [label, breakIt] of breakers) {
      const s = await makeShop();
      const p = await createProduct(s.token, productBody(category.id, { title: `${word} ${label.replace(' ', '')}` }));
      // Saved while it was public, so /favorites is a real test.
      expect((await request(app).put(`${API}/favorites/${p.id}`).set(bearer(customer.token))).status).toBe(200);
      // Most viewed, so if visibility were missing they would be first in "related" and "popular".
      await pool.query('UPDATE products SET view_count = 1000000 WHERE id = $1', [p.id]);
      await breakIt(s);
      hidden.push({ label, productId: p.id, slug: s.slug });
    }
    await request(app).put(`${API}/favorites/${goodProduct}`).set(bearer(customer.token));
  });

  it('they are missing from /products, /search, /shops/:slug/products, related and /favorites', async () => {
    const lists = {
      products: ids(await request(app).get(`${API}/products?q=${word}&limit=50`)),
      popular: ids(await request(app).get(`${API}/products?sort=popular&limit=50`)),
      search: ids({ body: { data: (await request(app).get(`${API}/search?q=${word}`)).body.data.products } } as request.Response),
      related: (await request(app).get(`${API}/products/${goodProduct}/related`)).body.data.similar.map((p: { id: string }) => p.id),
      favorites: ids(await request(app).get(`${API}/favorites`).set(bearer(customer.token))),
    };
    expect(lists.products).toContain(goodProduct);
    expect(lists.search).toContain(goodProduct);
    expect(lists.favorites).toEqual([goodProduct]);

    for (const h of hidden) {
      for (const [name, list] of Object.entries(lists)) {
        expect(list, `${h.label} product leaked into ${name}`).not.toContain(h.productId);
      }
      expect((await request(app).get(`${API}/shops/${h.slug}/products`)).status, h.label).toBe(404);
      expect((await request(app).get(`${API}/shops/${h.slug}`)).status, h.label).toBe(404);
      expect((await request(app).get(`${API}/products/${h.productId}`)).status, h.label).toBe(404);
      expect((await request(app).get(`${API}/products/${h.productId}/related`)).status, h.label).toBe(404);
    }
  });
});

describe('Gate 6: public responses never contain contact data', () => {
  it('serializes every public response and finds no phone, telegram, address or password', async () => {
    const shop = await makeShop({ telegram: 'leak_check_tg' });
    const product = await createProduct(shop.token, productBody(category.id, { title: `${uniqueWord('leak')} socket` }));
    await uploadImages(shop.token, product.id, [PNG]);
    const electrician = await makeElectrician();
    const customer = await makeCustomer();
    await request(app).put(`${API}/favorites/${product.id}`).set(bearer(customer.token));

    const guest = (path: string) => request(app).get(`${API}${path}`);
    const asCustomer = (path: string) => request(app).get(`${API}${path}`).set(bearer(customer.token));
    const responses = await Promise.all([
      guest('/products'),
      guest(`/products/${product.id}`),
      guest(`/products/${product.slug}`),
      asCustomer(`/products/${product.id}`),
      guest(`/products/${product.id}/related`),
      guest('/products/brands'),
      guest(`/shops/${shop.slug}`),
      guest(`/shops/${shop.slug}/products`),
      guest('/electricians'),
      guest(`/electricians/${electrician.profileId}`),
      guest('/search?q=socket'),
      guest('/categories'),
      guest('/skills'),
      asCustomer('/favorites'),
    ]);
    for (const res of responses) {
      expect(res.status, (res as unknown as { req: { path: string } }).req.path).toBe(200);
      const text = JSON.stringify(res.body);
      expect(text, (res as unknown as { req: { path: string } }).req.path).not.toMatch(/"w*(phone|telegram|address|password)w*":/i); // field names; category names like "Telephone" are fine
      expect(text, (res as unknown as { req: { path: string } }).req.path).not.toContain(shop.phone);
      expect(text, (res as unknown as { req: { path: string } }).req.path).not.toContain(electrician.phone);
      expect(text, (res as unknown as { req: { path: string } }).req.path).not.toContain('leak_check_tg');
    }
  });
});

describe('Gate 7: spelling-tolerant search', () => {
  it('"kabel" finds "Copper cable 2.5mm" in /products and /search', async () => {
    const shop = await makeShop();
    const product = await createProduct(shop.token, productBody(category.id, { title: 'Copper cable 2.5mm', brand: null }));
    expect(ids(await request(app).get(`${API}/products?q=kabel&limit=50`))).toContain(product.id);
    const dropdown = await request(app).get(`${API}/search?q=kabel`);
    expect(dropdown.body.data.products.map((p: { id: string }) => p.id)).toContain(product.id);
    // prefix while typing
    expect(ids(await request(app).get(`${API}/products?q=copp&shop=${shop.slug}`))).toEqual([product.id]);
  });

  it('/search returns products, shops and electricians', async () => {
    const res = await request(app).get(`${API}/search?q=shop`);
    expect(res.status).toBe(200);
    expect(Object.keys(res.body.data).sort()).toEqual(['electricians', 'products', 'shops']);
    expect(res.body.data.products.length).toBeLessThanOrEqual(5);
    expect(res.body.data.shops.length).toBeLessThanOrEqual(3);
    expect((await request(app).get(`${API}/search?q=`)).status).toBe(422);
  });
});

describe('Gate 8: view counting', () => {
  it('ignores repeat views within seconds, and none for the owner', async () => {
    const shop = await makeShop();
    const product = await createProduct(shop.token, productBody(category.id));
    const a = await makeCustomer();
    const b = await makeCustomer();
    const view = (token?: string) => {
      const r = request(app).get(`${API}/products/${product.id}`);
      return token ? r.set(bearer(token)) : r;
    };
    const count = async () =>
      (await pool.query<{ view_count: number; updated_at: Date }>('SELECT view_count, updated_at FROM products WHERE id = $1', [product.id])).rows[0]!;

    const before = await count();
    await view(a.token);
    await view(a.token);
    expect((await count()).view_count).toBe(1);
    await view(shop.token);
    expect((await count()).view_count).toBe(1);
    await Promise.all([view(b.token), view(b.token), view(b.token)]); // parallel: still one
    expect((await count()).view_count).toBe(2);
    await view(); // guest by IP hash
    await view();
    const after = await count();
    expect(after.view_count).toBe(3);
    expect(after.updated_at.getTime()).toBe(before.updated_at.getTime()); // a view is not an edit

    const { rows } = await pool.query("SELECT count(*)::int AS n FROM analytics_events WHERE type = 'product_view' AND target_id = $1", [product.id]);
    expect(rows[0].n).toBe(3);
  });
});

describe('favorites', () => {
  it('PUT and DELETE are idempotent; a non-public product is 404; super admin is 403', async () => {
    const shop = await makeShop();
    const product = await createProduct(shop.token, productBody(category.id));
    const draft = await createProduct(shop.token, productBody(category.id, { status: 'draft' }));
    const c = await makeCustomer();
    const put = () => request(app).put(`${API}/favorites/${product.id}`).set(bearer(c.token));

    expect((await put()).body.data).toEqual({ productId: product.id, isFavorite: true });
    expect((await put()).status).toBe(200);
    expect(ids(await request(app).get(`${API}/favorites`).set(bearer(c.token)))).toEqual([product.id]);
    expect((await request(app).get(`${API}/products/${product.id}`).set(bearer(c.token))).body.data.isFavorite).toBe(true);

    expect((await request(app).put(`${API}/favorites/${draft.id}`).set(bearer(c.token))).status).toBe(404);
    const del = () => request(app).delete(`${API}/favorites/${product.id}`).set(bearer(c.token));
    expect((await del()).body.data).toEqual({ productId: product.id, isFavorite: false });
    expect((await del()).status).toBe(200);
    expect(ids(await request(app).get(`${API}/favorites`).set(bearer(c.token)))).toEqual([]);

    const admin = await adminToken();
    expect((await request(app).get(`${API}/favorites`).set(bearer(admin))).status).toBe(403);
    expect((await request(app).get(`${API}/favorites`)).status).toBe(401);
  });
});

describe('Gate 9: the main list query uses indexes (1,000 products)', () => {
  let shop: ShopFixture;

  beforeAll(async () => {
    shop = await makeShop({ name: 'Explain Bulk Shop' });
    await pool.query(
      `INSERT INTO products (shop_id, category_id, title, slug, price, condition, stock_status, brand, status, created_at)
       SELECT $1,
              (SELECT array_agg(id ORDER BY id) FROM categories WHERE parent_id IS NOT NULL)[1 + g % 10],
              'Bulk ' || (ARRAY['breaker', 'cable', 'socket', 'switch', 'lamp', 'contactor', 'relay', 'fuse', 'meter', 'inverter', 'battery', 'conduit', 'panel', 'dimmer', 'sensor', 'timer', 'plug', 'adapter', 'transformer', 'stabilizer', 'charger', 'bulb', 'tube', 'fan', 'motor'])[1 + g % 25] || ' ' || g,
              'bulk-explain-' || g,
              10 + (g * 37) % 5000,
              'new', 'in_stock',
              (ARRAY['ABB', 'Schneider', 'Legrand', 'Siemens'])[1 + g % 4],
              'published',
              now() - g * interval '1 minute'
       FROM generate_series(1, 1000) AS g`,
      [shop.shopId],
    );
    await pool.query('ANALYZE products; ANALYZE shops; ANALYZE users; ANALYZE product_images');
  });

  afterAll(async () => {
    await pool.query('DELETE FROM products WHERE shop_id = $1', [shop.shopId]);
  });

  async function explain(filter: Parameters<typeof catalogSql>[0], noSeqScan = false): Promise<string> {
    const q = catalogSql(filter, 1, 20);
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      if (noSeqScan) await client.query('SET LOCAL enable_seqscan = off; SET LOCAL enable_indexscan = off');
      const { rows } = await client.query<{ 'QUERY PLAN': string }>(`EXPLAIN ANALYZE ${q.sql}`, q.values);
      return rows.map((r) => r['QUERY PLAN']).join('\n');
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  }

  const INDEX = /Index Scan|Index Only Scan|Bitmap Index Scan/;

  it('EXPLAIN ANALYZE default list (newest)', async () => {
    const plan = await explain({});
    console.log(`\n===== EXPLAIN ANALYZE: default list (newest) =====\n${plan}\n`);
    expect(plan).toMatch(INDEX);
  });

  it('EXPLAIN ANALYZE category filter', async () => {
    const { rows } = await pool.query<{ slug: string }>(
      'SELECT slug FROM categories WHERE parent_id IS NOT NULL ORDER BY id LIMIT 1',
    );
    const plan = await explain({ category: rows[0]!.slug });
    console.log(`\n===== EXPLAIN ANALYZE: category filter (${rows[0]!.slug}) =====\n${plan}\n`);
    expect(plan).toMatch(INDEX);
  });

  it('EXPLAIN ANALYZE search q=contactor: each search condition has its own GIN index', async () => {
    // At 1,000 rows the whole table is ~35 pages, so for a search the planner may rightly pick a
    // seq scan (or the status index). We print that plan as-is, then prove each of the three OR'd
    // search conditions is served by its GIN index when a full scan is not the cheapest path.
    const natural = await explain({ q: 'contactor' });
    console.log(`\n===== EXPLAIN ANALYZE: search q=contactor (planner's choice at 1,000 rows) =====\n${natural}\n`);

    const conditions: [string, RegExp][] = [
      ["p.search_vector @@ to_tsquery('simple', 'contactor:*')", /Bitmap Index Scan on idx_products_search/],
      ["p.title % 'contactor'", /Bitmap Index Scan on idx_products_title_trgm/],
      ["p.phonetic @@ plainto_tsquery('simple', phonetic_words('contactor'))", /Bitmap Index Scan on idx_products_phonetic/],
    ];
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL enable_seqscan = off; SET LOCAL enable_indexscan = off');
      for (const [where, expected] of conditions) {
        const { rows } = await client.query<{ 'QUERY PLAN': string }>(
          `EXPLAIN ANALYZE SELECT p.id FROM products p WHERE ${where}`,
        );
        const plan = rows.map((r) => r['QUERY PLAN']).join('\n');
        console.log(`----- ${where} -----\n${plan}\n`);
        expect(plan).toMatch(expected);
      }
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  });
});
