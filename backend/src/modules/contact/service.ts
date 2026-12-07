import { pool } from '../../db/pool.js';
import { AppError } from '../../utils/AppError.js';
import type { EventType } from '../analytics/repository.js';
import { trackInBackground as track, type Viewer } from '../analytics/service.js';
import { publicElectricianOr404 } from '../electricians/service.js';
import { publicProduct } from '../products/service.js';
import { publicShopOr404 } from '../shops/service.js';
import * as repo from './repository.js';

/**
 * reveal: return the contact and count a click. prefetch: return it without counting (clients load
 * it with the detail page so "Show contact" opens instantly). click: count only, return nothing.
 */
export type Mode = 'reveal' | 'prefetch' | 'click';

async function reveal(
  type: EventType,
  targetId: string,
  ownerId: string,
  name: string,
  viewer: Viewer,
  mode: Mode,
) {
  if (mode === 'click') {
    await track(type, targetId, ownerId, viewer);
    return { counted: true };
  }
  const contact = await repo.ownerContact(pool, ownerId);
  if (!contact) throw AppError.notFound();
  if (mode === 'reveal') await track(type, targetId, ownerId, viewer);
  return { name, phone: contact.phone, telegramUsername: contact.telegram_username, address: contact.address };
}

export async function forProduct(id: string, viewer: Viewer, mode: Mode = 'reveal') {
  const p = await publicProduct(id);
  return reveal('product_contact_click', p.id, p.owner_id, p.shop_name, viewer, mode);
}

export async function forShop(slug: string, viewer: Viewer, mode: Mode = 'reveal') {
  const s = await publicShopOr404(slug);
  return reveal('shop_contact_click', s.id, s.owner_id, s.name, viewer, mode);
}

export async function forElectrician(id: string, viewer: Viewer, mode: Mode = 'reveal') {
  const e = await publicElectricianOr404(id);
  return reveal('electrician_contact_click', e.id, e.user_id, e.full_name, viewer, mode);
}
