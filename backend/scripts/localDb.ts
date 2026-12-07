/**
 * Local PostgreSQL for development, no Docker or install needed.
 * Runs a real Postgres from node_modules (embedded-postgres) on port 5433.
 * Leave it running in its own terminal.
 *
 * Data lives OUTSIDE the repo (default %LOCALAPPDATA%/electro-market/pgdata, or ~/.electro-market/pgdata),
 * because synced folders such as OneDrive break Postgres fsync. Override with LOCAL_PG_DIR.
 *
 *   npm run db:local
 *   DATABASE_URL=postgresql://postgres:postgres@localhost:5433/electro_market
 */
import EmbeddedPostgres from 'embedded-postgres';
import { existsSync, mkdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dir =
  process.env.LOCAL_PG_DIR ??
  (process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, 'electro-market', 'pgdata')
    : path.join(os.homedir(), '.electro-market', 'pgdata'));
mkdirSync(path.dirname(dir), { recursive: true });
console.log(`Data directory: ${dir}`);
const port = Number(process.env.LOCAL_PG_PORT ?? 5433);
const dbName = 'electro_market';

const pg = new EmbeddedPostgres({
  databaseDir: dir,
  user: 'postgres',
  password: 'postgres',
  port,
  persistent: true,
  onLog: () => {},
});

if (!existsSync(path.join(dir, 'PG_VERSION'))) {
  console.log('First run: initialising database cluster...');
  await pg.initialise();
}
await pg.start();

const client = pg.getPgClient();
await client.connect();
const exists = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
await client.end();
if (!exists.rowCount) await pg.createDatabase(dbName);

console.log(`Postgres ready: postgresql://postgres:postgres@localhost:${port}/${dbName}`);
console.log('Press Ctrl+C to stop.');

const stop = async () => {
  await pg.stop();
  process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
