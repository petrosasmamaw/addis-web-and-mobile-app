# Electro Market web app

React, Vite and TypeScript, with Redux Toolkit (RTK Query), Tailwind CSS and React Router. It contains the customer site, the shop and electrician dashboards, and the super admin panel.

## Setup

```bash
npm ci
cp .env.example .env
npm run dev            # http://localhost:5173 (the API must be running on :5000)
```

| Variable | Example | Notes |
|---|---|---|
| `VITE_API_URL` | `http://localhost:5000/api/v1` | Required; baked in at build time |
| `VITE_APP_NAME` | `Electro Market` | |
| `VITE_DEFAULT_CURRENCY` | `ETB` | |

## Scripts

| Script | What it does |
|---|---|
| `dev` | Vite dev server |
| `build` | Type-check, then production build to `dist/` |
| `preview` | Serve `dist/` locally |
| `lint` / `typecheck` / `format` | ESLint / tsc / Prettier |

The UI kit gallery at `/_ui` exists in dev only and is not in the production bundle.

## Deploy

Run `VITE_API_URL=https://<api-host>/api/v1 npm run build`, then publish `dist/` on any static host with an SPA fallback that sends all paths to `/index.html`. Add the site's origin to the API's `CLIENT_URLS`. If the API is on a different site, see the cookie notes in the root README.
