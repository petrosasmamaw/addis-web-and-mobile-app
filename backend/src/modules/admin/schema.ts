import { z } from 'zod';
import { APPROVAL_STATUSES, ROLES } from '../../types/auth.js';
import { boolQuery, pageQuery } from '../../utils/schemas.js';
import { opt, text } from '../../utils/schemas.js';
import { customerFields } from '../auth/schema.js';

const q = z.string().trim().max(100).optional();

export const approvalListQuery = pageQuery.extend({
  status: z.enum(APPROVAL_STATUSES).optional(),
  q,
});

export const usersListQuery = pageQuery.extend({
  role: z.enum(ROLES).optional(),
  active: boolQuery.optional(),
  q,
});

export const productsListQuery = pageQuery.extend({
  q,
  shop: z.string().trim().max(180).optional(),
  category: z.string().trim().max(120).optional(),
  status: z.enum(['draft', 'published', 'archived', 'hidden']).optional(),
});

export const shopProductsQuery = pageQuery.extend({
  status: z.enum(['draft', 'published', 'archived', 'hidden']).optional(),
});

export const auditListQuery = pageQuery.extend({
  entity: z.string().trim().max(40).optional(),
  action: z.string().trim().max(80).optional(),
});

export const setActiveSchema = z.strictObject({
  isActive: z.boolean('isActive must be true or false'),
});

export const APPROVAL_ACTIONS = ['approve', 'reject', 'suspend', 'reinstate'] as const;
export type ApprovalAction = (typeof APPROVAL_ACTIONS)[number];
export const approvalActionParam = z.enum(APPROVAL_ACTIONS);

export type ApprovalListQuery = z.output<typeof approvalListQuery>;
export type UsersListQuery = z.output<typeof usersListQuery>;
export type ProductsListQuery = z.output<typeof productsListQuery>;
export type AuditListQuery = z.output<typeof auditListQuery>;

// Super admin creates provider accounts directly (approved on creation).
export const createShopSchema = z.strictObject({
  ...customerFields,
  shopName: text(2, 150, 'Shop name'),
  city: text(2, 80, 'City'),
  description: opt(text(1, 2000, 'Description')),
});
export const createElectricianSchema = z.strictObject({
  ...customerFields,
  city: opt(text(2, 80, 'City')),
  headline: opt(text(2, 160, 'Headline')),
});
export type CreateShopInput = z.output<typeof createShopSchema>;
export type CreateElectricianInput = z.output<typeof createElectricianSchema>;
