import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { body, intParam } from '../../middleware/validate.js';
import { created, ok } from '../../utils/response.js';
import { fileOf } from '../uploads/middleware.js';
import { createCategorySchema, updateCategorySchema } from './schema.js';
import * as service from './service.js';

export async function tree(_req: Request, res: Response) {
  ok(res, await service.tree());
}

export async function adminList(_req: Request, res: Response) {
  ok(res, await service.listForAdmin());
}

export async function create(req: Request, res: Response) {
  created(res, await service.create(currentUser(req).id, body(req, createCategorySchema)));
}

export async function update(req: Request, res: Response) {
  ok(res, await service.update(currentUser(req).id, intParam(req), body(req, updateCategorySchema)));
}

export async function remove(req: Request, res: Response) {
  ok(res, await service.remove(currentUser(req).id, intParam(req)));
}

export async function setImage(req: Request, res: Response) {
  ok(res, await service.setImage(currentUser(req).id, intParam(req), fileOf(req)));
}

export async function clearImage(req: Request, res: Response) {
  ok(res, await service.clearImage(currentUser(req).id, intParam(req)));
}
