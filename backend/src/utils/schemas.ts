import { z } from 'zod';
import { normalizeEthiopianPhone } from './phone.js';

/** Any accepted Ethiopian mobile form -> +251[79]XXXXXXXX. */
export const phoneSchema = z
  .string('Phone number is required')
  .trim()
  .transform((value, ctx) => {
    const phone = normalizeEthiopianPhone(value);
    if (!phone) {
      ctx.addIssue({ code: 'custom', message: 'Phone number is invalid' });
      return z.NEVER;
    }
    return phone;
  });

export const passwordSchema = z
  .string('Password is required')
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters')
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const blankToNull = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);

/** Optional field: missing -> undefined (leave unchanged), "" or null -> null (clear). */
export const opt = <T extends z.ZodType>(schema: T) => z.preprocess(blankToNull, schema.nullish());

export const text = (min: number, max: number, label: string) =>
  z
    .string(`${label} is required`)
    .trim()
    .min(min, `${label} must be at least ${min} characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email('Email is invalid').max(255));

export const telegramSchema = z
  .string()
  .trim()
  .transform((v) => v.replace(/^@/, ''))
  .pipe(z.string().regex(/^[A-Za-z0-9_]{5,32}$/, 'Telegram username is invalid'));

export const boolQuery = z.enum(['true', 'false']).transform((v) => v === 'true');

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const reasonBody = z.strictObject({
  reason: text(3, 500, 'Reason'),
});
