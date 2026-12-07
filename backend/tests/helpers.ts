import request from 'supertest';
import { expect } from 'vitest';
import { createApp } from '../src/app.js';
import { config } from '../src/config/env.js';
import { pool } from '../src/db/pool.js';
import { seedAdmin } from '../src/db/seeds.js';

export const app = createApp();
export const API = '/api/v1';

let counter = 0;
/** A fresh, valid local-format phone (09XXXXXXXX) per call, unique across test files. */
export function uniquePhone(): string {
  counter += 1;
  const n = (Date.now() % 1_000_000) * 100 + (counter % 100);
  return `09${String(n).padStart(8, '0').slice(-8)}`;
}

export const PASSWORD = 'Secret123';

export function customerBody(overrides: Record<string, unknown> = {}) {
  return { fullName: 'Abebe Kebede', phone: uniquePhone(), password: PASSWORD, ...overrides };
}

export function shopBody(overrides: Record<string, unknown> = {}) {
  return { ...customerBody(), shopName: 'Volt Electric Supply', city: 'Addis Ababa', ...overrides };
}

export function electricianBody(overrides: Record<string, unknown> = {}) {
  return { ...customerBody({ fullName: 'Tesfaye Alemu' }), city: 'Adama', ...overrides };
}

export async function register(kind: 'customer' | 'shop' | 'electrician', payload: Record<string, unknown>) {
  const res = await request(app).post(`${API}/auth/register/${kind}`).send(payload);
  expect(res.status, JSON.stringify(res.body)).toBe(201);
  return res.body.data as { user: { id: string; shop?: { id: string }; electrician?: { id: string } }; accessToken: string };
}

/** Logs in the seeded super admin (seeding it if this file runs first). */
export async function adminToken(): Promise<string> {
  await seedAdmin(pool, {
    name: config.SEED_ADMIN_NAME!,
    phone: config.SEED_ADMIN_PHONE!,
    password: config.SEED_ADMIN_PASSWORD!,
    bcryptRounds: config.BCRYPT_ROUNDS,
  });
  const res = await request(app)
    .post(`${API}/auth/login`)
    .send({ phone: config.SEED_ADMIN_PHONE, password: config.SEED_ADMIN_PASSWORD });
  expect(res.status, JSON.stringify(res.body)).toBe(200);
  return res.body.data.accessToken as string;
}

export const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

/** The refresh cookie value from a Set-Cookie header. */
export function refreshCookie(res: request.Response): string | undefined {
  const raw = res.headers['set-cookie'] as unknown as string[] | undefined;
  const line = raw?.find((c) => c.startsWith(`${config.REFRESH_COOKIE_NAME}=`));
  return line?.split(';')[0];
}
