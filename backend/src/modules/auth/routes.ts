import { Router } from 'express';
import { requireAuth } from '../../middleware/auth.js';
import { authLimiter } from '../../middleware/rateLimit.js';
import * as c from './controller.js';

export const authRouter = Router();

authRouter.post('/register/customer', authLimiter, c.registerCustomer);
authRouter.post('/register/shop', authLimiter, c.registerShop);
authRouter.post('/register/electrician', authLimiter, c.registerElectrician);
authRouter.post('/login', authLimiter, c.login);
authRouter.post('/refresh', c.refresh);
authRouter.post('/logout', requireAuth, c.logout);
authRouter.get('/me', requireAuth, c.me);
authRouter.patch('/me', requireAuth, c.updateMe);
authRouter.patch('/password', requireAuth, c.changePassword);
