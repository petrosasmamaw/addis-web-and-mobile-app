import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import { query } from '../../middleware/validate.js';
import { ok } from '../../utils/response.js';
import { search } from './service.js';

const searchQuery = z.object({
  q: z.string('Search text is required').trim().min(1, 'Search text is required').max(100),
});

/** Mounted at /search. */
export const searchRouter = Router();
searchRouter.get('/', async (req: Request, res: Response) => {
  ok(res, await search(query(req, searchQuery).q));
});
