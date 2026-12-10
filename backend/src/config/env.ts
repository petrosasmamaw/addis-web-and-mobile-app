import { z } from 'zod';

const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const duration = z.string().regex(/^\d+[smhd]$/, 'Use a number plus s, m, h or d, e.g. 15m');

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(5000),
  API_PREFIX: z.string().startsWith('/').default('/api/v1'),
  CLIENT_URLS: z
    .string()
    .min(1)
    .transform((s) =>
      s
        .split(',')
        .map((u) => u.trim().replace(/\/+$/, ''))
        .filter(Boolean),
    ),

  DATABASE_URL: z.string().url(),

  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_ACCESS_EXPIRES_IN: duration.default('15m'),
  JWT_REFRESH_EXPIRES_IN: duration.default('30d'),
  REFRESH_COOKIE_NAME: z.string().default('em_refresh'),
  COOKIE_SECURE: bool.default(false),
  // 'none' when the web app and API are on different sites (requires COOKIE_SECURE=true).
  COOKIE_SAMESITE: z.enum(['lax', 'strict', 'none']).default('lax'),

  BCRYPT_ROUNDS: z.coerce.number().int().min(4).max(15).default(12),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(900_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  AUTH_RATE_LIMIT_MAX: z.coerce.number().int().positive().default(20),

  CLOUDINARY_CLOUD_NAME: z.string().min(1),
  CLOUDINARY_API_KEY: z.string().min(1),
  CLOUDINARY_API_SECRET: z.string().min(1),
  CLOUDINARY_FOLDER: z.string().default('electro-market'),
  MAX_IMAGE_SIZE_MB: z.coerce.number().positive().default(5),
  MAX_IMAGES_PER_PRODUCT: z.coerce.number().int().positive().default(8),

  SEED_ADMIN_NAME: z.string().min(1).optional(),
  SEED_ADMIN_PHONE: z.string().min(1).optional(),
  SEED_ADMIN_PASSWORD: z.string().min(8).optional(),
}).refine((c) => c.COOKIE_SAMESITE !== 'none' || c.COOKIE_SECURE, {
  path: ['COOKIE_SAMESITE'],
  message: 'COOKIE_SAMESITE=none requires COOKIE_SECURE=true',
});

export type Config = z.infer<typeof schema>;

function load(): Config {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`);
    console.error(`Invalid environment configuration:\n${lines.join('\n')}`);
    process.exit(1);
  }
  return parsed.data;
}

export const config = load();
export const isProd = config.NODE_ENV === 'production';
