import { pool } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { AppError } from '../../utils/AppError.js';
import { audit } from '../../utils/audit.js';
import { checkSelfEdit } from '../../utils/selfEdit.js';
import { shopStats } from '../analytics/repository.js';
import { trackInBackground as track, type Viewer } from '../analytics/service.js';
import { listCatalog } from '../products/service.js';
import type { CatalogQuery } from '../products/schema.js';
import { assertImages, destroyQuietly, uploadImages } from '../uploads/service.js';
import { publicIdFromUrl } from '../uploads/uploader.js';
import { toOwnShop, toShopSummary } from './dto.js';
import * as repo from './repository.js';
import type { UpdateShopInput } from './schema.js';

// ---------- public ----------

export async function publicShopOr404(slug: string) {
  const shop = await repo.findPublicBySlug(pool, slug);
  if (!shop) throw AppError.notFound('Shop');
  return shop;
}

export async function publicShop(slug: string, viewer: Viewer) {
  const shop = await publicShopOr404(slug);
  await track('shop_view', shop.id, shop.owner_id, viewer);
  return toShopSummary(shop);
}

/** Same filters as /products, limited to this shop (the `shop` filter is ignored). */
export async function shopProducts(slug: string, f: CatalogQuery) {
  const shop = await publicShopOr404(slug);
  return listCatalog({ ...f, shop: undefined, shopId: shop.id });
}

// ---------- the owner's shop ----------

async function ownShop(userId: string) {
  const shop = await repo.findByOwner(pool, userId);
  if (!shop) throw AppError.forbidden();
  return shop;
}

export async function me(userId: string) {
  const shop = await ownShop(userId);
  return toOwnShop(shop, await repo.productCounts(pool, shop.id));
}

const LABEL = 'shop';

export async function updateMe(userId: string, patch: UpdateShopInput) {
  await tx(async (db) => {
    const shop = await repo.findByOwnerForUpdate(db, userId);
    if (!shop) throw AppError.forbidden();
    const { resubmit } = checkSelfEdit(shop.status, LABEL);
    await repo.update(db, shop.id, patch);
    if (resubmit) {
      await repo.resubmit(db, shop.id);
      await audit(db, { actorId: userId, action: 'shop.resubmit', entity: 'shop', entityId: shop.id });
    }
  });
  return me(userId);
}

/** Logo or cover. Upload first (outside the transaction), then save; the old image is removed after commit. */
export async function setImage(userId: string, kind: 'logo' | 'cover', files: { buffer: Buffer }[]) {
  checkSelfEdit((await ownShop(userId)).status, LABEL); // fail fast before uploading anything
  await assertImages(files, 'image');
  const [image] = await uploadImages([files[0]!.buffer], 'shops');
  const column = kind === 'logo' ? 'logo_url' : 'cover_url';

  let oldUrl: string | null;
  try {
    oldUrl = await tx(async (db) => {
      const shop = await repo.findByOwnerForUpdate(db, userId);
      if (!shop) throw AppError.forbidden();
      const { resubmit } = checkSelfEdit(shop.status, LABEL);
      await repo.setImage(db, shop.id, column, image!.url);
      if (resubmit) {
        await repo.resubmit(db, shop.id);
        await audit(db, { actorId: userId, action: 'shop.resubmit', entity: 'shop', entityId: shop.id });
      }
      return shop[column];
    });
  } catch (err) {
    await destroyQuietly([image!.publicId]);
    throw err;
  }
  await destroyQuietly([publicIdFromUrl(oldUrl)]);
  return me(userId);
}

export async function stats(userId: string, days: number) {
  const shop = await ownShop(userId);
  return shopStats(pool, shop.id, days);
}
