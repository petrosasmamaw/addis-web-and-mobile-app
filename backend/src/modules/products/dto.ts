import type { ImageRow, OwnProductListRow, ProductCardRow, ProductDetailRow, ProductRow } from './repository.js';

/**
 * Public shapes list every field explicitly. Contact fields (phone, telegram, address) are never
 * selected by the queries behind these, and never named here.
 */
export function toProductCard(r: ProductCardRow) {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    price: Number(r.price),
    currency: r.currency,
    isNegotiable: r.is_negotiable,
    condition: r.condition,
    stockStatus: r.stock_status,
    coverImage: r.cover_image,
    brand: r.brand,
    shop: { name: r.shop_name, slug: r.shop_slug, city: r.shop_city },
    createdAt: r.created_at,
  };
}
export type ProductCard = ReturnType<typeof toProductCard>;

const imageDto = (i: ImageRow) => ({ id: i.id, url: i.url, position: i.position, isPrimary: i.is_primary });

export function toProductDetail(r: ProductDetailRow, images: ImageRow[], isFavorite?: boolean) {
  const ordered = [...images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary) || a.position - b.position);
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    description: r.description,
    brand: r.brand,
    model: r.model,
    price: Number(r.price),
    currency: r.currency,
    isNegotiable: r.is_negotiable,
    condition: r.condition,
    stockStatus: r.stock_status,
    quantity: r.quantity,
    warrantyMonths: r.warranty_months,
    specs: r.specs,
    viewCount: r.view_count,
    images: ordered.map(imageDto),
    category: { id: r.category_id, name: r.category_name, slug: r.category_slug },
    shop: { name: r.shop_name, slug: r.shop_slug, logoUrl: r.shop_logo_url, city: r.shop_city },
    ...(isFavorite === undefined ? {} : { isFavorite }),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

/** The shop's own product: every field, any status, images in position order. */
export function toOwnProduct(r: ProductRow, images: ImageRow[]) {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    categoryId: r.category_id,
    description: r.description,
    brand: r.brand,
    model: r.model,
    price: Number(r.price),
    currency: r.currency,
    isNegotiable: r.is_negotiable,
    condition: r.condition,
    stockStatus: r.stock_status,
    quantity: r.quantity,
    warrantyMonths: r.warranty_months,
    specs: r.specs,
    status: r.status,
    hiddenReason: r.hidden_reason,
    viewCount: r.view_count,
    images: images.map(imageDto),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

export function toOwnProductListItem(r: OwnProductListRow) {
  return {
    ...toProductCard(r),
    status: r.status,
    hiddenReason: r.hidden_reason,
    viewCount: r.view_count,
    imageCount: r.image_count,
    updatedAt: r.updated_at,
  };
}
