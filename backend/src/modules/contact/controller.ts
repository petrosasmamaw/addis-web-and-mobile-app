import type { Request, Response } from 'express';
import { uuidParam } from '../../middleware/validate.js';
import { ok } from '../../utils/response.js';
import { viewerOf } from '../analytics/service.js';
import * as service from './service.js';

const modeOf = (req: Request): service.Mode =>
  req.path.endsWith('/click') ? 'click' : req.query.prefetch === '1' ? 'prefetch' : 'reveal';

export async function product(req: Request, res: Response) {
  ok(res, await service.forProduct(uuidParam(req), viewerOf(req), modeOf(req)));
}

export async function shop(req: Request, res: Response) {
  ok(res, await service.forShop(String(req.params.slug ?? '').slice(0, 200), viewerOf(req), modeOf(req)));
}

export async function electrician(req: Request, res: Response) {
  ok(res, await service.forElectrician(uuidParam(req), viewerOf(req), modeOf(req)));
}
