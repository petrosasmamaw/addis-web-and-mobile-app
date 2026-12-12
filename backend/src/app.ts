import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { Router } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import { config } from './config/env.js';
import { checkDb } from './db/pool.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { allowedBrowserOrigins } from './utils/corsOrigins.js';
import { adminRouter } from './modules/admin/routes.js';
import { authRouter } from './modules/auth/routes.js';
import { categoriesRouter } from './modules/categories/routes.js';
import { electricianRouter, electriciansRouter } from './modules/electricians/routes.js';
import { favoritesRouter } from './modules/favorites/routes.js';
import { productsRouter } from './modules/products/routes.js';
import { billingRouter } from './modules/billing/routes.js';
import { searchRouter } from './modules/search/routes.js';
import { shopRouter, shopsRouter } from './modules/shops/routes.js';
import { skillsRouter } from './modules/skills/routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  // Request ID: reuse a sane incoming one (from the proxy) or mint one; echoed back and logged.
  app.use((req, res, next) => {
    const incoming = req.get('x-request-id');
    const id = incoming && /^[\w.-]{1,100}$/.test(incoming) ? incoming : randomUUID();
    res.locals.requestId = id;
    res.setHeader('X-Request-Id', id);
    next();
  });
  // JSON-only API: lock the CSP down completely.
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: false,
        directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"], baseUri: ["'none'"], formAction: ["'none'"] },
      },
      crossOriginResourcePolicy: { policy: 'cross-origin' },
      hsts: config.NODE_ENV === 'production' ? { maxAge: 31_536_000, includeSubDomains: true } : false,
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    }),
  );
  const corsAllowList = allowedBrowserOrigins();
  app.use(
    cors({
      origin: (origin, cb) => cb(null, !origin || corsAllowList.has(origin)),
      credentials: true,
      methods: ['GET', 'HEAD', 'PUT', 'PATCH', 'POST', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Client', 'X-Request-Id'],
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  if (config.NODE_ENV !== 'test') {
    morgan.token('id', (_req, res) => String((res as express.Response).locals.requestId ?? '-'));
    app.use(
      morgan(
        config.NODE_ENV === 'production'
          ? ':id :remote-addr ":method :url" :status :res[content-length] - :response-time ms ":user-agent"'
          : ':id :method :url :status :response-time ms',
      ),
    );
  }

  app.get('/health', async (_req, res) => {
    const up = await checkDb();
    res.status(up ? 200 : 503).json({ status: 'ok', db: up ? 'up' : 'down' });
  });

  const api = Router();
  api.use(apiLimiter);
  api.use('/auth', authRouter);
  api.use('/categories', categoriesRouter);
  api.use('/skills', skillsRouter);
  api.use('/products', productsRouter);
  api.use('/shops', shopsRouter);
  api.use('/shop', shopRouter);
  api.use('/electricians', electriciansRouter);
  api.use('/electrician', electricianRouter);
  api.use('/favorites', favoritesRouter);
  api.use('/search', searchRouter);
  api.use('/billing', billingRouter);
  api.use('/admin', adminRouter);
  app.use(config.API_PREFIX, api);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
