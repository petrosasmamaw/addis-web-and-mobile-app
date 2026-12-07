# 05 · Agent Build Plan (7 phases)

Hand this file to the coding agent with the rest of `docs/`. Work **one phase at a time**. A phase is done only when every item in its **Exit gate** has been run and passed, and the output has been shown. Do not start the next phase before that.

| # | Phase | Apps touched | Replaces old phases |
|---|---|---|---|
| 1 | Foundation: scaffolding, database, test harness | all three | 0 + DB part of 1 |
| 2 | Backend: auth, roles, admin approvals | backend | 1 + 2 |
| 3 | Backend: shops, products, images, public catalog, contact, favorites, electricians | backend | 3 + 4 |
| 4 | Webapp: design system, shells, public pages, auth | webapp | 5 + 6 |
| 5 | Webapp: shop, electrician and super admin dashboards | webapp | 7 + 8 |
| 6 | Mobile app | mobile | 9 |
| 7 | Hardening, end-to-end test, handoff | all three | 10 |

The backend is finished and tested (phases 1–3) before any UI is built against it, so the web and mobile phases never wait on a changing API.

---

## Master brief (paste at the start of every session)

> You are building **Electro Market**, a marketplace for electrical goods and electricians, as three apps in one repo: `backend/`, `webapp/`, `mobile/`. Read `README.md` and every file in `docs/` first, including `docs/DECISIONS.md`. Follow them exactly. Where something is not specified, choose the conventional, simplest option and add one line to `docs/DECISIONS.md`.
>
> Rules:
> 1. Scope each change to the files the current phase names. Do not refactor unrelated files.
> 2. Strictly separate UI from logic: UI components get props only; API and state code lives in hooks, slices, services, providers, repositories.
> 3. Never hardcode secrets. Read config from `.env` through one validated config module per app.
> 4. Every backend input is validated with zod; every SQL query is parameterized. No string-built SQL with user input.
> 5. Match `docs/03-api-contract.md` paths and response shapes exactly. If the contract must change, update the doc in the same change.
> 6. Follow `docs/04-ui-design-system.md` for every screen. Run its §7 checklist before calling a screen done.
> 7. Every user-facing string goes through the i18n layer (`t('key')`), English only for now, so Amharic can be added later.
> 8. TypeScript strict mode on backend and webapp. No `any` unless a comment says why.
> 9. Never edit an applied migration. Add a new numbered file.
> 10. After each phase, run its Exit gate, fix what fails, and report the exact commands and their results. Never say something works without running it.

---

## Phase 1 · Foundation

**Goal**: three apps that start, a database that migrates and seeds, and a test runner that can hit the API against a real database.

**Files**: root `package.json`; `backend/{package.json,tsconfig.json,vitest.config.ts}`, `backend/scripts/localDb.ts`, `backend/src/{app.ts,server.ts}`, `backend/src/config/env.ts`, `backend/src/db/{pool.ts,migrator.ts,tx.ts,seeds.ts}`, `backend/src/scripts/{migrate.ts,seed.ts}`, `backend/src/utils/{AppError.ts,asyncHandler.ts,response.ts,slug.ts,phone.ts}`, `backend/src/middleware/{errorHandler.ts,notFound.ts}`, `backend/db/migrations/002_fixes.sql`, `backend/tests/{globalSetup.ts,testEnv.ts,foundation.test.ts}`; `webapp/` (Vite React TS); `mobile/` (`flutter create`); `docs/DECISIONS.md`.

Tasks:
- **Local database**: `npm run db:local` runs a real Postgres from `node_modules` (`embedded-postgres`, port 5433, data in `%LOCALAPPDATA%/electro-market/pgdata`, outside the repo because OneDrive breaks Postgres fsync), so no Docker or Postgres install is needed. Tests start their own throwaway instance on port 5434. Neon is the hosted target; the same code works with both (`sslmode=require` in the URL turns SSL on).
- **Backend packages**: express, typescript, tsx, pg, zod, jsonwebtoken, bcryptjs, helmet, cors, express-rate-limit, cookie-parser, multer, cloudinary, morgan, dotenv, file-type (magic bytes), slugify. Dev: vitest, supertest, @types/*.
- **Scripts**: `dev, build, start, typecheck, test, migrate, seed:admin, seed:categories, seed:skills, seed:all`.
- `config/env.ts`: parse `process.env` with zod, exit with a readable message on invalid values, export a typed `config`.
- Response helpers `ok(res, data, meta?)` and the error envelope from the contract. `AppError(code, message, status, details?)`, async wrapper, 404 handler, central error handler (maps zod errors to `VALIDATION_ERROR` 422, Postgres unique violation `23505` to `CONFLICT` 409, unknown errors to `INTERNAL` 500 without leaking stack traces in production).
- **DB**: `pg` Pool, `tx(fn)` transaction helper, migration runner that applies `db/migrations/*.sql` in order inside a transaction each and records them in `schema_migrations`.
- **Migration `002_fixes.sql`** (gaps found in the docs, see `DECISIONS.md`):
  - `shops.city varchar(80)` (registration and filters use shop city; `001` has no column for it) + index.
  - `analytics_events.ip_hash varchar(64)` so guest views can be debounced per IP.
  - Index `analytics_events (type, target_id, viewer_id, created_at DESC)` for the debounce check.
  - Index `products (shop_id, status)` and `products (category_id, status, created_at DESC)` for the public list.
  - Index `favorites (user_id, created_at DESC)`.
- **Seeds**: idempotent `seed:admin`, `seed:categories`, `seed:skills` per `db/seeds/README.md`. Slugs generated with one shared `slugify` util.
- `GET /health` → `{ status: "ok", db: "up" | "down" }` (runs `select 1`).
- **Test harness**: Vitest + supertest; `tests/globalSetup.ts` starts a fresh embedded Postgres, runs migrations, seeds categories and skills, and stops it afterwards. Tests: `/health` returns `db: "up"`, error envelope, migrations idempotent, seeds idempotent, phone and slug utils.
- **Webapp**: Vite + React + TS strict, Tailwind with every token from design system §2 (colors, font sizes, radius 8/12, shadow), Inter loaded, Redux Toolkit + RTK Query, React Router, lucide-react, react-hook-form + zod, recharts, i18next + react-i18next with `src/i18n/en.json`. ESLint + Prettier. `src/lib/env.ts` validates `VITE_*` vars.
- **Mobile**: `flutter create --org et.electromarket mobile` (keep the existing `lib/` folders), add `flutter_riverpod, dio, go_router, flutter_secure_storage, flutter_dotenv, cached_network_image, url_launcher, image_picker, shimmer, intl, flutter_localizations`. Register `.env` as an asset. `core/config/env.dart` reads and checks it.
- **Root**: `package.json` scripts `dev:api`, `dev:web`, `test:api`; `docs/DECISIONS.md` created with the decisions already listed at the bottom of this file.

**Exit gate** (run and show output):
1. `npm run db:local` then `npm run migrate` on an empty DB applies `001` and `002`; running it again applies nothing.
2. `npm run seed:all` twice: second run creates nothing, no errors.
3. `npm run dev` (backend) → `curl localhost:5050/health` returns `{"status":"ok","db":"up"}`.
4. `npm run typecheck` and `npm test` pass in backend.
5. `npm run dev` in webapp renders an empty shell with Inter; `npm run build` and `npm run lint` pass.
6. `flutter analyze` clean; `flutter run` shows a blank app.
7. Starting the backend with `DATABASE_URL` removed exits with a clear config error.

---

## Phase 2 · Backend: auth, roles, admin approvals

**Goal**: every account type can register and log in; the super admin can approve, reject, suspend and manage the catalog lists; every rule is covered by a test.

**Files**: `backend/src/modules/{auth,users,admin,categories,skills}/*`, `backend/src/middleware/{auth,requireRole,requireApproved,validate,rateLimit}.ts`, `backend/src/utils/{phone,tokens,audit,slug}.ts`, `backend/tests/{auth,admin}.test.ts`.

Module layout (every module): `routes.ts → controller.ts → service.ts → repository.ts` + `schema.ts` (zod). Controllers never touch SQL; repositories never touch `req`/`res`.

Tasks:
- **Phone util**: accept `09XXXXXXXX`, `07XXXXXXXX`, `9XXXXXXXX`, `+2519XXXXXXXX`, `2519XXXXXXXX` (and the `7` equivalents for Safaricom); store `+2519XXXXXXXX` / `+2517XXXXXXXX`; reject anything else. Unit tests for each form.
- **Auth endpoints** exactly per contract. Registration for customer/shop/electrician creates user + shop/profile in one transaction. Zod schemas use `.strict()` so an extra `role` field is rejected, and the role is always set by the route, never by the body.
- Register and login both return `{ user, accessToken }`, set the refresh cookie (httpOnly, `SameSite=Lax`, `Secure` from `COOKIE_SECURE`, path `/api/v1/auth`), and also return `refreshToken` in the body when `X-Client: mobile` is sent.
- **Tokens**: access JWT `{ sub, role }` 15 min; refresh token = 64 random bytes, store sha256, rotate on every refresh, revoke old. If a revoked token is reused, revoke every token of that user and return 401.
- `last_login_at` updated on login. Inactive users (`is_active = false`) cannot log in or refresh.
- **Middlewares**: `requireAuth` (also loads `is_active`), `optionalAuth` (for public routes that show `isFavorite`), `requireRole(...roles)`, `requireApproved('shop' | 'electrician')` returning `ACCOUNT_PENDING` for pending/rejected and `ACCOUNT_SUSPENDED` for suspended.
- **Rate limits**: global `RATE_LIMIT_*`; auth routes `AUTH_RATE_LIMIT_MAX`; error body uses the `RATE_LIMITED` envelope.
- **Public lists**: `GET /categories` (tree, active only, sorted) and `GET /skills`.
- **Admin** (every route `requireRole('super_admin')`): dashboard, shops and electricians list/detail/approve/reject/suspend/reinstate with the allowed transitions from `02-database.md` only (an invalid transition returns `CONFLICT`), reason required for reject and suspend, users list and active toggle (cannot deactivate self, deactivating revokes that user's refresh tokens), categories and skills CRUD (DELETE deactivates when products/electricians still reference it, otherwise deletes), audit log list.
- **Audit**: `audit(client, { actorId, action, entity, entityId, meta })` written with the same transaction client as the action.
- `GET /admin/shops/:id` stats and `/admin/products*` can return empty data now; Phase 3 fills them.

**Exit gate** (all as Vitest tests, plus show `npm test` output):
1. Migrate a clean DB, seed admin, register a customer, a shop and an electrician, log in as each, `GET /auth/me` returns the right summary with `status: "pending"` for shop and electrician.
2. Refresh returns a new token; using the old token again returns 401 and revokes the new one too.
3. Registering with `"role": "super_admin"` in the body returns 422 and no user is created.
4. A customer calling any `/admin/*` route gets 403 `FORBIDDEN`; no token gets 401.
5. Admin approves a pending shop → status `approved`, `reviewed_by` set, one `audit_logs` row. Reject without reason → 422. Approve an already approved shop → 409.
6. A deactivated user cannot log in.
7. Phone `0911223344` and `+251911223344` are treated as the same account (second registration → 409).

---

## Phase 3 · Backend: shops, products, images, public catalog, contact, favorites, electricians

**Goal**: the complete API. After this phase, the contract in `03-api-contract.md` is fully implemented and tested.

**Files**: `backend/src/modules/{shops,products,uploads,electricians,favorites,search,analytics}/*`, `admin` stats additions, `backend/tests/{shop,catalog,contact,electrician}.test.ts`.

Tasks:
- **Visibility**: one exported SQL fragment `PUBLIC_PRODUCT_WHERE` (`p.status = 'published' AND s.status = 'approved' AND u.is_active`) and `PUBLIC_ELECTRICIAN_WHERE`. Every public query uses them; no public query is written without them.
- **Uploads**: multer memory storage, size limit `MAX_IMAGE_SIZE_MB`, verify type with magic bytes (`file-type`), upload to Cloudinary folder `${CLOUDINARY_FOLDER}/products|shops|electricians`, return `{ url, publicId }`. Uploader is an interface so tests use a fake uploader (no Cloudinary calls in tests).
- **Shop self-service**: `/shop/me` GET/PATCH (PATCH on a rejected shop sets it back to `pending` and clears the reason), logo and cover upload.
- **Products (shop)**: CRUD under `/shop/products` with `requireApproved('shop')` on every mutation. Unique slug (`title-xxxx` with a short random suffix on conflict). `specs` max 20 keys, keys ≤ 60 chars, values ≤ 200 chars. A shop can only see/touch its own products (another shop's id → 404). Cannot set `published` when `hidden`. Hard delete removes images from Cloudinary after the DB transaction commits.
- **Images**: add (enforce `MAX_IMAGES_PER_PRODUCT` counting existing ones), reorder with `coverId` (exactly one primary, done in one transaction: unset all, then set one), delete (if the primary is deleted, the next by position becomes primary).
- **Public catalog**: `GET /products` with every filter and sort in the contract; `category` includes its children; `q` uses full-text + trigram per `02-database.md`; `limit` capped at 50. `GET /products/brands`, `GET /products/:idOrSlug` (register `brands` and `search` routes before `:idOrSlug`), `GET /products/:id/related`, `GET /shops/:slug`, `GET /shops/:slug/products`, `GET /search`.
- **Views**: product detail records a `product_view` and increments `view_count` in one transaction, skipped for the owner's own views, at most once per viewer (or IP hash for guests) per product per hour. Same for shop and electrician views (event only).
- **Contact reveal**: the three `POST .../contact` endpoints, `requireAuth`, 60 per hour per user, 404 if target is not public, log the click event. These are the only handlers that select `phone`, `telegram_username`, `address`.
- **Favorites**: GET (paginated product cards, public products only), PUT and DELETE idempotent. Super admin gets 403.
- **Electricians**: public list (filters `q, skill` repeatable, `city, available, minExperience`) and detail; self-service `/electrician/me` GET/PATCH (PATCH allowed when approved; when rejected it saves and resubmits to `pending`), avatar, portfolio add (max 10) and delete.
- **Stats**: `/shop/stats?days=30` and admin shop stats share one stats repository function (totals, daily series via `generate_series`, top products).
- **Response mappers**: one mapper per public shape (`toProductCard`, `toProductDetail`, `toShopSummary`, `toElectricianCard`, `toElectricianDetail`) with an explicit field list, so contact fields cannot leak by accident.

**Exit gate** (Vitest + show output):
1. Pending shop `POST /shop/products` → 403 `ACCOUNT_PENDING`; suspended shop → `ACCOUNT_SUSPENDED`.
2. Approved shop creates a product with 3 images; deleting the primary promotes the next; adding a 9th image → 422.
3. Shop B editing shop A's product → 404.
4. A product from a pending, rejected or suspended shop, or a deactivated owner, never appears in `/products`, `/search`, `/shops/:slug/products`, `/products/:id/related`, `/favorites`.
5. Guest `POST /products/:id/contact` → 401; customer → contact data + one `product_contact_click` event; the shop's `/shop/stats` shows it.
6. A test serializes every public response and asserts none contains `phone`, `telegram`, `address` or `password`.
7. Searching `kabel` finds a product titled `Copper cable 2.5mm`.
8. Viewing the same product twice in one hour counts one view; the owner's own view counts none.
9. Run `EXPLAIN ANALYZE` on the main list query with 1,000 seeded products and paste the plan; it uses indexes, not only sequential scans.
10. `npm run typecheck` and full `npm test` pass.

---

## Phase 4 · Webapp: design system, shells, public pages, auth

**Goal**: everything a guest and a customer can do on the web.

**Files**: `webapp/src/{styles,components/ui,components/layout,app,lib,routes,i18n}/*`, `webapp/src/features/{auth,catalog,product,electricians,favorites,search}/*`.

Feature layout: `api.ts` (RTK Query endpoints), `slice.ts` (only if local state is needed), `hooks.ts`, `components/`, `pages/`.

Tasks:
- **UI kit**: every component in design system §3, pure presentational, props only, each with hover, focus-visible, disabled and loading states where they apply. Hidden `/_ui` route showing all of them, enabled only when `import.meta.env.DEV`.
- **API layer**: RTK Query base query with `credentials: 'include'`, `Authorization` header from the auth slice, and on 401 one call to `/auth/refresh` (shared by concurrent requests via a mutex), retry once, otherwise log out. Access token in memory only. On app load, call `/auth/refresh` to restore the session, show a splash until it finishes.
- Error helper that turns the contract error envelope into a message and field errors for react-hook-form.
- **Routing**: `RequireAuth`, `RequireRole`; `?next=` return after login. Layout shells: public, dashboard, admin. 404 page.
- **Pages**: Home, product listing (all filters and sort synced to the URL, drawer on mobile, pagination), product detail (gallery, specs, inline contact reveal, favorite, share, more from shop, similar items), shop page, electrician directory and profile, favorites, login, register (segmented Customer / Shop / Electrician, `+251` phone handling), search dropdown in the top bar (300 ms debounce, keyboard navigable).
- Loading skeletons, empty states with one action, error states with Retry on every list and detail.
- Images through a `cloudinaryThumb(url, width)` helper that inserts `w_<n>,f_auto,q_auto`.
- `<title>` and meta description per page.

**Exit gate**:
1. `npm run typecheck`, `npm run lint`, `npm run build` pass.
2. `/_ui` checked at 360 px and 1440 px; §7 checklist answered in the report.
3. Every listing filter appears in the URL, survives a reload, and the back button restores the previous filters.
4. Guest taps Show contact → login → returns to the same product and the contact panel opens.
5. Favorite toggle is optimistic and rolls back on error.
6. Screenshots at 360 and 1440 px for Home, Listing, Detail (one each, no repeats). No card inside a card.
7. Keyboard only: reach search, filters, product, Show contact; focus ring visible everywhere.

---

## Phase 5 · Webapp: shop, electrician and super admin dashboards

**Goal**: everything shop owners, electricians and the super admin do on the web.

**Files**: `webapp/src/features/{shop-dashboard,electrician-dashboard,admin,account}/*`.

Tasks:
- **Status banner** (shared): pending / rejected (with reason and an "Edit and resubmit" action) / suspended (with reason). Full width at the top of the dashboard, not a separate page.
- **Shop**: Overview (stat row with dividers, 30-day line chart, top products), Products table (search, status filter, thumbnail, row actions: edit, archive/publish, delete with confirm), Product form (two columns, specs rows max 20, image upload with progress, drag reorder, choose cover, sticky save bar, inline validation), Stats page, Shop profile (logo, cover, name, city, description). Product routes blocked in the UI when not approved, in addition to the API block.
- **Electrician**: profile editor (skills multi-select combobox, headline, bio, years, service area), avatar, portfolio upload and delete, availability switch.
- **Account** (all roles): edit name, Telegram, address, city, email; change password.
- **Super admin** (`/admin`, `RequireRole('super_admin')`, not linked from public navigation, dark ink sidebar): dashboard (counts, signups line chart, top shops bar list), Approvals (Shops / Electricians tabs with counts, status filter, search, approve, reject/suspend modal with required reason, reinstate), shop detail drawer (owner contact, products with Hide/Unhide, stats), electrician detail, Products (filters, hide with reason), Users (filter, search, activate toggle), Categories (two-level, add, rename, reorder, deactivate), Skills, Audit log.

**Exit gate**:
1. `npm run typecheck`, `npm run lint`, `npm run build` pass.
2. Pending shop: product form route redirects with the banner; calling the API directly also returns `ACCOUNT_PENDING`.
3. Product create → edit → archive → publish → delete end to end; images upload, reorder and cover change persist after reload.
4. Full loop with three browser profiles (admin, shop, customer): register shop → admin approves → shop posts → customer finds and reveals contact → shop stats show the click → admin shop detail shows the same number.
5. Admin rejects an electrician with a reason → electrician sees the reason → edits profile → status back to pending in the admin queue.
6. Admin hides a product → it disappears publicly → shop cannot republish it.
7. §7 checklist for every dashboard screen; one screenshot of the admin Approvals page and one of the product form.

---

## Phase 6 · Mobile app

**Goal**: customer, shop and electrician flows on Android/iOS (super admin stays web only).

**Files**: `mobile/lib/core/**`, `mobile/lib/features/{auth,catalog,product,electricians,favorites,shop_dashboard,profile}/**`, `mobile/l10n/`.

Feature layout: `data/` (repository + models with `fromJson`), `domain/` (entities only where they differ from models), `presentation/` (screens, widgets, Riverpod providers). Widgets never call dio.

Tasks:
- `core/theme`: `AppColors`, `AppText`, `AppSpacing`, Material 3 `ThemeData` from the design tokens, Inter font bundled.
- `core/network`: dio with base URL from `.env`, `X-Client: mobile` header, auth interceptor, refresh on 401 with a single in-flight refresh (queue other requests), error mapping to one `AppException` from the contract envelope.
- `core/storage`: tokens in `flutter_secure_storage`. `core/router`: go_router with auth redirect and role-based bottom nav (Home, Browse, Electricians, Saved / Dashboard, Account).
- Screens: splash (restores session), home, browse (filter bottom sheet, infinite scroll, pull to refresh), product detail (gallery), contact bottom sheet (Call `tel:`, Telegram `https://t.me/<user>`, Copy address), search, electricians list/detail, favorites, login/register (role segmented control), profile and account edit, shop dashboard (stats summary, product list, create/edit with `image_picker`, reorder, cover), electrician profile editor, status banners.
- Shimmer skeletons, empty and error states with Retry, `cached_network_image` with Cloudinary thumbnails.

**Exit gate**:
1. `flutter analyze` clean; `flutter test` passes (at least: repository JSON parsing, refresh interceptor, phone formatting).
2. On an emulator against the local backend: full customer flow (browse → filter → detail → login → reveal → call/Telegram intent opens → favorite) and full shop flow (login approved shop → create product with 2 photos → it appears in Browse).
3. Airplane mode: every screen shows an error state with Retry, no crash.
4. Token expiry: wait past 15 min (or set `JWT_ACCESS_EXPIRES_IN=1m` locally) and confirm requests refresh silently.

---

## Phase 7 · Hardening, end-to-end test, handoff

**Goal**: a stranger can clone the repo and run everything; production settings are safe.

**Files**: `backend/{Dockerfile,.dockerignore}`, `backend/src/app.ts` (security settings), `backend/tests/e2e.test.ts`, `README.md`, per-app `README.md`, `docs/DECISIONS.md`.

Tasks:
- CORS allow-list from `CLIENT_URLS`; production cookies `Secure` and `SameSite=None` when web and API are on different sites (documented); `trust proxy` for rate limits behind a proxy.
- helmet with CSP, `express.json({ limit: '100kb' })`, pagination caps verified, upload limits verified, request ID in logs, no stack traces in production responses.
- `npm audit --omit=dev` with no high or critical issues (or each one explained in `DECISIONS.md`); same for webapp.
- End-to-end Vitest suite covering the Phase 5 loop through the API only.
- Backend Dockerfile (multi-stage, non-root user, `npm run migrate` documented as a release step).
- `/_ui` confirmed absent from the production build.
- README: requirements, setup per app, env vars table, migrate and seed commands, test commands, how to create the first super admin, deploy notes (Neon, Cloudinary, API host, static web host, mobile build).

**Exit gate**:
1. Fresh clone into a new folder: install, copy `.env.example` → `.env`, `npm run db:local`, `npm run migrate`, `npm run seed:all`, start backend and webapp, `flutter run`, and complete the Phase 5 loop. Report each command and result.
2. `docker build` of the backend succeeds and the container answers `/health` (run on a machine or CI runner that has Docker).
3. Full backend test suite, webapp build and lint, `flutter analyze` and `flutter test` all pass in one final run.

---

## Decisions added while restructuring (copy into `docs/DECISIONS.md` in Phase 1)

1. `shops.city` column added in `002` because registration and the `city` filter need it and `001` has no place for it.
2. `analytics_events.ip_hash` added in `002` so guest views can be debounced per IP (sha256 of IP + server secret, never the raw IP).
3. Register endpoints return the same `{ user, accessToken }` as login and set the refresh cookie, so a new user is logged in immediately.
4. Shop logo is uploaded after registration through `/shop/me/logo` (registration is JSON only).
5. A rejected electrician may PATCH `/electrician/me`; it resubmits the profile to `pending`, same as shops.
6. Ethiopian numbers starting with `9` (Ethio telecom) and `7` (Safaricom) are both accepted.
7. Deleting a category or skill that is still in use deactivates it instead.
8. Local development and tests run on embedded Postgres from npm (`embedded-postgres`), no Docker needed; Neon is used for hosted environments.
9. Tests use a fake image uploader; Cloudinary is only called in real runs.

---

## Per-file prompt template

Use this when handing one file or module to the agent:

> **Task**: implement `<path>`.
> **Phase**: `<1–7>`.
> **Read first**: `<doc sections>`.
> **Inputs/outputs**: `<signature or contract>`.
> **Constraints**: only touch `<paths>`; UI only / logic only; follow design tokens.
> **Decide yourself**: naming, internal structure, small UX details; note non-obvious choices in `docs/DECISIONS.md`.
> **Self-verify before replying**: (1) type-check passes, (2) lint passes, (3) run `<command>`, (4) list any assumption you made, (5) confirm no files outside scope changed.
