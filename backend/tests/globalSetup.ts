/**
 * Starts a throwaway Postgres for the test run, migrates it and seeds categories + skills.
 * Connection details must match `test.env` in vitest.config.ts.
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync } from 'node:fs';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { runMigrations } from '../src/db/migrator.js';
import { seedCategories, seedSkills } from '../src/db/seeds.js';
import { TEST_DB_NAME, TEST_DB_PORT } from './testEnv.js';

const PREFIX = 'em-test-pg-';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** A run that was killed (Ctrl+C, crash) can leave its Postgres on the test port. Stop it and remove its dir. */
async function cleanLeftovers() {
  const tmp = os.tmpdir();
  for (const name of await readdir(tmp)) {
    if (!name.startsWith(PREFIX)) continue;
    const dir = path.join(tmp, name);
    const pidFile = path.join(dir, 'postmaster.pid');
    if (existsSync(pidFile)) {
      const pid = Number((await readFile(pidFile, 'utf8')).split('\n')[0]);
      try {
        if (pid) process.kill(pid);
      } catch {
        // already gone
      }
      await sleep(1500);
    }
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
}

/** Resolves true when nothing is listening on the port. */
function portFree(port: number) {
  return new Promise<boolean>((resolve) => {
    const srv = net.createServer().once('error', () => resolve(false));
    srv.listen(port, '127.0.0.1', () => srv.close(() => resolve(true)));
  });
}

export default async function setup() {
  await cleanLeftovers();
  if (!(await portFree(TEST_DB_PORT))) {
    throw new Error(
      `Test DB port ${TEST_DB_PORT} is in use (often an orphaned postgres.exe from a killed test run). ` +
        `Find it with: netstat -ano | findstr :${TEST_DB_PORT} and stop that postgres.exe (not the dev DB on 5433).`,
    );
  }
  const dir = await mkdtemp(path.join(os.tmpdir(), PREFIX));
  const server = new EmbeddedPostgres({
    databaseDir: dir,
    user: 'postgres',
    password: 'postgres',
    port: TEST_DB_PORT,
    persistent: false,
    onLog: () => {},
  });
  await server.initialise();
  await server.start();
  await server.createDatabase(TEST_DB_NAME);

  const pool = new pg.Pool({
    connectionString: `postgresql://postgres:postgres@localhost:${TEST_DB_PORT}/${TEST_DB_NAME}`,
  });
  await runMigrations(pool);
  await seedCategories(pool);
  await seedSkills(pool);
  await pool.end();

  return async () => {
    // Never let a slow shutdown hang the run; cleanLeftovers() catches anything left behind.
    await Promise.race([server.stop(), sleep(15_000)]);
    await rm(dir, { recursive: true, force: true }).catch(() => undefined);
  };
}
