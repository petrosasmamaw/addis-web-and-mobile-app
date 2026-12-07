import type { ElectricianRow } from '../electricians/repository.js';
import type { ShopRow } from '../shops/repository.js';
import type { UserRow } from './repository.js';

/** The account as its owner (or an admin) sees it. Never includes password_hash. */
export function toUserDto(u: UserRow) {
  return {
    id: u.id,
    role: u.role,
    fullName: u.full_name,
    phone: u.phone,
    email: u.email,
    telegramUsername: u.telegram_username,
    address: u.address,
    city: u.city,
    avatarUrl: u.avatar_url,
    isActive: u.is_active,
    lastLoginAt: u.last_login_at,
    createdAt: u.created_at,
  };
}

export function toOwnShopSummary(s: ShopRow) {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    city: s.city,
    logoUrl: s.logo_url,
    status: s.status,
    rejectionReason: s.rejection_reason,
  };
}

export function toOwnElectricianSummary(e: ElectricianRow) {
  return {
    id: e.id,
    headline: e.headline,
    isAvailable: e.is_available,
    status: e.status,
    rejectionReason: e.rejection_reason,
  };
}

export type UserDto = ReturnType<typeof toUserDto>;
export type MeDto = UserDto & {
  shop?: ReturnType<typeof toOwnShopSummary>;
  electrician?: ReturnType<typeof toOwnElectricianSummary>;
};
