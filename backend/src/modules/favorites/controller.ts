import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { query, uuidParam } from '../../middleware/validate.js';
import { ok } from '../../utils/response.js';
import { pageQuery } from '../../utils/schemas.js';
import * as service from './service.js';

export async function list(req: Request, res: Response) {
  const { page, limit } = query(req, pageQuery);
  const { items, meta } = await service.list(currentUser(req).id, page, limit);
  ok(res, items, meta);
}

export async function add(req: Request, res: Response) {
  ok(res, await service.add(currentUser(req).id, uuidParam(req, 'productId')));
}

export async function remove(req: Request, res: Response) {
  ok(res, await service.remove(currentUser(req).id, uuidParam(req, 'productId')));
}
