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

export const env = {
  apiUrl: parsed.data.VITE_API_URL.replace(/\/$/, ''),
  appName: parsed.data.VITE_APP_NAME,
  currency: parsed.data.VITE_DEFAULT_CURRENCY,
};
