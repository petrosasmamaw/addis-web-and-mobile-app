import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { body, query, uuidParam } from '../../middleware/validate.js';
import { created, ok } from '../../utils/response.js';
import { viewerOf } from '../analytics/service.js';
import { filesOf } from '../uploads/middleware.js';
import {
  catalogQuery,
  createProductSchema,
  ownListQuery,
  reorderImagesSchema,
  updateProductSchema,
} from './schema.js';
import * as service from './service.js';

// ---------- public ----------

export async function list(req: Request, res: Response) {
  const { items, meta } = await service.listCatalog(query(req, catalogQuery));
  ok(res, items, meta);
}

export async function brands(req: Request, res: Response) {
  ok(res, await service.brands(query(req, catalogQuery)));
}

export async function detail(req: Request, res: Response) {
  const key = String(req.params.idOrSlug ?? '').slice(0, 260);
  ok(res, await service.detail(key, viewerOf(req)));
}

export async function related(req: Request, res: Response) {
  ok(res, await service.related(uuidParam(req)));
}

// ---------- shop ----------

export async function listOwn(req: Request, res: Response) {
  const { items, meta } = await service.listOwn(currentUser(req).id, query(req, ownListQuery));
  ok(res, items, meta);
}

export async function getOwn(req: Request, res: Response) {
  ok(res, await service.getOwn(currentUser(req).id, uuidParam(req)));
}

export async function create(req: Request, res: Response) {
  created(res, await service.create(currentUser(req).id, body(req, createProductSchema)));
}

export async function update(req: Request, res: Response) {
  ok(res, await service.update(currentUser(req).id, uuidParam(req), body(req, updateProductSchema)));
}

export async function remove(req: Request, res: Response) {
  ok(res, await service.remove(currentUser(req).id, uuidParam(req)));
}

export async function addImages(req: Request, res: Response) {
  created(res, await service.addImages(currentUser(req).id, uuidParam(req), filesOf(req)));
}

export async function reorderImages(req: Request, res: Response) {
  ok(res, await service.reorderImages(currentUser(req).id, uuidParam(req), body(req, reorderImagesSchema)));
}

export async function deleteImage(req: Request, res: Response) {
  ok(res, await service.deleteImage(currentUser(req).id, uuidParam(req), uuidParam(req, 'imageId')));
}
