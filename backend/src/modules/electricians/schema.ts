import { z } from 'zod';
import { boolQuery, opt, text } from '../../utils/schemas.js';
import { catalogPage } from '../products/schema.js';

const optString = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

/** `skill` may be sent once or repeated (?skill=a&skill=b): any of them matches. */
const skillList = z
  .union([z.string(), z.array(z.string())])
  .optional()
  .transform((v) =>
    (Array.isArray(v) ? v : v ? [v] : [])
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 20),
  );

export const electricianListQuery = z.object({
  q: optString(100),
  skill: skillList,
  city: optString(80),
  available: boolQuery.optional(),
  minExperience: z.coerce.number().int().min(0).max(60).optional(),
  /** Shuffle key: random order (available first), stable across pages for the same seed. */
  seed: z.coerce.number().int().min(0).max(2147483647).optional(),
  ...catalogPage,
});
export type ElectricianListQuery = z.output<typeof electricianListQuery>;

export const updateElectricianSchema = z
  .strictObject({
    headline: opt(text(3, 160, 'Headline')),
    bio: opt(text(1, 3000, 'Bio')),
    yearsExperience: opt(z.number().int().min(0).max(60)),
    serviceArea: opt(text(2, 200, 'Service area')),
    isAvailable: z.boolean(),
    skillIds: z
      .array(z.number().int().positive())
      .max(20, 'At most 20 skills')
      .refine((ids) => new Set(ids).size === ids.length, 'Duplicate skill'),
  })
  .partial();
export type UpdateElectricianInput = z.output<typeof updateElectricianSchema>;
