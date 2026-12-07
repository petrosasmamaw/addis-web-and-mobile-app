import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { contactLimiter } from '../../middleware/rateLimit.js';
import { requireApproved } from '../../middleware/requireApproved.js';
import { config } from '../../config/env.js';
import * as contact from '../contact/controller.js';
import { imageArray } from '../uploads/middleware.js';
import * as c from './controller.js';

/** Mounted at /products (public). Fixed paths come before /:idOrSlug. */
export const productsRouter = Router();
productsRouter.get('/', c.list);
productsRouter.get('/brands', c.brands);
productsRouter.get('/:id/related', c.related);
productsRouter.post('/:id/contact', optionalAuth, contactLimiter, contact.product);
productsRouter.post('/:id/contact/click', optionalAuth, contact.product);
productsRouter.get('/:idOrSlug', optionalAuth, c.detail);

/** Mounted at /shop/products, behind requireAuth + requireRole('shop'). Every change needs an approved shop. */
export const shopProductsRouter = Router();
const approved = requireApproved('shop');
shopProductsRouter.get('/', c.listOwn);
shopProductsRouter.post('/', approved, c.create);
shopProductsRouter.get('/:id', c.getOwn);
shopProductsRouter.patch('/:id', approved, c.update);
shopProductsRouter.delete('/:id', approved, c.remove);
// Approval is checked before multer, so a pending shop's files are never even parsed.
shopProductsRouter.post('/:id/images', approved, imageArray(config.MAX_IMAGES_PER_PRODUCT), c.addImages);
shopProductsRouter.patch('/:id/images/order', approved, c.reorderImages);
shopProductsRouter.delete('/:id/images/:imageId', approved, c.deleteImage);
