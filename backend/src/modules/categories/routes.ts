import { Router } from 'express';
import { cachePublic } from '../../middleware/cacheControl.js';
import { singleImage } from '../uploads/middleware.js';
import * as c from './controller.js';

/** Mounted at /categories (public). */
export const categoriesRouter = Router();
categoriesRouter.get('/', cachePublic(300), c.tree);

/** Mounted at /admin/categories, behind the admin router's super_admin guard. */
export const adminCategoriesRouter = Router();
adminCategoriesRouter.get('/', c.adminList);
adminCategoriesRouter.post('/', c.create);
adminCategoriesRouter.patch('/:id', c.update);
adminCategoriesRouter.delete('/:id', c.remove);
adminCategoriesRouter.put('/:id/image', singleImage, c.setImage);
adminCategoriesRouter.delete('/:id/image', c.clearImage);
