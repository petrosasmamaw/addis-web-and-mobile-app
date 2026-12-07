import { z } from 'zod';
import { opt, text } from '../../utils/schemas.js';

export const updateShopSchema = z
  .strictObject({
    name: text(2, 150, 'Shop name'),
    description: opt(text(1, 2000, 'Description')),
    city: text(2, 80, 'City'),
  })
  .partial();
export type UpdateShopInput = z.output<typeof updateShopSchema>;

export const statsQuery = z.object({
  days: z.coerce.number().int().min(1).max(365).default(30),
});
