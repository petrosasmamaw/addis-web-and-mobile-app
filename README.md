# Electro Market

Electrical goods marketplace for Ethiopia: **shops** list electrical items, **electricians** list their skills, **customers** browse and contact them. A **super admin** approves every shop and electrician before they go public.

Working name: `electro-market`. Rename freely.

## Stack

| Part | Tech |
|---|---|
| Backend | Node.js, Express, TypeScript, PostgreSQL (Neon), `pg` + SQL migrations, JWT, zod, Cloudinary (images) |
| Web app | React + Vite + TypeScript, Redux Toolkit (RTK Query), Tailwind CSS, React Router |
| Mobile | Flutter, Riverpod, dio, go_router, flutter_secure_storage |

## Roles

| Role | Registers via | Can do |
|---|---|---|
| `super_admin` | Seed script only (never public) | Approve/reject/suspend shops and electricians, view shop stats and items, hide products, manage categories and skills |
| `shop` | Public register, then waits for approval | After approval: create/edit/delete own products with images, see own stats |
| `electrician` | Public register, then waits for approval | After approval: add skills, bio, experience, portfolio |
| `customer` | Public register | Browse, search, filter, favorite, reveal contact details |

## Folder structure

```
electro-market/
├─ README.md
├─ docs/
│  ├─ 01-product-spec.md       what to build and why
│  ├─ 02-database.md           schema explained (SQL is in backend/db/migrations)
│  ├─ 03-api-contract.md       every endpoint, request/response shape
│  ├─ 04-ui-design-system.md   visual rules, tokens, page layouts
│  ├─ 05-agent-build-plan.md   7 phases, each with an exit gate
│  └─ DECISIONS.md             one line per decision the specs left open
├─ backend/
│  ├─ .env / .env.example      demo keys, replace before use
│  ├─ db/migrations/001_init.sql
│  ├─ db/seeds/                categories, skills, super admin
│  └─ src/
│     ├─ config/  db/  middleware/  utils/  types/
│     └─ modules/<name>/       routes → controller → service → repository (+ schema.ts)
│        auth users shops electricians products categories skills
│        favorites admin uploads analytics
├─ webapp/
│  ├─ .env / .env.example
│  └─ src/
│     ├─ app/                  store, providers
│     ├─ routes/               router + guards
│     ├─ components/ui/        presentational primitives only, zero logic
│     ├─ components/layout/    shells: public, dashboard, admin
│     ├─ features/<name>/      api.ts, slice.ts, hooks.ts, components/, pages/
│     ├─ lib/  styles/
└─ mobile/
   ├─ .env / .env.example
   └─ lib/
      ├─ core/                 config, network, storage, theme, router, widgets
      └─ features/<name>/      data/ domain/ presentation/
```

## Decisions made (change any of these)

1. **No cart or payment in v1.** This is a catalog + contact marketplace: the customer finds an item, taps "Show contact", and calls or messages the shop on Telegram. This fits how local electrical shops sell. Orders and online payment are listed as v2 in `01-product-spec.md`.
2. **Login uses phone + password.** Email is optional. Phone is the unique identifier.
3. **Browsing is public. Contact details need login.** Phone, Telegram and address are never in public API payloads; they come from a separate authenticated "reveal" endpoint, which also counts as a contact click for shop stats.
4. **Electrician skill edits go live immediately** after approval. The super admin can suspend at any time.
5. **Products publish immediately** once the shop is approved. The super admin can hide any product.
6. **Currency is ETB.**
7. **Super admin panel is web only.** Mobile covers customer, shop and electrician flows.

## Requirements

| Tool | Version | Used by |
|---|---|---|
| Node.js | 22.9+ (for `--env-file-if-exists`) | backend, webapp |
| npm | 10+ | backend, webapp |
| Flutter | 3.38+ (Dart 3.10+) with Android SDK or Xcode | mobile |
| Docker | optional, only to build the API image | backend deploy |

No local Postgres or Docker is needed for development: `npm run db:local` starts an embedded Postgres from npm.

## Quick start (fresh clone)

```bash
# 1. Install
npm --prefix backend ci
npm --prefix webapp ci
(cd mobile && flutter pub get)

# 2. Environment files (defaults work for local dev)
cp backend/.env.example backend/.env      # set SEED_ADMIN_* before seeding
cp webapp/.env.example  webapp/.env
cp mobile/.env.example  mobile/.env       # required: bundled as a Flutter asset

# 3. Database (keep this terminal open: Postgres on localhost:5433)
npm run db:local

# 4. In a second terminal: schema + seed data (admin, categories, skills)
npm run migrate
npm run seed:all

# 5. Run
npm run dev:api            # http://localhost:5000  (health: /health)
npm run dev:web            # http://localhost:5173
npm run dev:mobile         # http://localhost:8080/phone.html (opens Chrome, rebuilds + reloads on change)
cd mobile && flutter run   # Android emulator reaches the API at 10.0.2.2:5000
```

Per-app details: [backend/README.md](backend/README.md), [webapp/README.md](webapp/README.md), [mobile/README.md](mobile/README.md).

## First super admin

The super admin is never created through the public API. Set these in `backend/.env` (or the host's env), then run the seed:

```bash
SEED_ADMIN_NAME="Site Admin"
SEED_ADMIN_PHONE=0911000000     # Ethiopian mobile, stored as +251...
SEED_ADMIN_PASSWORD=<8+ chars, letters and digits>

npm --prefix backend run seed:admin          # dev (tsx)
npm --prefix backend run seed:prod admin     # production build (node dist/)
```

The seed is idempotent: running it again does not create a second admin. Log in on the web app with that phone and password, change the password from the account page, then remove `SEED_ADMIN_PASSWORD` from the host env.

## Tests and checks

| What | Command |
|---|---|
| Backend: all tests (unit, API, end-to-end loop) | `npm --prefix backend test` |
| Backend: end-to-end loop only | `npm --prefix backend test -- tests/e2e.test.ts` |
| Backend: types | `npm --prefix backend run typecheck` |
| Webapp: lint and production build | `npm --prefix webapp run lint && npm --prefix webapp run build` |
| Mobile: analyze, unit and widget tests | `cd mobile && flutter analyze && flutter test` |
| Mobile: on-device flows | see [mobile/README.md](mobile/README.md) |
| Backend and webapp in one go | `npm run check` |

Backend tests start their own throwaway Postgres on port 5434, so nothing touches your dev database. CI runs all of the above plus the Docker build: [.github/workflows/ci.yml](.github/workflows/ci.yml).

## Deploy

| Part | Where | Notes |
|---|---|---|
| Database | **Neon** (PostgreSQL) | Create a project and copy the **pooled** connection string with `?sslmode=require` into `DATABASE_URL`. |
| Images | **Cloudinary** | Dashboard → API keys → `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`. |
| API | Any container or Node host (Render, Railway, Fly.io, a VPS) | Build `backend/Dockerfile`. Set every variable from `backend/.env.example` as a host secret (there is no `.env` in the image). **Release step:** run `npm run migrate:prod` before each new version takes traffic. Health check: `GET /health`. |
| Web app | Any static host (Netlify, Vercel, Cloudflare Pages, S3 + CDN) | Run `npm run build` with `VITE_API_URL=https://<api-host>/api/v1` and publish `webapp/dist`. Add an SPA fallback that sends every path to `/index.html`. |
| Mobile | Play Store / App Store | Set `API_BASE_URL` in `mobile/.env` to the HTTPS API, then run `flutter build appbundle` (Android) or `flutter build ipa` (iOS). See [mobile/README.md](mobile/README.md). |

**Production settings checklist (API):**

- `NODE_ENV=production`: error responses never include messages or stack traces. Details go to the log, tagged with the request ID.
- `CLIENT_URLS`: the exact web origins, comma-separated (e.g. `https://electromarket.et`). CORS refuses every other origin.
- Cookies: if web and API share a site (`electromarket.et` and `api.electromarket.et`), use `COOKIE_SECURE=true` and `COOKIE_SAMESITE=lax`. If they are on **different sites** (e.g. `*.netlify.app` and `*.onrender.com`), the refresh cookie is cross-site and needs `COOKIE_SECURE=true` and `COOKIE_SAMESITE=none`. The API refuses to start with `none` unless `Secure` is also set.
- Generate new random `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values (64 random bytes each, hex-encoded).
- The API trusts **one** proxy hop (`trust proxy = 1`), so rate limits see the real client IP behind the host's load balancer. If there are more hops, change this in `backend/src/app.ts`.

## Build history

The project was built in 7 phases from [docs/05-agent-build-plan.md](docs/05-agent-build-plan.md), and each phase passed its exit gate. Decisions the specs did not settle are in [docs/DECISIONS.md](docs/DECISIONS.md).
