import { pool, type Queryable } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { AppError } from '../../utils/AppError.js';
import { audit } from '../../utils/audit.js';
import { uniqueSlug } from '../../utils/slug.js';
import { assertImages, destroyQuietly, uploadImages } from '../uploads/service.js';
import * as repo from './repository.js';
import type { CreateSkillInput, UpdateSkillInput } from './schema.js';

const toDto = (s: repo.SkillRow) => ({
  id: s.id,
  name: s.name,
  slug: s.slug,
  imageUrl: s.image_url,
  isActive: s.is_active,
});

const slugTaken = (db: Queryable) => (slug: string) => repo.slugExists(db, slug);

export async function listActive() {
  return (await repo.listAll(pool, true)).map(({ id, name, slug, image_url }) => ({ id, name, slug, imageUrl: image_url }));
}

export async function listForAdmin() {
  return (await repo.listAll(pool, false)).map(toDto);
}

export async function create(actorId: string, input: CreateSkillInput) {
  return tx(async (db) => {
    const row = await repo.insert(db, { ...input, slug: await uniqueSlug(input.name, slugTaken(db)) });
    await audit(db, { actorId, action: 'skill.create', entity: 'skill', meta: { id: row.id, name: row.name } });
    return toDto(row);
  });
}

export async function update(actorId: string, id: number, input: UpdateSkillInput) {
  return tx(async (db) => {
    const current = await repo.findById(db, id);
    if (!current) throw AppError.notFound('Skill');
    const slug =
      input.name && input.name !== current.name ? await uniqueSlug(input.name, slugTaken(db)) : undefined;
    const row = await repo.update(db, id, { ...input, slug });
    await audit(db, { actorId, action: 'skill.update', entity: 'skill', meta: { id, changes: input } });
    return toDto(row!);
  });
}

/** Deletes when unused; deactivates when electricians still have it. */
export async function remove(actorId: string, id: number) {
  return tx(async (db) => {
    const current = await repo.findById(db, id);
    if (!current) throw AppError.notFound('Skill');
    const keep = await repo.isInUse(db, id);
    if (keep) await repo.update(db, id, { isActive: false });
    else await repo.remove(db, id);
    const action = keep ? 'skill.deactivate' : 'skill.delete';
    await audit(db, { actorId, action, entity: 'skill', meta: { id, name: current.name } });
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
  if (!current) throw AppError.notFound('Skill');
  const [img] = await uploadImages([files[0]!.buffer], 'skills');
  let row: repo.SkillRow | undefined;
  try {
    row = await tx(async (db) => {
      const r = await repo.update(db, id, { imageUrl: img!.url, imagePublicId: img!.publicId });
      await audit(db, { actorId, action: 'skill.image', entity: 'skill', meta: { id } });
      return r;
    });
  } catch (err) {
    await destroyQuietly([img!.publicId]);
    throw err;
  }
  await destroyQuietly([current.image_public_id]);
  return toDto(row!);
}

/** Removes the cover image; the skill falls back to its icon. */
export async function clearImage(actorId: string, id: number) {
  const current = await repo.findById(pool, id);
  if (!current) throw AppError.notFound('Skill');
  const row = await tx(async (db) => {
    const r = await repo.update(db, id, { imageUrl: null, imagePublicId: null });
    await audit(db, { actorId, action: 'skill.image.remove', entity: 'skill', meta: { id } });
    return r;
  });
  await destroyQuietly([current.image_public_id]);
  return toDto(row!);
}

