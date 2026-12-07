import { type Request, type Response, Router } from 'express';
import { currentUser, requireAuth } from '../../middleware/auth.js';
import { body, query, uuidParam } from '../../middleware/validate.js';
import { AppError } from '../../utils/AppError.js';
import { ok } from '../../utils/response.js';
import { reasonBody } from '../../utils/schemas.js';
import { fileOf, singleImage } from '../uploads/middleware.js';
import { paymentListQuery, settingsSchema, submitSchema } from './schema.js';
import * as service from './service.js';

function kindOf(req: Request): service.BillingKind {
  const role = currentUser(req).role;
  if (role === 'shop' || role === 'electrician') return role;
  throw AppError.forbidden();
}

/** Mounted at /billing: the shop owner's or electrician's own bill. */
export const billingRouter = Router();
billingRouter.use(requireAuth);
billingRouter.get('/me', async (req: Request, res: Response) => {
  ok(res, await service.myBilling(currentUser(req).id, kindOf(req)));
});
billingRouter.post('/me/payments', singleImage, async (req: Request, res: Response) => {
  const kind = kindOf(req);
  ok(res, await service.submitPayment(currentUser(req).id, kind, body(req, submitSchema), fileOf(req)), undefined, 201);
});

/** Mounted at /admin/billing (admin router already checks super_admin). */
export const adminBillingRouter = Router();
adminBillingRouter.get('/settings', async (_req: Request, res: Response) => {
  ok(res, await service.getSettings());
});
adminBillingRouter.put('/settings', async (req: Request, res: Response) => {
  ok(res, await service.updateSettings(currentUser(req).id, body(req, settingsSchema)));
});
adminBillingRouter.get('/payments', async (req: Request, res: Response) => {
  const r = await service.listPayments(query(req, paymentListQuery));
  ok(res, r.items, r.meta);
});
adminBillingRouter.post('/payments/:id/approve', async (req: Request, res: Response) => {
  await service.approvePayment(currentUser(req).id, uuidParam(req));
  ok(res, { ok: true });
});
adminBillingRouter.post('/payments/:id/reject', async (req: Request, res: Response) => {
  await service.rejectPayment(currentUser(req).id, uuidParam(req), body(req, reasonBody).reason);
  ok(res, { ok: true });
});
