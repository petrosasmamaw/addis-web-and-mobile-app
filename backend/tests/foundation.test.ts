import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { runMigrations } from '../src/db/migrator.js';
import { pool } from '../src/db/pool.js';
import { readdirSync } from 'node:fs';
import { CATEGORY_TREE, SKILLS, seedAdmin, seedCategories, seedSkills } from '../src/db/seeds.js';
import { normalizeEthiopianPhone } from '../src/utils/phone.js';
import { slugify } from '../src/utils/slug.js';

const app = createApp();

afterAll(async () => {
  await pool.end();
});

describe('health', () => {
  it('reports the database as up', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', db: 'up' });
  });
});

describe('error envelope', () => {
  it('returns NOT_FOUND for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nope');
    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({ success: false, error: { code: 'NOT_FOUND' } });
  });

  it('returns VALIDATION_ERROR for malformed JSON', async () => {
    const res = await request(app)
      .post('/api/v1/anything')
      .set('Content-Type', 'application/json')
      .send('{bad json');
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('migrations', () => {
  it('is idempotent: a second run applies nothing', async () => {
    expect(await runMigrations(pool)).toEqual([]);
    const { rows } = await pool.query<{ name: string }>('SELECT name FROM schema_migrations ORDER BY name');
    const files = readdirSync(new URL('../db/migrations/', import.meta.url)).filter((f) => f.endsWith('.sql')).sort();
    expect(rows.map((r) => r.name)).toEqual(files);
  });

  it('created the 002 columns', async () => {
    const { rows } = await pool.query<{ table_name: string; column_name: string }>(
      `SELECT table_name, column_name FROM information_schema.columns
       WHERE (table_name, column_name) IN (('shops','city'), ('analytics_events','ip_hash'))`,
    );
    expect(rows).toHaveLength(2);
  });
});

describe('seeds', () => {
  it('seeded the category tree and skills, and re-seeding creates nothing', async () => {
    const cats = await pool.query('SELECT count(*)::int AS n, count(*) FILTER (WHERE parent_id IS NULL)::int AS top FROM categories');
    const total = CATEGORY_TREE.reduce((n, c) => n + 1 + c.children.length, 0);
    expect(cats.rows[0]).toEqual({ n: total, top: CATEGORY_TREE.length });
    const skills = await pool.query('SELECT count(*)::int AS n FROM skills');
    expect(skills.rows[0].n).toBe(SKILLS.length);

    expect(await seedCategories(pool)).toBe(0);
    expect(await seedSkills(pool)).toBe(0);
  });

  it('creates the super admin once, with a normalized phone', async () => {
    const admin = { name: 'Admin', phone: '0900000000', password: 'Admin12345', bcryptRounds: 4 };
    // true on an empty DB; false when another test file already seeded it (files share one DB)
    await seedAdmin(pool, admin);
    expect(await seedAdmin(pool, admin)).toBe(false);
    const { rows } = await pool.query("SELECT phone FROM users WHERE role = 'super_admin'");
    expect(rows).toEqual([{ phone: '+251900000000' }]);
  });
});

describe('utils', () => {
  it.each([
    ['0911223344', '+251911223344'],
    ['911223344', '+251911223344'],
    ['+251911223344', '+251911223344'],
    ['251911223344', '+251911223344'],
    ['0711 22 33 44', '+251711223344'],
    ['+251-711-223344', '+251711223344'],
  ])('normalizes %s', (input, expected) => {
    expect(normalizeEthiopianPhone(input)).toBe(expected);
  });

  it.each(['0811223344', '091122334', '+25291122334', 'abc', '+1911223344'])('rejects %s', (input) => {
    expect(normalizeEthiopianPhone(input)).toBeNull();
  });

  it('slugifies', () => {
    expect(slugify('Cables & Wires')).toBe('cables-and-wires');
    expect(slugify('RCD / ELCB')).toBe('rcd-elcb');
    expect(slugify('ኤሌክትሪክ')).toBe('item');
  });
});
