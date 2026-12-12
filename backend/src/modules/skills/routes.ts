import { Router } from 'express';
import { cachePublic } from '../../middleware/cacheControl.js';
import { singleImage } from '../uploads/middleware.js';
import * as c from './controller.js';

/** Mounted at /skills (public). */
export const skillsRouter = Router();
skillsRouter.get('/', cachePublic(300), c.listActive);

/** Mounted at /admin/skills, behind the admin router's super_admin guard. */
export const adminSkillsRouter = Router();
adminSkillsRouter.get('/', c.adminList);
adminSkillsRouter.post('/', c.create);
adminSkillsRouter.patch('/:id', c.update);
adminSkillsRouter.delete('/:id', c.remove);
adminSkillsRouter.put('/:id/image', singleImage, c.setImage);
adminSkillsRouter.delete('/:id/image', c.clearImage);
