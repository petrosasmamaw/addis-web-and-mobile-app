# 03 · API Contract

Base URL: `/api/v1`. JSON only (except uploads: `multipart/form-data`). Auth header: `Authorization: Bearer <accessToken>`.

## Conventions

Success:
```json
{ "success": true, "data": { }, "meta": { "page": 1, "limit": 20, "total": 134, "totalPages": 7 } }
```
`meta` only on paginated lists.

Error:
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Phone number is invalid", "details": [{ "field": "phone", "message": "..." }] } }
```

Error codes: `VALIDATION_ERROR` 422, `UNAUTHENTICATED` 401, `FORBIDDEN` 403, `ACCOUNT_PENDING` 403, `ACCOUNT_SUSPENDED` 403, `NOT_FOUND` 404, `CONFLICT` 409, `RATE_LIMITED` 429, `INTERNAL` 500.

Pagination query: `page` (default 1), `limit` (default 20, max 50). IDs are UUIDs except categories and skills (integers).

Auth levels used below: **Public**, **Auth** (any logged-in user), **Role(x)**.

## Auth

| Method | Path | Access | Body / notes |
|---|---|---|---|
| POST | `/auth/register/customer` | Public | `fullName, phone, password, telegramUsername?, address?, email?`. Every register route returns the same as login (`{ user, accessToken }` + refresh cookie; also `refreshToken` with `X-Client: mobile`). |
| POST | `/auth/register/shop` | Public | customer fields + `shopName, city, description?`. Creates user + shop (pending). `city` is stored in `shops.city`. Logo is uploaded later via `/shop/me/logo`. |
| POST | `/auth/register/electrician` | Public | customer fields + `city?`. Creates user + profile (pending). |
| POST | `/auth/login` | Public | `phone, password` → `{ user, accessToken }`; sets refresh cookie (web) and also returns `refreshToken` when header `X-Client: mobile` is sent |
| POST | `/auth/refresh` | Public | cookie (web) or `{ refreshToken }` (mobile). Rotates tokens. |
| POST | `/auth/logout` | Auth | revokes current refresh token |
| GET | `/auth/me` | Auth | user + `shop` or `electrician` summary incl. `status` and `rejectionReason` |
| PATCH | `/auth/me` | Auth | `fullName, telegramUsername, address, city, email` |
| PATCH | `/auth/password` | Auth | `currentPassword, newPassword` |

Password rule: min 8 chars, at least one letter and one number.
Registration never accepts a `role` field (strict schema: unknown fields → 422).

## Public catalog

| Method | Path | Notes |
|---|---|---|
| GET | `/categories` | Tree: `[{ id, name, slug, icon, children: [...] }]` |
| GET | `/products` | Query: `q, category` (slug, includes children), `minPrice, maxPrice, brand, condition, inStock=true, shop` (slug), `city, sort` (`newest`\|`price_asc`\|`price_desc`\|`popular`), `page, limit` |
| GET | `/products/:idOrSlug` | Full product: images, specs, shop summary (name, slug, logo, city), `isFavorite` when authenticated. **No contact fields.** Records a view event. |
| GET | `/products/:id/related` | Same shop and same category, max 8 |
| GET | `/products/brands` | Distinct brands for current filters (powers filter list) |
| GET | `/shops/:slug` | Shop summary + counts. **No contact fields.** |
| GET | `/shops/:slug/products` | Same query params as `/products` minus `shop` |
| GET | `/electricians` | Query: `q, skill` (slug, repeatable), `city, available=true, minExperience, page, limit` |
| GET | `/electricians/:id` | Profile with skills, portfolio. **No contact fields.** |
| GET | `/skills` | Active skills |
| GET | `/search?q=` | `{ products: [...5], shops: [...3], electricians: [...3] }` for the search dropdown |

Product card shape (list items): `id, slug, title, price, currency, isNegotiable, condition, stockStatus, coverImage, brand, shop: { name, slug, city }, createdAt`.

## Contact reveal (the only place contact data leaves the server)

| Method | Path | Access | Returns |
|---|---|---|---|
| POST | `/products/:id/contact` | Auth | `{ name, phone, telegramUsername, address }` of the shop owner. Logs `product_contact_click`. |
| POST | `/shops/:slug/contact` | Auth | same, logs `shop_contact_click` |
| POST | `/electricians/:id/contact` | Auth | same, logs `electrician_contact_click` |

Rate limit: 60 reveals per hour per user. Returns 404 if the target is not public.

## Favorites

| Method | Path | Access |
|---|---|---|
| GET | `/favorites` | Auth, paginated product cards |
| PUT | `/favorites/:productId` | Auth, idempotent add |
| DELETE | `/favorites/:productId` | Auth, idempotent remove |

## Shop (Role: shop)

Mutating product routes also require shop `status = approved`, else `ACCOUNT_PENDING` / `ACCOUNT_SUSPENDED`.

| Method | Path | Notes |
|---|---|---|
| GET | `/shop/me` | Own shop profile and status |
| PATCH | `/shop/me` | `name, description, city`; resubmits to `pending` if previously rejected |
| POST | `/shop/me/logo`, `/shop/me/cover` | multipart `image` |
| GET | `/shop/products` | Own products, any status, `q, status, page, limit` |
| POST | `/shop/products` | Create (JSON). Fields per spec §4. |
| GET | `/shop/products/:id` | Own product |
| PATCH | `/shop/products/:id` | Update. Cannot change `status` to `published` if currently `hidden`. |
| DELETE | `/shop/products/:id` | Hard delete + remove images from Cloudinary |
| POST | `/shop/products/:id/images` | multipart `images[]`, enforces max count |
| PATCH | `/shop/products/:id/images/order` | `{ imageIds: [ordered] , coverId }` |
| DELETE | `/shop/products/:id/images/:imageId` | Removes from DB and Cloudinary |
| GET | `/shop/stats` | `{ totals: { products, views, contactClicks }, daily: [{date, views, contactClicks}], topProducts: [...] }`, query `days` (default 30) |

## Electrician (Role: electrician)

| Method | Path | Notes |
|---|---|---|
| GET | `/electrician/me` | Own profile, status, skills |
| PATCH | `/electrician/me` | `headline, bio, yearsExperience, serviceArea, isAvailable, skillIds[]`. Allowed when approved; when rejected it saves and resubmits to `pending`; pending/suspended get `ACCOUNT_PENDING`/`ACCOUNT_SUSPENDED`. |
| POST | `/electrician/me/avatar` | multipart `image` (updates `users.avatar_url`) |
| POST | `/electrician/me/portfolio` | multipart `images[]`, max 10 total |
| DELETE | `/electrician/me/portfolio/:publicId` | |

## Super admin (Role: super_admin, every route)

| Method | Path | Notes |
|---|---|---|
| GET | `/admin/dashboard` | Counts + pending queue sizes + signups series + top shops |
| GET | `/admin/shops` | `status, q, page, limit` |
| GET | `/admin/shops/:id` | Shop + owner contact + stats + counts by product status |
| GET | `/admin/shops/:id/products` | Any status |
| POST | `/admin/shops/:id/approve` | |
| POST | `/admin/shops/:id/reject` | `{ reason }` required |
| POST | `/admin/shops/:id/suspend` | `{ reason }` required |
| POST | `/admin/shops/:id/reinstate` | |
| GET | `/admin/electricians` | same filters |
| GET | `/admin/electricians/:id` | |
| POST | `/admin/electricians/:id/(approve\|reject\|suspend\|reinstate)` | same as shops |
| GET | `/admin/products` | `q, shop, category, status, page, limit` |
| POST | `/admin/products/:id/hide` | `{ reason }` |
| POST | `/admin/products/:id/unhide` | |
| GET | `/admin/users` | `role, q, active, page, limit` |
| PATCH | `/admin/users/:id/active` | `{ isActive }`; cannot deactivate self |
| GET | `/admin/categories` | flat list incl. inactive: `id, parentId, name, slug, icon, sortOrder, isActive` |
| POST/PATCH/DELETE | `/admin/categories[/:id]` | name, parentId, icon, sortOrder, isActive. DELETE → `{ id, deleted, deactivated }` |
| GET | `/admin/skills` | list incl. inactive |
| POST/PATCH/DELETE | `/admin/skills[/:id]` | name, isActive. DELETE → `{ id, deleted, deactivated }` |
| GET | `/admin/audit-logs` | paginated; filters `entity, action`. Items: `id, action, entity, entityId, meta, actor { id, fullName }, createdAt` |

## Health

`GET /health` → `{ status: "ok", db: "up" }` (no auth, outside `/api/v1`).

## Upload rules

Allowed: `image/jpeg`, `image/png`, `image/webp`. Max `MAX_IMAGE_SIZE_MB`. Validate by magic bytes, not only the header. Store original in Cloudinary folder `${CLOUDINARY_FOLDER}/products|shops|electricians`. Return `{ url, publicId }`. Frontends request thumbnails by inserting transforms into the URL (`w_400,f_auto,q_auto`).
