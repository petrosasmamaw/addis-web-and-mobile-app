import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import {
  API,
  PASSWORD,
  adminToken,
  app,
  bearer,
  customerBody,
  electricianBody,
  refreshCookie,
  register,
  shopBody,
} from './helpers.js';

afterAll(async () => {
  await pool.end();
});

const login = (phone: string, password = PASSWORD, mobile = false) => {
  const req = request(app).post(`${API}/auth/login`);
  if (mobile) void req.set('X-Client', 'mobile');
  return req.send({ phone, password });
};

describe('gate 1: register and log in every role', () => {
  it('customer, shop and electrician can register, log in and read /auth/me', async () => {
    const customer = customerBody({ telegramUsername: '@abebe_k', email: 'Abebe@Example.com' });
    const shop = shopBody();
    const electrician = electricianBody();

    const reg = await register('customer', customer);
    expect(reg.user).toMatchObject({ role: 'customer', telegramUsername: 'abebe_k', email: 'abebe@example.com' });
    expect(reg.user).not.toHaveProperty('passwordHash');
    expect(reg.user).not.toHaveProperty('password_hash');
    await register('shop', shop);
    await register('electrician', electrician);

    for (const [body, role] of [
      [customer, 'customer'],
      [shop, 'shop'],
      [electrician, 'electrician'],
    ] as const) {
      const res = await login(body.phone as string);
      expect(res.status).toBe(200);
      expect(refreshCookie(res)).toBeDefined();
      expect(res.body.data).not.toHaveProperty('refreshToken'); // web: cookie only

      const me = await request(app).get(`${API}/auth/me`).set(bearer(res.body.data.accessToken));
      expect(me.status).toBe(200);
      expect(me.body.data.role).toBe(role);
      if (role === 'shop') {
        expect(me.body.data.shop).toMatchObject({ status: 'pending', name: 'Volt Electric Supply', city: 'Addis Ababa' });
        expect(me.body.data.shop.slug).toMatch(/^volt-electric-supply/);
      }
      if (role === 'electrician') expect(me.body.data.electrician).toMatchObject({ status: 'pending' });
      if (role === 'customer') expect(me.body.data).not.toHaveProperty('shop');
    }
  });

  it('updates last_login_at on login', async () => {
    const body = customerBody();
    const { user } = await register('customer', body);
    await pool.query('UPDATE users SET last_login_at = NULL WHERE id = $1', [user.id]);
    await login(body.phone as string);
    const { rows } = await pool.query('SELECT last_login_at FROM users WHERE id = $1', [user.id]);
    expect(rows[0].last_login_at).not.toBeNull();
  });

  it('mobile clients get the refresh token in the body and no cookie', async () => {
    const body = customerBody();
    await register('customer', body);
    const res = await login(body.phone as string, PASSWORD, true);
    expect(res.status).toBe(200);
    expect(typeof res.body.data.refreshToken).toBe('string');
    expect(refreshCookie(res)).toBeUndefined();
  });

  it('wrong password and unknown phone give the same 401', async () => {
    const body = customerBody();
    await register('customer', body);
    const wrong = await login(body.phone as string, 'Wrong12345');
    const unknown = await login('0999999990', 'Wrong12345');
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it('the refresh cookie is httpOnly, SameSite=Lax and scoped to /api/v1/auth', async () => {
    const body = customerBody();
    await register('customer', body);
    const res = await login(body.phone as string);
    const line = (res.headers['set-cookie'] as unknown as string[])[0]!;
    expect(line).toMatch(/HttpOnly/i);
    expect(line).toMatch(/SameSite=Lax/i);
    expect(line).toMatch(/Path=\/api\/v1\/auth/);
  });
});

describe('gate 2: refresh token rotation and reuse detection', () => {
  it('rotates on refresh; reusing the old token returns 401 and revokes the new one too', async () => {
    const body = customerBody();
    await register('customer', body);
    const first = refreshCookie(await login(body.phone as string))!;

    const r1 = await request(app).post(`${API}/auth/refresh`).set('Cookie', first);
    expect(r1.status).toBe(200);
    expect(r1.body.data.accessToken).toBeTypeOf('string');
    const second = refreshCookie(r1)!;
    expect(second).not.toBe(first);

    const reuse = await request(app).post(`${API}/auth/refresh`).set('Cookie', first);
    expect(reuse.status).toBe(401);
    expect(reuse.body.error.code).toBe('UNAUTHENTICATED');

    const afterReuse = await request(app).post(`${API}/auth/refresh`).set('Cookie', second);
    expect(afterReuse.status).toBe(401);
  });

  it('mobile refresh uses the body token', async () => {
    const body = customerBody();
    await register('customer', body);
    const { refreshToken } = (await login(body.phone as string, PASSWORD, true)).body.data;
    const res = await request(app).post(`${API}/auth/refresh`).set('X-Client', 'mobile').send({ refreshToken });
    expect(res.status).toBe(200);
    expect(res.body.data.refreshToken).not.toBe(refreshToken);
  });

  it('refresh without a token returns 401', async () => {
    const res = await request(app).post(`${API}/auth/refresh`);
    expect(res.status).toBe(401);
  });

  it('logout revokes the current refresh token', async () => {
    const body = customerBody();
    await register('customer', body);
    const res = await login(body.phone as string);
    const cookie = refreshCookie(res)!;
    const out = await request(app)
      .post(`${API}/auth/logout`)
      .set(bearer(res.body.data.accessToken))
      .set('Cookie', cookie);
    expect(out.status).toBe(200);
    const again = await request(app).post(`${API}/auth/refresh`).set('Cookie', cookie);
    expect(again.status).toBe(401);
  });
});

describe('gate 3: role can never come from the body', () => {
  it.each(['customer', 'shop', 'electrician'] as const)('register/%s with role=super_admin -> 422, nothing created', async (kind) => {
    const builders = { customer: customerBody, shop: shopBody, electrician: electricianBody };
    const payload = builders[kind]({ role: 'super_admin' });
    const res = await request(app).post(`${API}/auth/register/${kind}`).send(payload);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const { rowCount } = await pool.query('SELECT 1 FROM users WHERE phone = $1', [
      `+251${(payload.phone as string).slice(1)}`,
    ]);
    expect(rowCount).toBe(0);
  });
});

describe('gate 6: deactivated users', () => {
  it('cannot log in, refresh, or use an existing access token', async () => {
    const body = customerBody();
    const { user } = await register('customer', body);
    const session = await login(body.phone as string);
    const admin = await adminToken();

    const off = await request(app)
      .patch(`${API}/admin/users/${user.id}/active`)
      .set(bearer(admin))
      .send({ isActive: false });
    expect(off.status).toBe(200);
    expect(off.body.data.isActive).toBe(false);

    const res = await login(body.phone as string);
    expect(res.status).toBe(403);
    const me = await request(app).get(`${API}/auth/me`).set(bearer(session.body.data.accessToken));
    expect(me.status).toBe(401);
    const refresh = await request(app).post(`${API}/auth/refresh`).set('Cookie', refreshCookie(session)!);
    expect(refresh.status).toBe(401);
  });
});

describe('gate 7: one account per phone, whatever the format', () => {
  it('0911223344 and +251911223344 are the same account', async () => {
    const local = `09${String(Date.now()).slice(-8)}`;
    await register('customer', customerBody({ phone: local }));
    const res = await request(app)
      .post(`${API}/auth/register/shop`)
      .send(shopBody({ phone: `+251${local.slice(1)}` }));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
    const { rowCount } = await pool.query('SELECT 1 FROM shops s JOIN users u ON u.id = s.owner_id WHERE u.phone = $1', [
      `+251${local.slice(1)}`,
    ]);
    expect(rowCount).toBe(0); // the failed shop registration left nothing behind
  });

  it('login accepts any phone format', async () => {
    const body = customerBody();
    await register('customer', body);
    const res = await login(`+251${(body.phone as string).slice(1)}`);
    expect(res.status).toBe(200);
  });
});

describe('validation', () => {
  it.each([
    ['short password', { password: 'abc1' }, 'password'],
    ['password without number', { password: 'abcdefgh' }, 'password'],
    ['bad phone', { phone: '0811223344' }, 'phone'],
    ['bad email', { email: 'not-an-email' }, 'email'],
    ['bad telegram', { telegramUsername: 'ab' }, 'telegramUsername'],
  ])('%s -> 422 with field details', async (_label, override, field) => {
    const res = await request(app).post(`${API}/auth/register/customer`).send(customerBody(override));
    expect(res.status).toBe(422);
    expect(res.body.error.details.map((d: { field: string }) => d.field)).toContain(field);
  });

  it('shop registration requires shopName and city', async () => {
    const res = await request(app).post(`${API}/auth/register/shop`).send(customerBody());
    expect(res.status).toBe(422);
    const fields = res.body.error.details.map((d: { field: string }) => d.field);
    expect(fields).toEqual(expect.arrayContaining(['shopName', 'city']));
  });
});

describe('profile and password', () => {
  it('PATCH /auth/me updates allowed fields and rejects others', async () => {
    const body = customerBody();
    const { accessToken } = await register('customer', body);
    const res = await request(app)
      .patch(`${API}/auth/me`)
      .set(bearer(accessToken))
      .send({ fullName: 'Abebe K.', city: 'Bahir Dar', address: '' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ fullName: 'Abebe K.', city: 'Bahir Dar', address: null });

    const bad = await request(app).patch(`${API}/auth/me`).set(bearer(accessToken)).send({ phone: '0911000000' });
    expect(bad.status).toBe(422);
  });

  it('PATCH /auth/password checks the current password and the new one works', async () => {
    const body = customerBody();
    const { accessToken } = await register('customer', body);
    const wrong = await request(app)
      .patch(`${API}/auth/password`)
      .set(bearer(accessToken))
      .send({ currentPassword: 'Nope12345', newPassword: 'NewSecret99' });
    expect(wrong.status).toBe(422);

    const res = await request(app)
      .patch(`${API}/auth/password`)
      .set(bearer(accessToken))
      .send({ currentPassword: PASSWORD, newPassword: 'NewSecret99' });
    expect(res.status).toBe(200);
    expect((await login(body.phone as string)).status).toBe(401);
    expect((await login(body.phone as string, 'NewSecret99')).status).toBe(200);
  });

  it('no token or a garbage token -> 401', async () => {
    expect((await request(app).get(`${API}/auth/me`)).status).toBe(401);
    expect((await request(app).get(`${API}/auth/me`).set(bearer('garbage'))).status).toBe(401);
  });
});

describe('public lists', () => {
  it('GET /categories returns the active two-level tree', async () => {
    const res = await request(app).get(`${API}/categories`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(10);
    expect(res.body.data[0]).toMatchObject({ id: expect.any(Number), slug: expect.any(String), children: expect.any(Array) });
    expect(res.body.data.some((c: { children: unknown[] }) => c.children.length > 0)).toBe(true);
  });

  it('GET /skills returns active skills', async () => {
    const res = await request(app).get(`${API}/skills`);
    expect(res.status).toBe(200);
    expect(res.body.data.length).toBeGreaterThanOrEqual(12);
    expect(Object.keys(res.body.data[0]).sort()).toEqual(['id', 'imageUrl', 'name', 'slug']);
    expect(res.body.data[0]).toMatchObject({ id: expect.any(Number), name: expect.any(String), slug: expect.any(String) });
  });
});
