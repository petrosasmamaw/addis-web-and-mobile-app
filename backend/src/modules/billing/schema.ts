import { z } from 'zod';
import { opt, pageQuery } from '../../utils/schemas.js';

export const submitSchema = z.strictObject({
  method: z.enum(['cbe', 'telebirr']),
  reference: opt(z.string().trim().max(80)),
});
export type SubmitInput = z.output<typeof submitSchema>;

const fee = z.coerce.number().int().min(0).max(1_000_000);
export const settingsSchema = z.strictObject({
  enabled: z.boolean(),
  cbeAccountName: opt(z.string().trim().max(120)),
  cbeAccountNumber: opt(z.string().trim().regex(/^[0-9 -]{6,40}$/, 'Use digits only')),
  telebirrName: opt(z.string().trim().max(120)),
  telebirrNumber: opt(z.string().trim().regex(/^[0-9+ ]{9,20}$/, 'Use a phone number')),
  shopFee: fee,
  electricianFee: fee,
  periodDays: z.coerce.number().int().min(1).max(366).default(30),
  reminderDays: z.coerce.number().int().min(0).max(60).default(5),
});
export type SettingsInput = z.output<typeof settingsSchema>;

export const paymentListQuery = pageQuery.extend({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
});
export type PaymentListQuery = z.output<typeof paymentListQuery>;
