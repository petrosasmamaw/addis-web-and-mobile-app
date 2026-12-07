export const TEST_DB_PORT = 5434;
export const TEST_DB_NAME = 'electro_market_test';

/** Environment for test workers. Fake secrets, real local Postgres from globalSetup. */
export const TEST_ENV: Record<string, string> = {
  NODE_ENV: 'test',
  PORT: '5099',
  API_PREFIX: '/api/v1',
  CLIENT_URLS: 'http://localhost:5174',
  DATABASE_URL: `postgresql://postgres:postgres@localhost:${TEST_DB_PORT}/${TEST_DB_NAME}`,
  JWT_ACCESS_SECRET: 'test_access_secret_0123456789abcdef0123456789abcdef',
  JWT_REFRESH_SECRET: 'test_refresh_secret_0123456789abcdef0123456789abcdef',
  BCRYPT_ROUNDS: '4',
  CLOUDINARY_CLOUD_NAME: 'test',
  CLOUDINARY_API_KEY: 'test',
  CLOUDINARY_API_SECRET: 'test',
  SEED_ADMIN_NAME: 'Test Admin',
  SEED_ADMIN_PHONE: '0900000000',
  SEED_ADMIN_PASSWORD: 'Admin12345',
};
