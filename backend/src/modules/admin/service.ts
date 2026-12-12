import bcrypt from 'bcryptjs';
import { config } from '../../config/env.js';
import type { Queryable } from '../../db/pool.js';
import * as electricians from '../electricians/repository.js';
import { pool } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { bustAuthUserCache } from '../../middleware/auth.js';
import type { ApprovalStatus } from '../../types/auth.js';
import { AppError } from '../../utils/AppError.js';
import { audit } from '../../utils/audit.js';
import { pageMeta } from '../../utils/response.js';
import * as tokens from '../auth/repository.js';
import { toUserDto } from '../users/dto.js';
import * as users from '../users/repository.js';
import { shopStats } from '../analytics/repository.js';
import * as shops from '../shops/repository.js';
import * as repo from './repository.js';
import type { ApprovalAction, ApprovalListQuery, AuditListQuery, CreateElectricianInput, CreateShopInput, ProductsListQuery, UsersListQuery } from './schema.js';

/** Allowed status transitions (docs/02-database.md "Status rules"). */
export const TRANSITIONS: Record<
  ApprovalAction,
  { from: readonly ApprovalStatus[]; to: ApprovalStatus; needsReason: boolean }
> = {
  approve: { from: ['pending'], to: 'approved', needsReason: false },
  reject: { from: ['pending'], to: 'rejected', needsReason: true },
  suspend: { from: ['approved'], to: 'suspended', needsReason: true },
  reinstate: { from: ['suspended'], to: 'approved', needsReason: false },
};

// ---------- DTOs ----------

function shopDto(s: repo.AdminShopRow) {
  return {
    id: s.id,
    name: s.name,
    slug: s.slug,
    city: s.city,
    description: s.description,
    logoUrl: s.logo_url,
    coverUrl: s.cover_url,
    status: s.status,
    rejectionReason: s.rejection_reason,
    reviewedAt: s.reviewed_at,
    reviewedBy: s.reviewed_by_name,
    createdAt: s.created_at,
    productCount: s.product_count,
    views30d: s.views_30d,
    contactClicks30d: s.contact_clicks_30d,
    owner: {
      id: s.owner_id,
      fullName: s.owner_name,
      phone: s.owner_phone,
      email: s.owner_email,
      telegramUsername: s.owner_telegram,
      address: s.owner_address,
      isActive: s.owner_active,
    },
  };
}

function electricianDto(e: repo.AdminElectricianRow) {
  return {
    id: e.id,
    userId: e.user_id,
    fullName: e.full_name,
    phone: e.phone,
    email: e.email,
    telegramUsername: e.telegram_username,
    address: e.address,
    city: e.city,
    avatarUrl: e.avatar_url,
    isActive: e.is_active,
    headline: e.headline,
    bio: e.bio,
    yearsExperience: e.years_experience,
    serviceArea: e.service_area,
    portfolio: e.portfolio_images.map((p) => ({ url: p.url, publicId: p.public_id })),
    isAvailable: e.is_available,
    status: e.status,
    rejectionReason: e.rejection_reason,
    reviewedAt: e.reviewed_at,
    reviewedBy: e.reviewed_by_name,
    createdAt: e.created_at,
    skills: e.skills,
    views30d: e.views_30d,
    contactClicks30d: e.contact_clicks_30d,
  };
}

function productDto(p: repo.AdminProductRow) {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    price: p.price,
    currency: p.currency,
    status: p.status,
    hiddenReason: p.hidden_reason,
    stockStatus: p.stock_status,
    viewCount: p.view_count,
    coverImage: p.cover_image,
    createdAt: p.created_at,
    shop: { id: p.shop_id, name: p.shop_name, slug: p.shop_slug },
    category: { id: p.category_id, name: p.category_name },
  };
}

// ---------- dashboard ----------

export async function dashboard() {
  const d = await repo.dashboard(pool);
  const c = d.counts;
  return {
    counts: {
      users: c.users ?? 0,
      customers: c.customers ?? 0,
      inactiveUsers: c.inactive_users ?? 0,
      shops: c.shops ?? 0,
      approvedShops: c.approved_shops ?? 0,
      electricians: c.electricians ?? 0,
      approvedElectricians: c.approved_electricians ?? 0,
      products: c.products ?? 0,
      publishedProducts: c.published_products ?? 0,
      hiddenProducts: c.hidden_products ?? 0,
    },
    pending: { shops: c.pending_shops ?? 0, electricians: c.pending_electricians ?? 0 },
    signups: d.signups,
    topShops: d.topShops,
    activity: activityDto(d.activity),
    topElectricians: d.topElectricians.map((e) => ({
      id: e.id,
      fullName: e.full_name,
      views: e.views,
      contactClicks: e.contact_clicks,
    })),
  };
}

/** Every view and contact click, all time and last 30 days, by kind. */
function activityDto(rows: { type: string; total: number; last30d: number }[]) {
  const get = (type: string) => {
    const r = rows.find((x) => x.type === type);
    return { total: r?.total ?? 0, last30d: r?.last30d ?? 0 };
  };
  return {
    productViews: get('product_view'),
    productContactClicks: get('product_contact_click'),
    shopViews: get('shop_view'),
    shopContactClicks: get('shop_contact_click'),
    electricianViews: get('electrician_view'),
    electricianContactClicks: get('electrician_contact_click'),
  };
}

// ---------- approvals ----------

/** Runs one approval action. Not found -> 404, transition not allowed -> 409. Audited in the same transaction. */
export async function changeApproval(
  kind: repo.ApprovalKind,
  id: string,
  action: ApprovalAction,
  actorId: string,
  reason: string | null,
) {
  const rule = TRANSITIONS[action];
  const label = kind === 'shop' ? 'Shop' : 'Electrician';
  return tx(async (db) => {
    const updated = await repo.transition(db, kind, id, rule.from, rule.to, actorId, rule.needsReason ? reason : null);
    if (!updated) {
      const status = await repo.currentStatus(db, kind, id);
      if (!status) throw AppError.notFound(label);
      throw AppError.conflict(`Cannot ${action} a ${kind} that is ${status}`);
    }
    await audit(db, {
      actorId,
      action: `${kind}.${action}`,
      entity: kind,
      entityId: id,
      meta: { from: rule.from.length === 1 ? rule.from[0] : rule.from, to: rule.to, ...(reason && rule.needsReason ? { reason } : {}) },
    });
    return updated;
  });
}

export async function listShops(f: ApprovalListQuery) {
  const { rows, total } = await repo.listShops(pool, f);
  return { items: rows.map(shopDto), meta: pageMeta(f.page, f.limit, total) };
}

export async function getShop(id: string) {
  const shop = await repo.getShop(pool, id);
  if (!shop) throw AppError.notFound('Shop');
  const [productCounts, stats] = await Promise.all([shops.productCounts(pool, id), shopStats(pool, id, 30)]);
  return { ...shopDto(shop), productCounts, stats };
}

export async function listShopProducts(shopId: string, f: { status?: ProductsListQuery['status']; page: number; limit: number }) {
  if (!(await repo.getShop(pool, shopId))) throw AppError.notFound('Shop');
  const { rows, total } = await repo.listProducts(pool, { ...f, shopId });
  return { items: rows.map(productDto), meta: pageMeta(f.page, f.limit, total) };
}

export async function listElectricians(f: ApprovalListQuery) {
  const { rows, total } = await repo.listElectricians(pool, f);
  return { items: rows.map(electricianDto), meta: pageMeta(f.page, f.limit, total) };
}

export async function getElectrician(id: string) {
  const e = await repo.getElectrician(pool, id);
  if (!e) throw AppError.notFound('Electrician');
  return electricianDto(e);
}

// ---------- products ----------

export async function listProducts(f: ProductsListQuery) {
  const { rows, total } = await repo.listProducts(pool, f);
  return { items: rows.map(productDto), meta: pageMeta(f.page, f.limit, total) };
}

export async function hideProduct(id: string, actorId: string, reason: string) {
  return tx(async (db) => {
    const status = await repo.productStatus(db, id);
    if (!status) throw AppError.notFound('Product');
    if (status === 'hidden') throw AppError.conflict('This product is already hidden');
    await repo.setProductStatus(db, id, 'hidden', reason);
    await audit(db, { actorId, action: 'product.hide', entity: 'product', entityId: id, meta: { from: status, reason } });
    return { id, status: 'hidden' };
  });
}

/** Restores the status the product had before it was hidden (published when unknown). */
export async function unhideProduct(id: string, actorId: string) {
  return tx(async (db) => {
    const status = await repo.productStatus(db, id);
    if (!status) throw AppError.notFound('Product');
    if (status !== 'hidden') throw AppError.conflict('This product is not hidden');
    const restored = (await repo.statusBeforeHide(db, id)) ?? 'published';
    await repo.setProductStatus(db, id, restored, null);
    await audit(db, { actorId, action: 'product.unhide', entity: 'product', entityId: id, meta: { to: restored } });
    return { id, status: restored };
  });
}

// ---------- users ----------

export async function listUsers(f: UsersListQuery) {
  const { rows, total } = await users.list(pool, f);
  return { items: rows.map(toUserDto), meta: pageMeta(f.page, f.limit, total) };
}

/** Deactivating also ends every session of that user. An admin cannot deactivate themselves. */
export async function setUserActive(id: string, isActive: boolean, actorId: string) {
  if (id === actorId && !isActive) throw AppError.conflict('You cannot deactivate your own account');
  return tx(async (db) => {
    const user = await users.setActive(db, id, isActive);
    if (!user) throw AppError.notFound('User');
    if (!isActive) await tokens.revokeAllForUser(db, id);
    await audit(db, {
      actorId,
      action: isActive ? 'user.activate' : 'user.deactivate',
      entity: 'user',
      entityId: id,
    });
    bustAuthUserCache(id);
    return toUserDto(user);
  });
}

// ---------- audit ----------

export async function listAudit(f: AuditListQuery) {
  const { rows, total } = await repo.listAudit(pool, f);
  return {
    items: rows.map((a) => ({
      id: a.id,
      action: a.action,
      entity: a.entity,
      entityId: a.entity_id,
      meta: a.meta,
      actor: a.actor_id ? { id: a.actor_id, fullName: a.actor_name } : null,
      createdAt: a.created_at,
    })),
    meta: pageMeta(f.page, f.limit, total),
  };
}

// ---------- per-type stats + direct account creation ----------

export async function shopsSummary() {
  const c = await repo.shopStatsSummary(pool);
  return {
    total: c.total ?? 0,
    approved: c.approved ?? 0,
    pending: c.pending ?? 0,
    rejected: c.rejected ?? 0,
    suspended: c.suspended ?? 0,
    products: c.products ?? 0,
    publishedProducts: c.published_products ?? 0,
    hiddenProducts: c.hidden_products ?? 0,
    views30d: c.views_30d ?? 0,
    contactClicks30d: c.contact_clicks_30d ?? 0,
  };
}

export async function electriciansSummary() {
  const c = await repo.electricianStatsSummary(pool);
  return {
    total: c.total ?? 0,
    approved: c.approved ?? 0,
    pending: c.pending ?? 0,
    rejected: c.rejected ?? 0,
    suspended: c.suspended ?? 0,
    available: c.available ?? 0,
    withSkills: c.with_skills ?? 0,
    views30d: c.views_30d ?? 0,
    contactClicks30d: c.contact_clicks_30d ?? 0,
  };
}

async function createProviderUser(db: Queryable, role: 'shop' | 'electrician', d: CreateShopInput | CreateElectricianInput) {
  if (await users.phoneExists(db, d.phone)) throw AppError.conflict('An account with this phone number already exists');
  return users.insert(db, {
    role,
    fullName: d.fullName,
    phone: d.phone,
    passwordHash: await bcrypt.hash(d.password, config.BCRYPT_ROUNDS),
    email: d.email,
    telegramUsername: d.telegramUsername,
    address: d.address,
    city: d.city ?? null,
  });
}

/** Creates a shop owner + shop, approved immediately (created by the super admin). */
export async function createShop(d: CreateShopInput, actorId: string) {
  const id = await tx(async (db) => {
    const user = await createProviderUser(db, 'shop', d);
    const shop = await shops.insert(db, { ownerId: user.id, name: d.shopName, city: d.city, description: d.description });
    await db.query(`UPDATE shops SET status = 'approved', reviewed_by = $2, reviewed_at = now() WHERE id = $1`, [shop.id, actorId]);
    await audit(db, { actorId, action: 'shop.create', entity: 'shop', entityId: shop.id, meta: { name: d.shopName } });
    return shop.id;
  });
  return getShop(id);
}

/** Creates an electrician account + profile, approved immediately. */
export async function createElectrician(d: CreateElectricianInput, actorId: string) {
  const id = await tx(async (db) => {
    const user = await createProviderUser(db, 'electrician', d);
    const e = await electricians.insert(db, user.id);
    await db.query(
      `UPDATE electrician_profiles SET status = 'approved', reviewed_by = $2, reviewed_at = now(), headline = $3 WHERE id = $1`,
      [e.id, actorId, d.headline ?? null],
    );
    await audit(db, { actorId, action: 'electrician.create', entity: 'electrician', entityId: e.id, meta: { name: d.fullName } });
    return e.id;
  });
  return getElectrician(id);
}
