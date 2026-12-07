import { defineConfig } from 'vitest/config';
import { TEST_ENV } from './tests/testEnv.js';

export default defineConfig({
  test: {
    env: TEST_ENV,
    globalSetup: ['./tests/globalSetup.ts'],
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 180_000,
  },
});
