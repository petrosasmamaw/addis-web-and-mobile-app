import { z } from 'zod';
import { text } from '../../utils/schemas.js';

export const createSkillSchema = z.strictObject({
  name: text(2, 80, 'Name'),
  isActive: z.boolean().optional(),
});

export const updateSkillSchema = createSkillSchema.partial();

export type CreateSkillInput = z.output<typeof createSkillSchema>;
export type UpdateSkillInput = z.output<typeof updateSkillSchema>;
