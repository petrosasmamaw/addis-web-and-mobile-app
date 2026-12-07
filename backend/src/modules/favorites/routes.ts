import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { requireRole } from '../../middleware/requireRole.js';
import * as c from './controller.js';

/** Mounted at /favorites. Every role except super_admin. */
export const favoritesRouter = Router();
favoritesRouter.use(requireAuth, requireRole('customer', 'shop', 'electrician'));
favoritesRouter.get('/', c.list);
favoritesRouter.put('/:productId', c.add);
favoritesRouter.delete('/:productId', c.remove);
