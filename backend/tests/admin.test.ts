import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { requireApproved } from '../src/middleware/requireApproved.js';
import { API, adminToken, app, bearer, customerBody, electricianBody, register, shopBody } from './helpers.js';

let admin: string;
let adminId: string;

beforeAll(async () => {
  admin = await adminToken();
  adminId = (await request(app).get(`${API}/auth/me`).set(bearer(admin))).body.data.id;
});

afterAll(async () => {
  // Files share one DB: remove catalog rows made here so seed-count checks elsewhere stay exact.
  await pool.query("DELETE FROM categories WHERE slug LIKE 'test-%' AND parent_id IS NOT NULL");
  await pool.query("DELETE FROM categories WHERE slug LIKE 'test-%'");
  await pool.query("DELETE FROM skills WHERE slug LIKE 'test-skill-%'");
  await pool.end();
});

const post = (path: string, body?: object) => request(app).post(`${API}/admin${path}`).set(bearer(admin)).send(body);

describe('gate 4: only super_admin reaches /admin', () => {
  const routes: [string, string][] = [
    ['get', '/admin/dashboard'],
    ['get', '/admin/shops'],
    ['get', '/admin/electricians'],
    ['get', '/admin/products'],
    ['get', '/admin/users'],
    ['get', '/admin/audit-logs'],
    ['get', '/admin/categories'],
    ['post', '/admin/categories'],
    ['post', '/admin/skills'],
    ['post', '/admin/shops/00000000-0000-0000-0000-000000000000/approve'],
  ];

  it.each(routes)('customer %s %s -> 403 FORBIDDEN, no token -> 401', async (method, path) => {
    const { accessToken } = await register('customer', customerBody());
    const agent = request(app) as unknown as Record<string, (p: string) => request.Test>;
    const asCustomer = await agent[method]!(`${API}${path}`).set(bearer(accessToken));
    expect(asCustomer.status).toBe(403);
    expect(asCustomer.body.error.code).toBe('FORBIDDEN');
    const anonymous = await agent[method]!(`${API}${path}`);
    expect(anonymous.status).toBe(401);
    expect(anonymous.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('shop and electrician accounts are also forbidden', async () => {
    for (const kind of ['shop', 'electrician'] as const) {
      const body = kind === 'shop' ? shopBody() : electricianBody();
      const { accessToken } = await register(kind, body);
      const res = await request(app).get(`${API}/admin/dashboard`).set(bearer(accessToken));
      expect(res.status).toBe(403);
    }
  });
});

describe('gate 5: shop approval workflow', () => {
  it('approve sets status, reviewed_by and writes one audit row; re-approve -> 409', async () => {
    const { user } = await register('shop', shopBody());
    const shopId = user.shop!.id;

    const res = await post(`/shops/${shopId}/approve`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ id: shopId, status: 'approved' });

    const { rows } = await pool.query('SELECT status, reviewed_by, reviewed_at FROM shops WHERE id = $1', [shopId]);
    expect(rows[0]).toMatchObject({ status: 'approved', reviewed_by: adminId });
    expect(rows[0].reviewed_at).not.toBeNull();

    const logs = await pool.query("SELECT action, actor_id FROM audit_logs WHERE entity = 'shop' AND entity_id = $1", [shopId]);
    expect(logs.rows).toEqual([{ action: 'shop.approve', actor_id: adminId }]);

    const again = await post(`/shops/${shopId}/approve`);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('CONFLICT');
  });

  it('reject without a reason -> 422, with a reason -> rejected and visible in /auth/me', async () => {
    const body = shopBody();
    const { user, accessToken } = await register('shop', body);
    const shopId = user.shop!.id;

    const noReason = await post(`/shops/${shopId}/reject`, {});
    expect(noReason.status).toBe(422);
    expect((await pool.query('SELECT status FROM shops WHERE id = $1', [shopId])).rows[0].status).toBe('pending');

    const res = await post(`/shops/${shopId}/reject`, { reason: 'Please upload a clear logo' });
    expect(res.status).toBe(200);
    const me = await request(app).get(`${API}/auth/me`).set(bearer(accessToken));
    expect(me.body.data.shop).toMatchObject({ status: 'rejected', rejectionReason: 'Please upload a clear logo' });
  });

  it('suspend needs a reason and only works on approved; reinstate only on suspended', async () => {
    const { user } = await register('shop', shopBody());
    const id = user.shop!.id;
    expect((await post(`/shops/${id}/suspend`, { reason: 'Fake listings' })).status).toBe(409); // still pending
    expect((await post(`/shops/${id}/reinstate`)).status).toBe(409);
    expect((await post(`/shops/${id}/approve`)).status).toBe(200);
    expect((await post(`/shops/${id}/suspend`, {})).status).toBe(422);
    expect((await post(`/shops/${id}/suspend`, { reason: 'Fake listings' })).body.data.status).toBe('suspended');
    expect((await post(`/shops/${id}/reinstate`)).body.data.status).toBe('approved');
    const actions = await pool.query("SELECT action FROM audit_logs WHERE entity_id = $1 ORDER BY id", [id]);
    expect(actions.rows.map((r) => r.action)).toEqual(['shop.approve', 'shop.suspend', 'shop.reinstate']);
  });

  it('unknown id -> 404, unknown action -> 404', async () => {
    expect((await post('/shops/00000000-0000-0000-0000-000000000000/approve')).status).toBe(404);
    expect((await post('/shops/not-a-uuid/approve')).status).toBe(404);
    const { user } = await register('shop', shopBody());
    expect((await post(`/shops/${user.shop!.id}/delete`)).status).toBe(404);
  });

  it('lists and shows shops with owner contact, product counts and stats', async () => {
    const body = shopBody({ shopName: 'Listing Test Shop' });
    const { user } = await register('shop', body);
    const list = await request(app).get(`${API}/admin/shops?status=pending&q=Listing%20Test&limit=5`).set(bearer(admin));
    expect(list.status).toBe(200);
    expect(list.body.meta).toMatchObject({ page: 1, limit: 5 });
    expect(list.body.data.some((s: { id: string }) => s.id === user.shop!.id)).toBe(true);

    const detail = await request(app).get(`${API}/admin/shops/${user.shop!.id}`).set(bearer(admin));
    expect(detail.status).toBe(200);
    expect(detail.body.data).toMatchObject({
      name: 'Listing Test Shop',
      owner: { phone: `+251${(body.phone as string).slice(1)}` },
      productCounts: { draft: 0, published: 0, archived: 0, hidden: 0 },
      stats: { totals: { products: 0, views: 0, contactClicks: 0 } },
    });

    const products = await request(app).get(`${API}/admin/shops/${user.shop!.id}/products`).set(bearer(admin));
    expect(products.status).toBe(200);
    expect(products.body.data).toEqual([]);
  });
});

describe('electrician approval workflow and requireApproved', () => {
  it('runs the same transitions and gates access', async () => {
    const { user } = await register('electrician', electricianBody());
    const id = user.electrician!.id;
    const gate = requireApproved('electrician');
    const check = async () => {
      try {
        await gate({ user: { id: user.id, role: 'electrician' } } as never, {} as never, () => undefined);
        return 'ok';
      } catch (e) {
        return (e as { code: string }).code;
      }
    };

    expect(await check()).toBe('ACCOUNT_PENDING');
    expect((await post(`/electricians/${id}/reject`, { reason: 'Add your experience' })).status).toBe(200);
    expect(await check()).toBe('ACCOUNT_PENDING');

    await pool.query("UPDATE electrician_profiles SET status = 'pending' WHERE id = $1", [id]); // resubmitted (Phase 3)
    expect((await post(`/electricians/${id}/approve`)).status).toBe(200);
    expect(await check()).toBe('ok');
    expect((await post(`/electricians/${id}/suspend`, { reason: 'Complaints' })).status).toBe(200);
    expect(await check()).toBe('ACCOUNT_SUSPENDED');

    const detail = await request(app).get(`${API}/admin/electricians/${id}`).set(bearer(admin));
    expect(detail.body.data).toMatchObject({ status: 'suspended', rejectionReason: 'Complaints', skills: [] });
  });
});

describe('users', () => {
  it('filters by role and cannot deactivate self', async () => {
    const list = await request(app).get(`${API}/admin/users?role=super_admin`).set(bearer(admin));
    expect(list.status).toBe(200);
    expect(list.body.data.every((u: { role: string }) => u.role === 'super_admin')).toBe(true);
    expect(list.body.data[0]).not.toHaveProperty('password_hash');

    const self = await request(app)
      .patch(`${API}/admin/users/${adminId}/active`)
      .set(bearer(admin))
      .send({ isActive: false });
    expect(self.status).toBe(409);
  });

  it('deactivating revokes refresh tokens; reactivating allows login again', async () => {
    const body = customerBody();
    const { user } = await register('customer', body);
    await request(app).patch(`${API}/admin/users/${user.id}/active`).set(bearer(admin)).send({ isActive: false });
    const live = await pool.query('SELECT 1 FROM refresh_tokens WHERE user_id = $1 AND revoked_at IS NULL', [user.id]);
    expect(live.rowCount).toBe(0);

    await request(app).patch(`${API}/admin/users/${user.id}/active`).set(bearer(admin)).send({ isActive: true });
    const res = await request(app).post(`${API}/auth/login`).send({ phone: body.phone, password: body.password });
    expect(res.status).toBe(200);
  });
});

describe('categories and skills CRUD', () => {
  it('creates, updates, deletes an unused category; keeps the tree at two levels', async () => {
    const parent = await post('/categories', { name: 'Test Parent Cat', icon: 'plug-zap', sortOrder: 99 });
    expect(parent.status).toBe(201);
    expect(parent.body.data).toMatchObject({ slug: 'test-parent-cat', parentId: null, isActive: true });

    const child = await post('/categories', { name: 'Test Child Cat', parentId: parent.body.data.id });
    expect(child.status).toBe(201);

    const grandChild = await post('/categories', { name: 'Too Deep', parentId: child.body.data.id });
    expect(grandChild.status).toBe(422);

    const unknownField = await post('/categories', { name: 'X Cat', slug: 'hack' });
    expect(unknownField.status).toBe(422);

    const renamed = await request(app)
      .patch(`${API}/admin/categories/${child.body.data.id}`)
      .set(bearer(admin))
      .send({ name: 'Test Child Renamed' });
    expect(renamed.body.data.slug).toBe('test-child-renamed');

    // parent has a child -> deactivated, not deleted
    const delParent = await request(app).delete(`${API}/admin/categories/${parent.body.data.id}`).set(bearer(admin));
    expect(delParent.body.data).toMatchObject({ deleted: false, deactivated: true });
    const tree = await request(app).get(`${API}/categories`);
    expect(tree.body.data.some((c: { slug: string }) => c.slug === 'test-parent-cat')).toBe(false);

    const delChild = await request(app).delete(`${API}/admin/categories/${child.body.data.id}`).set(bearer(admin));
    expect(delChild.body.data).toMatchObject({ deleted: true, deactivated: false });
    expect((await request(app).delete(`${API}/admin/categories/${child.body.data.id}`).set(bearer(admin))).status).toBe(404);
  });

  it('deletes an unused skill, deactivates a used one', async () => {
    const unused = await post('/skills', { name: 'Test Skill Unused' });
    expect(unused.status).toBe(201);
    const del = await request(app).delete(`${API}/admin/skills/${unused.body.data.id}`).set(bearer(admin));
    expect(del.body.data).toMatchObject({ deleted: true });

    const used = await post('/skills', { name: 'Test Skill Used' });
    const { user } = await register('electrician', electricianBody());
    await pool.query('INSERT INTO electrician_skills (electrician_id, skill_id) VALUES ($1, $2)', [
      user.electrician!.id,
      used.body.data.id,
    ]);
    const keep = await request(app).delete(`${API}/admin/skills/${used.body.data.id}`).set(bearer(admin));
    expect(keep.body.data).toMatchObject({ deleted: false, deactivated: true });
    const pub = await request(app).get(`${API}/skills`);
    expect(pub.body.data.some((s: { slug: string }) => s.slug === 'test-skill-used')).toBe(false);
  });
});

describe('dashboard and audit log', () => {
  it('dashboard returns counts, pending queues and a 30-day signup series', async () => {
    const res = await request(app).get(`${API}/admin/dashboard`).set(bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body.data.counts.users).toBeGreaterThan(0);
    expect(res.body.data.pending).toMatchObject({ shops: expect.any(Number), electricians: expect.any(Number) });
    expect(res.body.data.signups).toHaveLength(30);
    expect(res.body.data.topShops).toEqual(expect.any(Array));
  });

  it('audit log is paginated, newest first, with the actor', async () => {
    const res = await request(app).get(`${API}/admin/audit-logs?limit=3`).set(bearer(admin));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
    expect(res.body.meta.total).toBeGreaterThan(3);
    expect(res.body.data[0].id).toBeGreaterThan(res.body.data[1].id);
    expect(res.body.data[0].actor).toMatchObject({ id: adminId });
  });
});
