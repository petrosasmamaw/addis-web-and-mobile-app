/**
 * docs/02-database.md "Public visibility query". Every public query is built from these
 * fragments, so no endpoint can forget a condition. Aliases: p = product, s = shop,
 * u = owning user, e = electrician profile.
 *
 * Billing: while payment_settings.enabled is on, a shop (and its products) or an
 * electrician is public only while its paid_until is in the future.
 */
const BILLING_OFF = 'NOT COALESCE((SELECT ps.enabled FROM payment_settings ps WHERE ps.id = 1), false)';
const paid = (alias: string) => `(${alias}.paid_until > now() OR ${BILLING_OFF})`;

export const PUBLIC_PRODUCT_FROM = 'products p JOIN shops s ON s.id = p.shop_id JOIN users u ON u.id = s.owner_id';
export const PUBLIC_PRODUCT_WHERE = `p.status = 'published' AND s.status = 'approved' AND u.is_active AND ${paid('s')}`;

export const PUBLIC_SHOP_FROM = 'shops s JOIN users u ON u.id = s.owner_id';
export const PUBLIC_SHOP_WHERE = `s.status = 'approved' AND u.is_active AND ${paid('s')}`;

export const PUBLIC_ELECTRICIAN_FROM = 'electrician_profiles e JOIN users u ON u.id = e.user_id';
export const PUBLIC_ELECTRICIAN_WHERE = `e.status = 'approved' AND u.is_active AND ${paid('e')}`;
