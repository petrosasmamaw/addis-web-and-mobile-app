import pg from 'pg';
import { config } from '../config/env.js';

// int8 (COUNT(*), bigserial) -> number. Safe for our sizes. numeric (prices) stays a string on purpose.
pg.types.setTypeParser(20, (v) => Number(v));

const isLocalDb = /@localhost:|@127\.0\.0\.1:/.test(config.DATABASE_URL);
const poolSsl = isLocalDb
  ? undefined
  : config.DATABASE_URL.includes('sslmode=disable')
    ? undefined
    : { rejectUnauthorized: true };

export const pool = new pg.Pool({
  connectionString: config.DATABASE_URL,
  max: config.NODE_ENV === 'development' ? 5 : 10,
  idleTimeoutMillis: 30_000,
  connectionTimeoutMillis: config.NODE_ENV === 'development' ? 20_000 : 10_000,
  keepAlive: true,
  ssl: poolSsl,
});

pool.on('error', (err) => {
  console.error('Unexpected idle database client error', err);
});

/** Anything that can run a query: the pool or a transaction client. Repositories accept this. */
export type Queryable = Pick<pg.Pool | pg.PoolClient, 'query'>;

export async function checkDb(): Promise<boolean> {
  try {
    await pool.query('select 1');
    return true;
  } catch {
    return false;
  }
}
