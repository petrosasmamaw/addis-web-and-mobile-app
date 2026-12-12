import type { NextFunction, Request, Response } from 'express';

export function cachePublic(maxAgeSeconds: number) {
  const swr = Math.min(maxAgeSeconds * 2, 3600);
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('Cache-Control', `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${swr}`);
    next();
  };
}

export function cachePrivateNoStore(_req: Request, res: Response, next: NextFunction) {
  res.setHeader('Cache-Control', 'private, no-store');
  next();
}