import { pool, type Queryable } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { AppError } from '../../utils/AppError.js';
import { audit } from '../../utils/audit.js';
import { uniqueSlug } from '../../utils/slug.js';
import { assertImages, destroyQuietly, uploadImages } from '../uploads/service.js';
import * as repo from './repository.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './schema.js';

export interface CategoryNode {
  id: number;
  name: string;
  slug: string;
  icon: string | null;
  imageUrl: string | null;
  children: CategoryNode[];
}

const toAdminDto = (c: repo.CategoryRow) => ({
  id: c.id,
  parentId: c.parent_id,
  name: c.name,
  slug: c.slug,
  icon: c.icon,
  imageUrl: c.image_url,
  sortOrder: c.sort_order,
  isActive: c.is_active,
});

/** Public two-level tree. Children of an inactive parent are hidden with it. */
export async function tree(): Promise<CategoryNode[]> {
  const rows = await repo.listAll(pool, true);
  const node = (c: repo.CategoryRow): CategoryNode => ({
    id: c.id,
    name: c.name,
    slug: c.slug,
    icon: c.icon,
    imageUrl: c.image_url,
    children: [],
  });
  const roots = new Map<number, CategoryNode>();
  for (const c of rows) if (c.parent_id === null) roots.set(c.id, node(c));
  for (const c of rows) if (c.parent_id !== null) roots.get(c.parent_id)?.children.push(node(c));
  return [...roots.values()];
}

export async function listForAdmin() {
  return (await repo.listAll(pool, false)).map(toAdminDto);
}

/** Keeps the tree at two levels: a parent must be top-level, and a category with children cannot get a parent. */
async function checkParent(db: Queryable, parentId: number | null | undefined, selfId?: number) {
  if (parentId === null || parentId === undefined) return;
  const invalid = (message: string) => AppError.validation(message, [{ field: 'parentId', message }]);
  if (parentId === selfId) throw invalid('A category cannot be its own parent');
  const parent = await repo.findById(db, parentId);
  if (!parent) throw invalid('Parent category does not exist');
  if (parent.parent_id !== null) throw invalid('Parent must be a top-level category');
  if (selfId !== undefined && (await repo.hasChildren(db, selfId))) {
    throw invalid('A category with sub-categories cannot be moved under another one');
  }
}

const slugTaken = (db: Queryable) => (slug: string) => repo.slugExists(db, slug);

export async function create(actorId: string, input: CreateCategoryInput) {
  return tx(async (db) => {
    await checkParent(db, input.parentId);
    const row = await repo.insert(db, { ...input, slug: await uniqueSlug(input.name, slugTaken(db), 120) });
    await audit(db, { actorId, action: 'category.create', entity: 'category', meta: { id: row.id, name: row.name } });
    return toAdminDto(row);
  });
}

export async function update(actorId: string, id: number, input: UpdateCategoryInput) {
  return tx(async (db) => {
    const current = await repo.findById(db, id);
    if (!current) throw AppError.notFound('Category');
    await checkParent(db, input.parentId, id);
    const slug =
      input.name && input.name !== current.name ? await uniqueSlug(input.name, slugTaken(db), 120) : undefined;
    const row = await repo.update(db, id, { ...input, slug });
    await audit(db, { actorId, action: 'category.update', entity: 'category', meta: { id, changes: input } });
    return toAdminDto(row!);
  });
}

/** Deletes when unused; deactivates when products or sub-categories still reference it. */
export async function remove(actorId: string, id: number) {
  return tx(async (db) => {
    const current = await repo.findById(db, id);
    if (!current) throw AppError.notFound('Category');
    const keep = (await repo.isInUse(db, id)) || (await repo.hasChildren(db, id));
    if (keep) await repo.update(db, id, { isActive: false });
    else await repo.remove(db, id);
    const action = keep ? 'category.deactivate' : 'category.delete';
    await audit(db, { actorId, action, entity: 'category', meta: { id, name: current.name } });
    return { id, deleted: !keep, deactivated: keep, imagePublicId: keep ? null : current.image_public_id };
  }).then(async ({ imagePublicId, ...res }) => {
    await destroyQuietly([imagePublicId]);
    return res;
  });
}

/** Uploads a cover image to storage and stores its link; the old image is deleted afterwards. */
export async function setImage(actorId: string, id: number, files: { buffer: Buffer }[]) {
  await assertImages(files, 'image');
  const current = await repo.findById(pool, id);
  if (!current) throw AppError.notFound('Category');
  const [img] = await uploadImages([files[0]!.buffer], 'categories');
  let row: repo.CategoryRow | undefined;
  try {
    row = await tx(async (db) => {
      const r = await repo.update(db, id, { imageUrl: img!.url, imagePublicId: img!.publicId });
      await audit(db, { actorId, action: 'category.image', entity: 'category', meta: { id } });
      return r;
    });
  } catch (err) {
    await destroyQuietly([img!.publicId]);
    throw err;
  }
  await destroyQuietly([current.image_public_id]);
  return toAdminDto(row!);
}

/** Removes the cover image; the category falls back to its icon. */
export async function clearImage(actorId: string, id: number) {
  const current = await repo.findById(pool, id);
  if (!current) throw AppError.notFound('Category');
  const row = await tx(async (db) => {
    const r = await repo.update(db, id, { imageUrl: null, imagePublicId: null });
    await audit(db, { actorId, action: 'category.image.remove', entity: 'category', meta: { id } });
    return r;
  });
  await destroyQuietly([current.image_public_id]);
  return toAdminDto(row!);
}

