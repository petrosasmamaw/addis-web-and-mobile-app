import type { Queryable } from '../../db/pool.js';
import * as electricians from '../electricians/repository.js';
import * as shops from '../shops/repository.js';
import { toOwnElectricianSummary, toOwnShopSummary, toUserDto, type MeDto } from './dto.js';
import type { UserRow } from './repository.js';

/** User + their shop or electrician summary (with status and rejectionReason). */
export async function buildMe(db: Queryable, user: UserRow): Promise<MeDto> {
  const me: MeDto = toUserDto(user);
  if (user.role === 'shop') {
    const shop = await shops.findByOwner(db, user.id);
    if (shop) me.shop = toOwnShopSummary(shop);
  } else if (user.role === 'electrician') {
    const profile = await electricians.findByUser(db, user.id);
    if (profile) me.electrician = toOwnElectricianSummary(profile);
  }
  return me;
}
