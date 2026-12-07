import type { Request, Response } from 'express';
import { currentUser } from '../../middleware/auth.js';
import { body, query, uuidParam } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { created, ok } from '../../utils/response.js';
import { reasonBody } from '../../utils/schemas.js';
import * as s from './schema.js';
import * as service from './service.js';

export async function dashboard(_req: Request, res: Response) {
  ok(res, await service.dashboard());
}

/** POST /admin/(shops|electricians)/:id/:action */
function approvalHandler(kind: 'shop' | 'electrician') {
  return async (req: Request, res: Response) => {
    const id = uuidParam(req);
    const parsed = s.approvalActionParam.safeParse(req.params.action);
    if (!parsed.success) throw AppError.notFound('Route');
    const action = parsed.data;
    const reason = service.TRANSITIONS[action].needsReason ? body(req, reasonBody).reason : null;
    ok(res, await service.changeApproval(kind, id, action, currentUser(req).id, reason));
  };
}

export const shopApproval = approvalHandler('shop');
export const electricianApproval = approvalHandler('electrician');

export async function listShops(req: Request, res: Response) {
  const r = await service.listShops(query(req, s.approvalListQuery));
  ok(res, r.items, r.meta);
}

export async function getShop(req: Request, res: Response) {
  ok(res, await service.getShop(uuidParam(req)));
}

export async function listShopProducts(req: Request, res: Response) {
  const r = await service.listShopProducts(uuidParam(req), query(req, s.shopProductsQuery));
  ok(res, r.items, r.meta);
}

export async function listElectricians(req: Request, res: Response) {
  const r = await service.listElectricians(query(req, s.approvalListQuery));
  ok(res, r.items, r.meta);
}

export async function getElectrician(req: Request, res: Response) {
  ok(res, await service.getElectrician(uuidParam(req)));
}

export async function listProducts(req: Request, res: Response) {
  const r = await service.listProducts(query(req, s.productsListQuery));
  ok(res, r.items, r.meta);
}

export async function hideProduct(req: Request, res: Response) {
  const id = uuidParam(req);
  ok(res, await service.hideProduct(id, currentUser(req).id, body(req, reasonBody).reason));
}

export async function unhideProduct(req: Request, res: Response) {
  ok(res, await service.unhideProduct(uuidParam(req), currentUser(req).id));
}

export async function listUsers(req: Request, res: Response) {
  const r = await service.listUsers(query(req, s.usersListQuery));
  ok(res, r.items, r.meta);
}

export async function setUserActive(req: Request, res: Response) {
  const id = uuidParam(req);
  const { isActive } = body(req, s.setActiveSchema);
  ok(res, await service.setUserActive(id, isActive, currentUser(req).id));
}

export async function listAudit(req: Request, res: Response) {
  const r = await service.listAudit(query(req, s.auditListQuery));
  ok(res, r.items, r.meta);
}

export async function shopsSummary(_req: Request, res: Response) {
  ok(res, await service.shopsSummary());
}
export async function electriciansSummary(_req: Request, res: Response) {
  ok(res, await service.electriciansSummary());
}
export async function createShop(req: Request, res: Response) {
  created(res, await service.createShop(body(req, s.createShopSchema), currentUser(req).id));
}
export async function createElectrician(req: Request, res: Response) {
  created(res, await service.createElectrician(body(req, s.createElectricianSchema), currentUser(req).id));
}
