import type { AuthUser } from './auth.js';

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by requireAuth (always) or optionalAuth (when a valid token was sent). */
    user?: AuthUser;
  }
}

export {};
