import { z } from 'zod';
import {
  emailSchema,
  opt,
  passwordSchema,
  phoneSchema,
  telegramSchema,
  text,
} from '../../utils/schemas.js';

// Every body schema is strict: unknown keys (e.g. "role") -> 422. The role always comes from the route.

export const customerFields = {
  fullName: text(2, 120, 'Full name'),
  phone: phoneSchema,
  password: passwordSchema,
  telegramUsername: opt(telegramSchema),
  address: opt(text(2, 255, 'Address')),
  email: opt(emailSchema),
};

export const registerCustomerSchema = z.strictObject(customerFields);

export const registerShopSchema = z.strictObject({
  ...customerFields,
  shopName: text(2, 150, 'Shop name'),
  city: text(2, 80, 'City'),
  description: opt(text(1, 2000, 'Description')),
});

export const registerElectricianSchema = z.strictObject({
  ...customerFields,
  city: opt(text(2, 80, 'City')),
});

export const loginSchema = z.strictObject({
  phone: phoneSchema,
  password: z.string('Password is required').min(1, 'Password is required').max(200),
});

/** Mobile sends the token in the body; web sends nothing (cookie). */
export const refreshSchema = z.object({
  refreshToken: z.string().min(1).max(512).optional(),
});

export const updateMeSchema = z.strictObject({
  fullName: text(2, 120, 'Full name').optional(),
  telegramUsername: opt(telegramSchema),
  address: opt(text(2, 255, 'Address')),
  city: opt(text(2, 80, 'City')),
  email: opt(emailSchema),
});

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string('Current password is required').min(1, 'Current password is required').max(200),
  newPassword: passwordSchema,
});

export type RegisterCustomerInput = z.output<typeof registerCustomerSchema>;
export type RegisterShopInput = z.output<typeof registerShopSchema>;
export type RegisterElectricianInput = z.output<typeof registerElectricianSchema>;
export type LoginInput = z.output<typeof loginSchema>;
export type UpdateMeInput = z.output<typeof updateMeSchema>;
export type ChangePasswordInput = z.output<typeof changePasswordSchema>;
