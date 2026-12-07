export const ROLES = ['super_admin', 'shop', 'electrician', 'customer'] as const;
export type Role = (typeof ROLES)[number];

export const APPROVAL_STATUSES = ['pending', 'approved', 'rejected', 'suspended'] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number];

/** The logged-in user attached to the request by requireAuth / optionalAuth. */
export interface AuthUser {
  id: string;
  role: Role;
}
