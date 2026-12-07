import { Router } from 'express';
import { optionalAuth, requireAuth } from '../../middleware/auth.js';
import { contactLimiter } from '../../middleware/rateLimit.js';
import { requireRole } from '../../middleware/requireRole.js';
import * as contact from '../contact/controller.js';
import { imageArray, singleImage } from '../uploads/middleware.js';
import { requirePaid } from '../billing/service.js';
import * as c from './controller.js';

/** Mounted at /electricians (public). */
export const electriciansRouter = Router();
electriciansRouter.get('/', c.list);
electriciansRouter.get('/:id', optionalAuth, c.detail);
electriciansRouter.post('/:id/contact', optionalAuth, contactLimiter, contact.electrician);
electriciansRouter.post('/:id/contact/click', optionalAuth, contact.electrician);

/** Mounted at /electrician: the logged-in electrician's own profile. */
export const electricianRouter = Router();
electricianRouter.use(requireAuth, requireRole('electrician'), requirePaid('electrician'));
electricianRouter.get('/me', c.me);
electricianRouter.patch('/me', c.updateMe);
electricianRouter.post('/me/avatar', singleImage, c.avatar);
electricianRouter.post('/me/portfolio', imageArray(10), c.addPortfolio);
electricianRouter.delete('/me/portfolio/*publicId', c.deletePortfolio);
