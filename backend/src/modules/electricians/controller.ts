import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { body, query, uuidParam } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { created, ok } from '../../utils/response.js';
import { viewerOf } from '../analytics/service.js';
import { fileOf, filesOf } from '../uploads/middleware.js';
import { electricianListQuery, updateElectricianSchema } from './schema.js';
import * as service from './service.js';

export async function list(req: Request, res: Response) {
  const { items, meta } = await service.list(query(req, electricianListQuery));
  ok(res, items, meta);
}

export async function detail(req: Request, res: Response) {
  ok(res, await service.detail(uuidParam(req), viewerOf(req)));
}

export async function me(req: Request, res: Response) {
  ok(res, await service.me(currentUser(req).id));
}

export async function updateMe(req: Request, res: Response) {
  ok(res, await service.updateMe(currentUser(req).id, body(req, updateElectricianSchema)));
}

export async function avatar(req: Request, res: Response) {
  ok(res, await service.setAvatar(currentUser(req).id, fileOf(req)));
}

export async function addPortfolio(req: Request, res: Response) {
  created(res, await service.addPortfolio(currentUser(req).id, filesOf(req)));
}

/** Cloudinary public ids contain "/", so the route is a wildcard (Express 5 gives the segments as an array). */
export async function deletePortfolio(req: Request, res: Response) {
  const raw = (req.params as Record<string, string | string[] | undefined>).publicId;
  const publicId = (Array.isArray(raw) ? raw.join('/') : (raw ?? '')).slice(0, 300);
  if (!publicId) throw AppError.notFound('Image');
  ok(res, await service.deletePortfolio(currentUser(req).id, publicId));
}
