# Electro Market API (backend)

Express 5, TypeScript and PostgreSQL. API contract: [docs/03-api-contract.md](../docs/03-api-contract.md). Schema: [docs/02-database.md](../docs/02-database.md).

## Setup

```bash
npm ci
cp .env.example .env
npm run db:local        # embedded Postgres on :5433, keep it running
npm run migrate         # in another terminal
npm run seed:all        # super admin (from SEED_ADMIN_*), categories, skills
npm run dev             # http://localhost:5000, reloads on change
```

## Scripts

| Script | What it does |
|---|---|
| `dev` | Runs from source and reloads on change (`tsx watch`) |
| `build` / `start` | Compiles to `dist/` / runs the compiled server (reads `.env` if present) |
| `typecheck` | `tsc --noEmit` |
| `test` | Vitest unit, API and end-to-end tests, on a throwaway Postgres (:5434) |
| `db:local` | Embedded Postgres for development (override with `LOCAL_PG_PORT`, default 5433, and `LOCAL_PG_DIR`) |
| `migrate` / `migrate:prod` | Applies pending SQL migrations from `db/migrations` (from source / compiled) |
| `seed:admin`, `seed:categories`, `seed:skills`, `seed:all` | Idempotent seeds; `seed:prod <kind>` runs them from the compiled build |

## Environment variables

| Variable | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | `production` hides error details |
| `PORT` | `5000` | |
| `API_PREFIX` | `/api/v1` | |
| `CLIENT_URLS` | required | Comma-separated CORS allow-list of web origins |
| `DATABASE_URL` | required | Neon pooled URL with `?sslmode=require` in production |
| `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` | required | 32+ chars each, and different from each other |
| `JWT_ACCESS_EXPIRES_IN` / `JWT_REFRESH_EXPIRES_IN` | `15m` / `30d` | A number plus `s`, `m`, `h` or `d` |
| `REFRESH_COOKIE_NAME` | `em_refresh` | httpOnly, path `/api/v1/auth` |
| `COOKIE_SECURE` | `false` | `true` in production (HTTPS) |
| `COOKIE_SAMESITE` | `lax` | `none` when web and API are on different sites (requires `COOKIE_SECURE=true`) |
| `BCRYPT_ROUNDS` | `12` | 4–15 |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | `900000` / `300` | Whole API, per IP |
| `AUTH_RATE_LIMIT_MAX` | `20` | Login and register attempts per window |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | required | Placeholder values work until an image is uploaded |
| `CLOUDINARY_FOLDER` | `electro-market` | |
| `MAX_IMAGE_SIZE_MB` / `MAX_IMAGES_PER_PRODUCT` | `5` / `8` | JPEG, PNG and WebP only, checked by magic bytes |
| `SEED_ADMIN_NAME`, `SEED_ADMIN_PHONE`, `SEED_ADMIN_PASSWORD` | | Used only by `seed:admin` |

## Security settings

- helmet with a locked-down CSP (`default-src 'none'`), since the API serves only JSON.
- CORS allow-list from `CLIENT_URLS`.
- `express.json` body limit of 100 kB.
- Rate limits: global, auth, and contact reveal.
- `trust proxy = 1`.
- An `X-Request-Id` on every response and log line.
- List `limit` capped at 50.
- Upload limits on size, count and type.
- No error details or stack traces in production responses.

## Docker

```bash
docker build -t electro-market-api .
docker run --rm --env-file .env electro-market-api npm run migrate:prod   # release step
docker run -d -p 5050:5050 --env-file .env electro-market-api
curl http://localhost:5050/health      # {"status":"ok","db":"up"}
```

The image is a multi-stage build on `node:22-alpine`. The runtime image has production dependencies only and runs as the non-root `node` user. Inside Docker, `localhost` in `DATABASE_URL` means the container itself, so use the Neon URL or `host.docker.internal`.
