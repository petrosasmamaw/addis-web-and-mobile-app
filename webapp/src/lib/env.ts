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

/** Dead Render hostname from an old deploy; the live API is on addis-web-and-mobile-app.onrender.com. */
export const LEGACY_API_HOST = 'electro-market-api.onrender.com';
export const LIVE_API_HOST = 'addis-web-and-mobile-app.onrender.com';

/** Normalizes API base URL (no trailing slash, legacy host rewritten). Use for every HTTP call. */
export function resolveApiBaseUrl(url: string): string {
  return url.replaceAll(LEGACY_API_HOST, LIVE_API_HOST).replace(/\/$/, '');
}

export const env = {
  apiUrl: resolveApiBaseUrl(parsed.data.VITE_API_URL),
  appName: parsed.data.VITE_APP_NAME,
  currency: parsed.data.VITE_DEFAULT_CURRENCY,
};