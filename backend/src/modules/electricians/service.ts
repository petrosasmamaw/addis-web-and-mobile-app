import type pg from 'pg';
import { pool } from '../../db/pool.js';
import { tx } from '../../db/tx.js';
import { AppError } from '../../utils/AppError.js';
import { audit } from '../../utils/audit.js';
import { pageMeta } from '../../utils/response.js';
import { checkSelfEdit } from '../../utils/selfEdit.js';
import { trackInBackground as track, type Viewer } from '../analytics/service.js';
import { assertImages, destroyQuietly, uploadImages } from '../uploads/service.js';
import { publicIdFromUrl } from '../uploads/uploader.js';
import { toElectricianCard, toElectricianDetail, toOwnElectrician } from './dto.js';
import * as repo from './repository.js';
import type { ElectricianListQuery, UpdateElectricianInput } from './schema.js';

const MAX_PORTFOLIO = 10;
const LABEL = 'electrician profile';

// ---------- public ----------

export async function list(f: ElectricianListQuery) {
  const { page, limit, ...filter } = f;
  const { rows, total } = await repo.listPublic(pool, filter, page, limit);
  return { items: rows.map(toElectricianCard), meta: pageMeta(page, limit, total) };
}

export async function publicElectricianOr404(id: string) {
  const e = await repo.findPublic(pool, id);
  if (!e) throw AppError.notFound('Electrician');
  return e;
}

export async function detail(id: string, viewer: Viewer) {
  const e = await publicElectricianOr404(id);
  await track('electrician_view', e.id, e.user_id, viewer);
  return toElectricianDetail(e);
}

// ---------- own profile ----------

export async function me(userId: string) {
  const profile = await repo.findByUser(pool, userId);
  if (!profile) throw AppError.forbidden();
  const [user, skills] = await Promise.all([repo.userBasics(pool, userId), repo.skillsOf(pool, profile.id)]);
  return toOwnElectrician(profile, user!, skills);
}

/**
 * Runs `change` on the locked profile when the self-edit rule allows it; a rejected profile is
 * resubmitted for review in the same transaction.
 */
async function selfEdit<T>(userId: string, change: (db: pg.PoolClient, profile: repo.ElectricianRow) => Promise<T>) {
  return tx(async (db) => {
    const profile = await repo.findByUserForUpdate(db, userId);
    if (!profile) throw AppError.forbidden();
    const { resubmit } = checkSelfEdit(profile.status, LABEL);
    const result = await change(db, profile);
    if (resubmit) {
      await repo.resubmit(db, profile.id);
      await audit(db, { actorId: userId, action: 'electrician.resubmit', entity: 'electrician', entityId: profile.id });
    }
    return result;
  });
}

/** Fails fast (before any upload) when the profile cannot be edited. */
async function assertEditable(userId: string) {
  const profile = await repo.findByUser(pool, userId);
  if (!profile) throw AppError.forbidden();
  checkSelfEdit(profile.status, LABEL);
  return profile;
}

export async function updateMe(userId: string, input: UpdateElectricianInput) {
  const { skillIds, ...fields } = input;
  await selfEdit(userId, async (db, profile) => {
    if (skillIds) {
      if ((await repo.countActiveSkills(db, skillIds)) !== skillIds.length) {
        throw AppError.validation('Unknown skill', [{ field: 'skillIds', message: 'Choose skills from the list' }]);
      }
      await repo.setSkills(db, profile.id, skillIds);
    }
    await repo.update(db, profile.id, fields);
  });
  return me(userId);
}

export async function setAvatar(userId: string, files: { buffer: Buffer }[]) {
  await assertEditable(userId);
  await assertImages(files, 'image');
  const [image] = await uploadImages([files[0]!.buffer], 'electricians');
  let oldUrl: string | null;
  try {
    oldUrl = await selfEdit(userId, (db) => repo.setAvatar(db, userId, image!.url));
  } catch (err) {
    await destroyQuietly([image!.publicId]);
    throw err;
  }
  await destroyQuietly([publicIdFromUrl(oldUrl)]);
  return me(userId);
}

function tooManyPortfolio() {
  const message = `A portfolio can have at most ${MAX_PORTFOLIO} images`;
  return AppError.validation(message, [{ field: 'images', message }]);
}

export async function addPortfolio(userId: string, files: { buffer: Buffer }[]) {
  const profile = await assertEditable(userId);
  await assertImages(files, 'images');
  if (profile.portfolio_images.length + files.length > MAX_PORTFOLIO) throw tooManyPortfolio();

  const uploaded = await uploadImages(
    files.map((f) => f.buffer),
    'electricians',
  );
  try {
    await selfEdit(userId, async (db, locked) => {
      if (locked.portfolio_images.length + uploaded.length > MAX_PORTFOLIO) throw tooManyPortfolio();
      await repo.setPortfolio(db, locked.id, [
        ...locked.portfolio_images,
        ...uploaded.map((u) => ({ url: u.url, public_id: u.publicId })),
      ]);
    });
  } catch (err) {
    await destroyQuietly(uploaded.map((u) => u.publicId));
    throw err;
  }
  return me(userId);
}

export async function deletePortfolio(userId: string, publicId: string) {
  await selfEdit(userId, async (db, profile) => {
    const rest = profile.portfolio_images.filter((p) => p.public_id !== publicId);
    if (rest.length === profile.portfolio_images.length) throw AppError.notFound('Image');
    await repo.setPortfolio(db, profile.id, rest);
  });
  await destroyQuietly([publicId]);
  return me(userId);
}
