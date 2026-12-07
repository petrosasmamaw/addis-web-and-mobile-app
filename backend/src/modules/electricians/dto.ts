import type { ElectricianCardRow, ElectricianDetailRow, ElectricianRow, SkillRef } from './repository.js';

/** Public list item. Explicit fields: no phone, telegram or address. */
export function toElectricianCard(e: ElectricianCardRow) {
  return {
    id: e.id,
    fullName: e.full_name,
    avatarUrl: e.avatar_url,
    city: e.city,
    headline: e.headline,
    yearsExperience: e.years_experience,
    serviceArea: e.service_area,
    isAvailable: e.is_available,
    skills: e.skills,
  };
}

export function toElectricianDetail(e: ElectricianDetailRow) {
  return {
    ...toElectricianCard(e),
    bio: e.bio,
    portfolio: e.portfolio_images.map((p) => ({ url: p.url, publicId: p.public_id })),
    createdAt: e.created_at,
  };
}

/** GET /electrician/me: the owner's own profile with its review status. */
export function toOwnElectrician(
  e: ElectricianRow,
  user: { full_name: string; city: string | null; avatar_url: string | null },
  skills: SkillRef[],
) {
  return {
    id: e.id,
    fullName: user.full_name,
    city: user.city,
    avatarUrl: user.avatar_url,
    headline: e.headline,
    bio: e.bio,
    yearsExperience: e.years_experience,
    serviceArea: e.service_area,
    isAvailable: e.is_available,
    skills,
    portfolio: e.portfolio_images.map((p) => ({ url: p.url, publicId: p.public_id })),
    status: e.status,
    rejectionReason: e.rejection_reason,
    reviewedAt: e.reviewed_at,
    createdAt: e.created_at,
    updatedAt: e.updated_at,
  };
}
