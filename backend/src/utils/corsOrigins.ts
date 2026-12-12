import { config } from '../config/env.js';

const DEV_ORIGINS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
];

export function allowedBrowserOrigins(): Set<string> {
  const origins = new Set(config.CLIENT_URLS);
  if (config.NODE_ENV === 'development') {
    for (const o of DEV_ORIGINS) origins.add(o);
  }
  return origins;
}