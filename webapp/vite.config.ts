import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig, loadEnv } from 'vite';

const LEGACY_API_HOST = 'electro-market-api.onrender.com';
const LIVE_API_HOST = 'addis-web-and-mobile-app.onrender.com';

function normalizeApiUrl(url: string) {
  return url.replaceAll(LEGACY_API_HOST, LIVE_API_HOST).replace(/\/$/, '');
}

export default defineConfig(({ mode }) => {
  const loaded = loadEnv(mode, process.cwd(), '');
  const apiUrl = normalizeApiUrl(loaded.VITE_API_URL || 'http://localhost:5000/api/v1');

  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: { port: 5173, strictPort: true },
    /** Bakes the corrected API host into production builds (Vercel may still have the old env var). */
    define: {
      'import.meta.env.VITE_API_URL': JSON.stringify(apiUrl),
    },
  };
});