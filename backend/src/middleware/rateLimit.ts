import rateLimit, { ipKeyGenerator } from 'express-rate-limit';
import { config } from '../config/env.js';
import { fail } from '../utils/response.js';

function limiter(limit: number) {
  return rateLimit({
    windowMs: config.RATE_LIMIT_WINDOW_MS,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    skip: () => config.NODE_ENV === 'test',
    handler: (_req, res) => {
      fail(res, 429, 'RATE_LIMITED', 'Too many requests, try again later');
    },
  });
}

/** Every /api/v1 route. */
export const apiLimiter = limiter(config.RATE_LIMIT_MAX);

/** Login and register: much stricter, against password guessing. */
export const authLimiter = limiter(config.AUTH_RATE_LIMIT_MAX);

/** Refresh token rotation: tighter than generic API traffic. */
export const refreshLimiter = limiter(Math.min(config.AUTH_RATE_LIMIT_MAX * 2, 40));

/** Contact reveal: 60 per hour per logged-in user (runs after requireAuth). */
export const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  keyGenerator: (req) => `contact:${req.user?.id ?? ipKeyGenerator(req.ip ?? '')}`,
  skip: () => config.NODE_ENV === 'test',
  handler: (_req, res) => {
    fail(res, 429, 'RATE_LIMITED', 'Too many contact requests, try again later');
  },
});
