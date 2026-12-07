// End-to-end: the whole Phase 5 marketplace loop, driven through the HTTP API only.
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { PNG, uniqueWord } from './fixtures.js';
import { adminToken, API, app, bearer, customerBody, electricianBody, register, shopBody } from './helpers.js';

const api = request(app);

describe('E2E: shop -> admin -> customer loop (API only)', () => {
  it('runs the full marketplace loop', async () => {
    const admin = await adminToken();

    // 1. A shop and an electrician sign up; both start pending and are not public.
    const shop = await register('shop', shopBody({ telegramUsername: 'volt_shop' }));
    const elec = await register('electrician', electricianBody());
    const pendingCreate = await api.post(`${API}/shop/products`).set(bearer(shop.accessToken)).send({});
    expect(pendingCreate.body.error.code).toBe('ACCOUNT_PENDING');

    // 2. Admin approves both.
    expect((await api.post(`${API}/admin/shops/${shop.user.shop!.id}/approve`).set(bearer(admin))).status).toBe(200);
    expect(
      (await api.post(`${API}/admin/electricians/${elec.user.electrician!.id}/approve`).set(bearer(admin))).status,
    ).toBe(200);

    // 3. Shop lists a product with a photo (pick a leaf category from the public tree).
    const tree = (await api.get(`${API}/categories`)).body.data as { id: number; children?: { id: number }[] }[];
    const categoryId = tree.find((c) => c.children?.length)!.children![0]!.id;
    const word = uniqueWord('e2e');
    const created = await api
      .post(`${API}/shop/products`)
      .set(bearer(shop.accessToken))
      .send({ title: `Breaker ${word}`, categoryId, price: 999, condition: 'new', stockStatus: 'in_stock' });
    expect(created.status, JSON.stringify(created.body)).toBe(201);
    const productId = created.body.data.id as string;
    const img = await api.post(`${API}/shop/products/${productId}/images`).set(bearer(shop.accessToken)).attach('images', PNG, 'a.png');
    expect(img.status, JSON.stringify(img.body)).toBe(201);

    // 4. A guest finds it by search and in the list, and can see contacts too.
    const search = await api.get(`${API}/products`).query({ q: word });
    expect(search.body.data.map((p: { id: string }) => p.id)).toContain(productId);
    expect((await api.post(`${API}/products/${productId}/contact`)).status).toBe(200);
    const electricians = await api.get(`${API}/electricians`).query({ limit: 50 });
    expect(electricians.status).toBe(200);

    // 5. A customer signs up, reveals the shop's contact and saves the product.
    const customer = await register('customer', customerBody());
    const contact = await api.post(`${API}/products/${productId}/contact`).set(bearer(customer.accessToken));
    expect(contact.status).toBe(200);
    expect(contact.body.data.telegramUsername).toBe('volt_shop');
    expect((await api.put(`${API}/favorites/${productId}`).set(bearer(customer.accessToken))).status).toBeLessThan(300);
    const favs = await api.get(`${API}/favorites`).set(bearer(customer.accessToken));
    expect(favs.body.data.map((p: { id: string }) => p.id)).toContain(productId);

    // 6. The shop sees the contact click in its stats.
    const stats = await api.get(`${API}/shop/stats`).set(bearer(shop.accessToken));
    expect(stats.status).toBe(200);
    expect(JSON.stringify(stats.body.data)).toMatch(/[1-9]/);

    // 7. Admin hides the product: it leaves public lists; unhide brings it back.
    const hide = await api.post(`${API}/admin/products/${productId}/hide`).set(bearer(admin)).send({ reason: 'E2E check' });
    expect(hide.status, JSON.stringify(hide.body)).toBe(200);
    expect((await api.get(`${API}/products/${productId}`)).status).toBe(404);
    expect((await api.post(`${API}/admin/products/${productId}/unhide`).set(bearer(admin))).status).toBe(200);
    expect((await api.get(`${API}/products/${productId}`)).status).toBe(200);

    // 8. Hardening: every response carries a request ID; CSP is locked down.
    const health = await api.get('/health');
    expect(health.headers['x-request-id']).toBeTruthy();
    expect(health.headers['content-security-policy']).toContain("default-src 'none'");
  });
});
