import type { PublicShopRow, ShopRow, ShopSearchRow } from './repository.js';

/** Public shop page header. No owner, no contact fields. */
export function toShopSummary(s: PublicShopRow) {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    description: s.description,
    city: s.city,
    logoUrl: s.logo_url,
    coverUrl: s.cover_url,
    productCount: s.product_count,
    createdAt: s.created_at,
  };
}

export function toShopSearchItem(s: ShopSearchRow) {
  return { name: s.name, slug: s.slug, city: s.city, logoUrl: s.logo_url };
}

/** The owner's view of their shop (GET /shop/me). */
export function toOwnShop(s: ShopRow, productCounts: Record<string, number>) {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    description: s.description,
    city: s.city,
    logoUrl: s.logo_url,
    coverUrl: s.cover_url,
    status: s.status,
    rejectionReason: s.rejection_reason,
    reviewedAt: s.reviewed_at,
    productCounts,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
  };
}
