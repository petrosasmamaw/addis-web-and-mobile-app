import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import { adminCategoriesRouter } from '../categories/routes.js';
import { adminSkillsRouter } from '../skills/routes.js';
import { adminBillingRouter } from '../billing/routes.js';
import * as c from './controller.js';

/** Mounted at /admin. Every route: logged in + super_admin. */
export const adminRouter = Router();
adminRouter.use(requireAuth, requireRole('super_admin'));

adminRouter.get('/dashboard', c.dashboard);

adminRouter.get('/shops', c.listShops);
adminRouter.post('/shops', c.createShop);
adminRouter.get('/shops/stats', c.shopsSummary);
adminRouter.get('/shops/:id', c.getShop);
adminRouter.get('/shops/:id/products', c.listShopProducts);
adminRouter.post('/shops/:id/:action', c.shopApproval);

adminRouter.get('/electricians', c.listElectricians);
adminRouter.post('/electricians', c.createElectrician);
adminRouter.get('/electricians/stats', c.electriciansSummary);
adminRouter.get('/electricians/:id', c.getElectrician);
adminRouter.post('/electricians/:id/:action', c.electricianApproval);

adminRouter.get('/products', c.listProducts);
adminRouter.post('/products/:id/hide', c.hideProduct);
adminRouter.post('/products/:id/unhide', c.unhideProduct);

adminRouter.get('/users', c.listUsers);
adminRouter.patch('/users/:id/active', c.setUserActive);

adminRouter.use('/categories', adminCategoriesRouter);
adminRouter.use('/skills', adminSkillsRouter);
adminRouter.use('/billing', adminBillingRouter);

adminRouter.get('/audit-logs', c.listAudit);
