import request from 'supertest';
import { beforeAll, describe, expect, it } from 'vitest';
import { pool } from '../src/db/pool.js';
import { API, app, bearer } from './helpers.js';
import { JPEG, makeCustomer, makeElectrician, PNG, TEXT, uniqueWord, WEBP } from './fixtures.js';

let skills: { id: number; slug: string }[];

beforeAll(async () => {
  skills = (await pool.query<{ id: number; slug: string }>('SELECT id, slug FROM skills WHERE is_active ORDER BY id LIMIT 3')).rows;
});

const patchMe = (token: string, body: Record<string, unknown>) =>
  request(app).patch(`${API}/electrician/me`).set(bearer(token)).send(body);

describe('electrician self-service', () => {
  it('pending -> ACCOUNT_PENDING, suspended -> ACCOUNT_SUSPENDED, approved -> saves', async () => {
    const e = await makeElectrician({ approve: false });
    expect((await patchMe(e.token, { headline: 'Industrial wiring' })).body.error.code).toBe('ACCOUNT_PENDING');

    await pool.query("UPDATE electrician_profiles SET status = 'suspended' WHERE id = $1", [e.profileId]);
    expect((await patchMe(e.token, { headline: 'Industrial wiring' })).body.error.code).toBe('ACCOUNT_SUSPENDED');

    await pool.query("UPDATE electrician_profiles SET status = 'approved' WHERE id = $1", [e.profileId]);
    const res = await patchMe(e.token, {
      headline: 'Industrial wiring',
      bio: 'Ten years of panels and motors.',
      yearsExperience: 10,
      serviceArea: 'Adama and Bishoftu',
      isAvailable: true,
      skillIds: skills.map((s) => s.id),
    });
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    expect(res.body.data).toMatchObject({ headline: 'Industrial wiring', yearsExperience: 10, status: 'approved' });
    expect(res.body.data.skills.map((s: { id: number }) => s.id).sort()).toEqual(skills.map((s) => s.id).sort());

    // replacing skills, unknown skill -> 422
    expect((await patchMe(e.token, { skillIds: [skills[0]!.id] })).body.data.skills).toHaveLength(1);
    expect((await patchMe(e.token, { skillIds: [999999] })).status).toBe(422);
    expect((await patchMe(e.token, { phone: '0911111111' })).status).toBe(422); // strict body
  });

  it('a rejected profile saves and goes back to pending with an audit row', async () => {
    const e = await makeElectrician({ approve: false });
    await pool.query("UPDATE electrician_profiles SET status = 'rejected', rejection_reason = 'No bio' WHERE id = $1", [e.profileId]);
    const res = await patchMe(e.token, { bio: 'Now with a bio.' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'pending', rejectionReason: null, bio: 'Now with a bio.' });
    const { rows } = await pool.query("SELECT 1 FROM audit_logs WHERE action = 'electrician.resubmit' AND entity_id = $1", [e.profileId]);
    expect(rows).toHaveLength(1);
  });

  it('avatar and portfolio: max 10 images, delete by public id, real image types only', async () => {
    const e = await makeElectrician();
    const avatar = await request(app).post(`${API}/electrician/me/avatar`).set(bearer(e.token)).attach('image', JPEG, 'a.jpg');
    expect(avatar.status, JSON.stringify(avatar.body)).toBe(200);
    expect(avatar.body.data.avatarUrl).toMatch(/^https:\/\//);

    const upload = (files: Buffer[]) => {
      let r = request(app).post(`${API}/electrician/me/portfolio`).set(bearer(e.token));
      files.forEach((f, i) => (r = r.attach('images[]', f, `p${i}.png`)));
      return r;
    };
    expect((await upload([TEXT])).status).toBe(422);
    const first = await upload([PNG, JPEG, WEBP, PNG, PNG, PNG, PNG, PNG]);
    expect(first.status, JSON.stringify(first.body)).toBe(201);
    expect(first.body.data.portfolio).toHaveLength(8);
    expect((await upload([PNG, PNG, PNG])).status).toBe(422); // 8 + 3 > 10

    const publicId = first.body.data.portfolio[0].publicId as string;
    expect(publicId).toContain('/'); // folder/name: the wildcard route must keep the slashes
    const del = await request(app).delete(`${API}/electrician/me/portfolio/${publicId}`).set(bearer(e.token));
    expect(del.status, JSON.stringify(del.body)).toBe(200);
    expect(del.body.data.portfolio).toHaveLength(7);
    expect((await request(app).delete(`${API}/electrician/me/portfolio/${publicId}`).set(bearer(e.token))).status).toBe(404);
  });

  it('a customer cannot use /electrician routes', async () => {
    const c = await makeCustomer();
    expect((await request(app).get(`${API}/electrician/me`).set(bearer(c.token))).status).toBe(403);
  });
});

describe('public electricians', () => {
  const city = `City${uniqueWord()}`;
  const made: Record<string, string> = {};

  beforeAll(async () => {
    const mk = async (label: string, years: number, available: boolean, skillIdx: number[], approve = true) => {
      const e = await makeElectrician({ approve });
      await pool.query('UPDATE users SET city = $2 WHERE id = $1', [e.userId, city]);
      if (approve) {
        await patchMe(e.token, {
          headline: `${label} electrician`,
          yearsExperience: years,
          isAvailable: available,
          skillIds: skillIdx.map((i) => skills[i]!.id),
        });
      }
      made[label] = e.profileId;
      return e;
    };
    await mk('senior', 15, true, [0]);
    await mk('junior', 2, true, [1]);
    await mk('busy', 20, false, [0, 2]);
    await mk('pending', 30, true, [0], false);
    const inactive = await mk('inactive', 25, true, [0]);
    await pool.query('UPDATE users SET is_active = false WHERE id = $1', [inactive.userId]);
  });

  const list = (qs: string) => request(app).get(`${API}/electricians?city=${city.toLowerCase()}&${qs}`);
  const ids = (res: request.Response) => (res.body.data as { id: string }[]).map((e) => e.id);

  it('lists approved, active electricians: available first, then by experience', async () => {
    const res = await list('');
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([made.senior, made.junior, made.busy]);
    expect(res.body.data[0]).toMatchObject({ headline: 'senior electrician', yearsExperience: 15, isAvailable: true });
  });

  it('filters: skill (repeatable, any), available, minExperience, q', async () => {
    expect(ids(await list(`skill=${skills[0]!.slug}`))).toEqual([made.senior, made.busy]);
    expect(ids(await list(`skill=${skills[1]!.slug}&skill=${skills[2]!.slug}`))).toEqual([made.junior, made.busy]);
    expect(ids(await list('available=true'))).toEqual([made.senior, made.junior]);
    expect(ids(await list('minExperience=10'))).toEqual([made.senior, made.busy]);
    expect(ids(await list('q=junior'))).toEqual([made.junior]);
  });

  it('detail is public without contact fields; pending or inactive -> 404; a view is counted once', async () => {
    const viewer = await makeCustomer();
    const res = await request(app).get(`${API}/electricians/${made.senior}`).set(bearer(viewer.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ id: made.senior, portfolio: [], skills: [{ id: skills[0]!.id }] });
    expect(JSON.stringify(res.body)).not.toMatch(/phone|telegram|address/i);
    await request(app).get(`${API}/electricians/${made.senior}`).set(bearer(viewer.token));
    const { rows } = await pool.query(
      "SELECT count(*)::int AS n FROM analytics_events WHERE type = 'electrician_view' AND target_id = $1",
      [made.senior],
    );
    expect(rows[0].n).toBe(1);

    expect((await request(app).get(`${API}/electricians/${made.pending}`)).status).toBe(404);
    expect((await request(app).get(`${API}/electricians/${made.inactive}`)).status).toBe(404);
  });
});
