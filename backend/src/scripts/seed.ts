import { config } from '../config/env.js';
import { pool } from '../db/pool.js';
import { seedAdmin, seedCategories, seedSkills } from '../db/seeds.js';

const target = process.argv[2] ?? 'all';
const valid = ['admin', 'categories', 'skills', 'all'];

async function main() {
  if (!valid.includes(target)) throw new Error(`Unknown seed "${target}". Use one of: ${valid.join(', ')}`);

  if (target === 'admin' || target === 'all') {
    const { SEED_ADMIN_NAME: name, SEED_ADMIN_PHONE: phone, SEED_ADMIN_PASSWORD: password } = config;
    if (!name || !phone || !password) {
      throw new Error('Set SEED_ADMIN_NAME, SEED_ADMIN_PHONE and SEED_ADMIN_PASSWORD in .env');
    }
    const made = await seedAdmin(pool, { name, phone, password, bcryptRounds: config.BCRYPT_ROUNDS });
    console.log(made ? 'Super admin created.' : 'Super admin already exists, skipped.');
  }
  if (target === 'categories' || target === 'all') {
    console.log(`Categories created: ${await seedCategories(pool)}`);
  }
  if (target === 'skills' || target === 'all') {
    console.log(`Skills created: ${await seedSkills(pool)}`);
  }
}

try {
  await main();
} catch (err) {
  console.error((err as Error).message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
