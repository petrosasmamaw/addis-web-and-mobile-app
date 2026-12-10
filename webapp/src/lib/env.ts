import { z } from 'zod';

const schema = z.object({
  VITE_API_URL: z.string().url(),
  VITE_APP_NAME: z.string().min(1).default('Electro Market'),
  VITE_DEFAULT_CURRENCY: z.string().length(3).default('ETB'),
});

const parsed = schema.safeParse(import.meta.env);
if (!parsed.success) {
  const lines = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`Invalid webapp environment (check webapp/.env): ${lines}`);
}

// The API was first planned at electro-market-api.onrender.com but is deployed as
// addis-web-and-mobile-app.onrender.com; rewrite the old host if a stale env var still points there.
const LEGACY_API_HOST = 'electro-market-api.onrender.com';
const LIVE_API_HOST = 'addis-web-and-mobile-app.onrender.com';

export const env = {
  apiUrl: parsed.data.VITE_API_URL.replace(LEGACY_API_HOST, LIVE_API_HOST).replace(/\/$/, ''),
  appName: parsed.data.VITE_APP_NAME,
  currency: parsed.data.VITE_DEFAULT_CURRENCY,
};
