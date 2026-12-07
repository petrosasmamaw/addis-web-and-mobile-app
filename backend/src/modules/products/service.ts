import { randomBytes } from 'node:crypto';
import { z } from 'zod';
import { config } from '../../config/env.js';
import { pool, type Queryable } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { AppError } from '../../utils/AppError.js';
import { pageMeta } from '../../utils/response.js';
import { slugify } from '../../utils/slug.js';
import { trackInBackground as track, type Viewer } from '../analytics/service.js';
import * as favorites from '../favorites/repository.js';
import * as shops from '../shops/repository.js';
import { assertImages, destroyQuietly, uploadImages } from '../uploads/service.js';
import { toOwnProduct, toOwnProductListItem, toProductCard, toProductDetail } from './dto.js';
import * as repo from './repository.js';
import type { CatalogQuery, CreateProductInput, OwnListQuery, UpdateProductInput } from './schema.js';

// ---------- public ----------

export async function listCatalog(f: CatalogQuery & { shopId?: string }) {
  const { page, limit, ...filter } = f;
  const { rows, total } = await repo.listPublic(pool, filter, page, limit);
  return { items: rows.map(toProductCard), meta: pageMeta(page, limit, total) };
}

export async function brands(f: CatalogQuery) {
  const { page: _p, limit: _l, ...filter } = f;
  return repo.brands(pool, filter);
}

const isUuid = (v: string) => z.uuid().safeParse(v).success;

async function findPublicOr404(idOrSlug: string) {
  const product = await repo.findPublic(pool, isUuid(idOrSlug) ? { id: idOrSlug } : { slug: idOrSlug });
  if (!product) throw AppError.notFound('Product');
  return product;
}

/** Product page. Records a view (once per viewer per hour, never the owner's) and bumps view_count with it. */
export async function detail(idOrSlug: string, viewer: Viewer) {
  const product = await findPublicOr404(idOrSlug);
  const [images, counted, isFavorite] = await Promise.all([
    repo.images(pool, product.id),
    track('product_view', product.id, product.owner_id, viewer, (db) => repo.incrementViews(db, product.id)),
    viewer.userId ? favorites.exists(pool, viewer.userId, product.id) : Promise.resolve(undefined),
  ]);
  if (counted) product.view_count += 1;
  return toProductDetail(product, images, isFavorite);
}

export async function related(id: string) {
  const product = await findPublicOr404(id);
  const [fromShop, similar] = await Promise.all([
    repo.fromSameShop(pool, product, 8),
    repo.similar(pool, product, 8),
  ]);
  return { fromShop: fromShop.map(toProductCard), similar: similar.map(toProductCard) };
}

/** For the contact module: the public product (404 otherwise). */
export const publicProduct = findPublicOr404;

// ---------- the shop's own products ----------

/** The caller's shop id. requireRole('shop') ran before, so a missing shop is a broken account. */
export async function shopIdOf(userId: string): Promise<string> {
  const shop = await shops.findByOwner(pool, userId);
  if (!shop) throw AppError.forbidden();
  return shop.id;
}

async function ownOr404(db: Queryable, shopId: string, id: string, forUpdate = false) {
  const product = await repo.findOwn(db, shopId, id, forUpdate);
  if (!product) throw AppError.notFound('Product');
  return product;
}

export async function listOwn(userId: string, f: OwnListQuery) {
  const { rows, total } = await repo.listOwn(pool, await shopIdOf(userId), f);
  return { items: rows.map(toOwnProductListItem), meta: pageMeta(f.page, f.limit, total) };
}

export async function getOwn(userId: string, id: string) {
  const product = await ownOr404(pool, await shopIdOf(userId), id);
  return toOwnProduct(product, await repo.images(pool, id));
}

async function assertCategory(db: Queryable, categoryId: number | undefined) {
  if (categoryId !== undefined && !(await repo.categoryIsActive(db, categoryId))) {
    throw AppError.validation('Category does not exist', [{ field: 'categoryId', message: 'Choose a category' }]);
  }
}

/** slugify(title); on conflict "-xxxx" (4 random base36 chars). The UNIQUE index is the final guard. */
async function productSlug(db: Queryable, title: string): Promise<string> {
  const root = slugify(title, 200);
  let slug = root;
  while (await repo.slugTaken(db, slug)) {
    const suffix = BigInt(`0x${randomBytes(4).toString('hex')}`).toString(36).slice(-4).padStart(4, '0');
    slug = `${root}-${suffix}`;
  }
  return slug;
}

export async function create(userId: string, input: CreateProductInput) {
  const shopId = await shopIdOf(userId);
  const id = await tx(async (db) => {
    await assertCategory(db, input.categoryId);
    return repo.insert(db, shopId, await productSlug(db, input.title), input);
  });
  return getOwn(userId, id);
}

export async function update(userId: string, id: string, patch: UpdateProductInput) {
  const shopId = await shopIdOf(userId);
  await tx(async (db) => {
    const product = await ownOr404(db, shopId, id, true);
    if (product.status === 'hidden' && patch.status !== undefined) {
      throw AppError.conflict('This product was hidden by an admin; its status cannot be changed');
    }
    await assertCategory(db, patch.categoryId ?? undefined);
    await repo.update(db, id, patch);
  });
  return getOwn(userId, id);
}

/** Hard delete. Images leave storage only after the DB change has committed. */
export async function remove(userId: string, id: string) {
  const shopId = await shopIdOf(userId);
  const publicIds = await tx(async (db) => {
    await ownOr404(db, shopId, id, true);
    const images = await repo.images(db, id);
    await repo.remove(db, id);
    return images.map((i) => i.public_id);
  });
  await destroyQuietly(publicIds);
  return { id, deleted: true };
}

function tooManyImages(): AppError {
  const message = `A product can have at most ${config.MAX_IMAGES_PER_PRODUCT} images`;
  return AppError.validation(message, [{ field: 'images', message }]);
}

export async function addImages(userId: string, id: string, files: { buffer: Buffer }[]) {
  const shopId = await shopIdOf(userId);
  const existing = await repo.images(pool, (await ownOr404(pool, shopId, id)).id);
  await assertImages(files, 'images');
  if (existing.length + files.length > config.MAX_IMAGES_PER_PRODUCT) throw tooManyImages();

  const uploaded = await uploadImages(
    files.map((f) => f.buffer),
    'products',
  );
  try {
    await tx(async (db) => {
      await ownOr404(db, shopId, id, true); // locks the product: parallel uploads count one at a time
      const now = await repo.images(db, id);
      if (now.length + uploaded.length > config.MAX_IMAGES_PER_PRODUCT) throw tooManyImages();
      const nextPosition = now.reduce((max, i) => Math.max(max, i.position + 1), 0);
      await repo.insertImages(db, id, uploaded, nextPosition, !now.some((i) => i.is_primary));
    });
  } catch (err) {
    await destroyQuietly(uploaded.map((u) => u.publicId));
    throw err;
  }
  return getOwn(userId, id);
}

export async function reorderImages(userId: string, id: string, input: { imageIds: string[]; coverId?: string }) {
  const shopId = await shopIdOf(userId);
  await tx(async (db) => {
    await ownOr404(db, shopId, id, true);
    const current = new Set((await repo.images(db, id)).map((i) => i.id));
    const sameSet = input.imageIds.length === current.size && input.imageIds.every((i) => current.has(i));
    if (!sameSet) {
      throw AppError.validation('Send every image of this product exactly once', [
        { field: 'imageIds', message: 'Send every image of this product exactly once' },
      ]);
    }
    if (input.coverId && !current.has(input.coverId)) {
      throw AppError.validation('Cover image is not an image of this product', [
        { field: 'coverId', message: 'Choose one of this product’s images' },
      ]);
    }
    await repo.reorderImages(db, id, input.imageIds, input.coverId);
  });
  return getOwn(userId, id);
}

export async function deleteImage(userId: string, id: string, imageId: string) {
  const shopId = await shopIdOf(userId);
  const publicId = await tx(async (db) => {
    await ownOr404(db, shopId, id, true);
    const removed = await repo.deleteImage(db, id, imageId);
    if (!removed) throw AppError.notFound('Image');
    return removed;
  });
  await destroyQuietly([publicId]);
  return getOwn(userId, id);
}
