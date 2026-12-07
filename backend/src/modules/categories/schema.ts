import { z } from 'zod';
import { opt, text } from '../../utils/schemas.js';

const icon = text(1, 60, 'Icon').regex(/^[a-z0-9-]+$/, 'Icon must be a lucide icon name, e.g. "plug-zap"');

export const createCategorySchema = z.strictObject({
  name: text(2, 100, 'Name'),
  parentId: z.number().int().positive().nullish(),
  icon: opt(icon),
  sortOrder: z.number().int().min(0).max(10_000).optional(),
  isActive: z.boolean().optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export type CreateCategoryInput = z.output<typeof createCategorySchema>;
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>;
