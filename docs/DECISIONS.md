# Decisions

One line per decision that the specs did not settle. Newest at the bottom.

1. `shops.city` column added in migration `002`: registration and the `city` filter need it and `001` has no column for it.
2. `analytics_events.ip_hash` added in `002` to debounce guest views per IP (sha256 of IP + server secret, never the raw IP).
3. Register endpoints return the same `{ user, accessToken }` as login and set the refresh cookie, so new users are logged in at once.
4. Shop logo is uploaded after registration via `/shop/me/logo`; registration is JSON only.
5. A rejected electrician may PATCH `/electrician/me`; it resubmits the profile to `pending`, same as shops.
6. Ethiopian mobile numbers starting with `9` (Ethio telecom) and `7` (Safaricom) are both accepted; stored as `+251XXXXXXXXX`.
7. Deleting a category or skill that is still in use deactivates it instead.
8. Local development and tests run on embedded Postgres from npm (`embedded-postgres`), no Docker needed; Neon is used for hosted environments.
9. Tests use a fake image uploader; Cloudinary is only called in real runs.
10. The build plan was regrouped from 11 phases (0–10) into 7 phases; backend is finished and tested before UI work starts.
11. Default dev ports are API `5000`, webapp `5173` and the mobile web preview `8080`.
12. Login, register and refresh return `user` in the `/auth/me` shape (with `shop` or `electrician` summary), so clients need no extra call after logging in. Refresh also returns `user`.
13. Approval transitions are strict: approve `pending`, reject `pending`, suspend `approved`, reinstate `suspended`. Anything else is `409 CONFLICT`. The audit row stores `{ from, to, reason? }`.
14. A deactivated user who logs in with the correct password gets `403 FORBIDDEN` ("account deactivated"); a wrong password or unknown phone always gets the same `401`.
15. Changing the password revokes every other refresh token of that user (the current web session is kept).
16. `POST /admin/products/:id/unhide` restores the status the product had before it was hidden (read from the `product.hide` audit row), `published` if unknown.
17. Admin lists of categories and skills (`GET /admin/categories`, `GET /admin/skills`) return inactive rows too; the public lists return active rows only. A category with sub-categories is also deactivated, not deleted. Categories and skills have integer ids, so their audit rows put the id in `meta.id`.
18. Admin `/shops` and `/electricians` lists show `pending` first (oldest first, as a queue), then the newest.
19. Express 5 forwards async errors itself, so controllers are plain `async` functions; input is parsed with the helpers in `middleware/validate.ts` (`body`, `query`, `uuidParam`, `intParam`). A non-UUID `:id` is `404`.
20. `COOKIE_SAMESITE` (`lax` | `strict` | `none`, default `lax`) was added so the web app and API can be on different sites. `none` requires `COOKIE_SECURE=true`, and the API refuses to start otherwise.
21. The API sends a locked-down CSP (`default-src 'none'`) because it serves only JSON. `Cross-Origin-Resource-Policy` is `cross-origin` so the web and mobile apps on other origins can read responses.
22. Every response carries `X-Request-Id`. A well-formed incoming value from the proxy is reused; otherwise the API generates a UUID. The ID starts each access-log line and each logged 500 error.
23. The production scripts `start`, `migrate:prod` and `seed:prod` run the compiled `dist/` with plain `node` and read `.env` only if present, so the Docker image needs neither `tsx` nor a `.env` file. Migrations are a separate release step and do not run on boot.
24. Docker is not installed on the build machine, so the image build and the `/health` check run in CI (`.github/workflows/ci.yml`, job `backend-docker`) against a Postgres service container.
25. `npm audit --omit=dev` reported 0 vulnerabilities for both backend and webapp at handoff (2026-12-03). CI fails on any new high or critical issue.
26. The mobile token store keeps tokens in memory and writes them to secure storage in the background, because the first keystore write can take seconds on some Android devices.
27. The mobile router re-runs redirects only when the session's role or loading state changes, and auth screens wait one frame before navigating. Together these stop go_router from re-applying a stale route stack after login.

