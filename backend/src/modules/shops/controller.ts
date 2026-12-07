import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { body, query } from '../../middleware/validate.js';
import { ok } from '../../utils/response.js';
import { viewerOf } from '../analytics/service.js';
import { catalogQuery } from '../products/schema.js';
import { fileOf } from '../uploads/middleware.js';
import { statsQuery, updateShopSchema } from './schema.js';
import * as service from './service.js';

const slugParam = (req: Request) => String(req.params.slug ?? '').slice(0, 200);

export async function detail(req: Request, res: Response) {
  ok(res, await service.publicShop(slugParam(req), viewerOf(req)));
}

export async function products(req: Request, res: Response) {
  const { items, meta } = await service.shopProducts(slugParam(req), query(req, catalogQuery));
  ok(res, items, meta);
}

export async function me(req: Request, res: Response) {
  ok(res, await service.me(currentUser(req).id));
}

export async function updateMe(req: Request, res: Response) {
  ok(res, await service.updateMe(currentUser(req).id, body(req, updateShopSchema)));
}

export async function logo(req: Request, res: Response) {
  ok(res, await service.setImage(currentUser(req).id, 'logo', fileOf(req)));
}

export async function cover(req: Request, res: Response) {
  ok(res, await service.setImage(currentUser(req).id, 'cover', fileOf(req)));
}

export async function stats(req: Request, res: Response) {
  ok(res, await service.stats(currentUser(req).id, query(req, statsQuery).days));
}
