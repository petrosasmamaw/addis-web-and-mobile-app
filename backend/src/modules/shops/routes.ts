import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { contactLimiter } from '../../middleware/rateLimit.js';
import { requireRole } from '../../middleware/requireRole.js';
import * as contact from '../contact/controller.js';
import { shopProductsRouter } from '../products/routes.js';
import { singleImage } from '../uploads/middleware.js';
import { requirePaid } from '../billing/service.js';
import * as c from './controller.js';

/** Mounted at /shops (public). */
export const shopsRouter = Router();
shopsRouter.get('/:slug', optionalAuth, c.detail);
shopsRouter.get('/:slug/products', c.products);
shopsRouter.post('/:slug/contact', optionalAuth, contactLimiter, contact.shop);
shopsRouter.post('/:slug/contact/click', optionalAuth, contact.shop);

/** Mounted at /shop: the logged-in shop owner's own shop. */
export const shopRouter = Router();
shopRouter.use(requireAuth, requireRole('shop'), requirePaid('shop'));
shopRouter.get('/me', c.me);
shopRouter.patch('/me', c.updateMe);
shopRouter.post('/me/logo', singleImage, c.logo);
shopRouter.post('/me/cover', singleImage, c.cover);
shopRouter.get('/stats', c.stats);
shopRouter.use('/products', shopProductsRouter);
