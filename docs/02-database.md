# 02 · Database

The executable schema is `backend/db/migrations/001_init.sql`. This file explains the intent so the agent does not "improve" it into something different.

## Tables

| Table | Purpose | Notes |
|---|---|---|
| `users` | Every account | One table, `role` enum. Phone unique, email optional unique. Contact (phone, Telegram, address) lives here only. |
| `refresh_tokens` | Session rotation | Stores sha256 hash of token. Rotate on every refresh, revoke the old one. Reuse of a revoked token → revoke all tokens for that user. |
| `shops` | Shop profile + approval | 1:1 with a shop-role user (`owner_id` unique). Status drives visibility. |
| `electrician_profiles` | Electrician profile + approval | 1:1 with an electrician-role user. |
| `skills`, `electrician_skills` | Skill catalog + assignment | Admin manages the catalog; electricians choose from it. |
| `categories` | Two-level tree | `parent_id` null = top level. Keep to two levels in the UI. |
| `products` | Items for sale | `specs` is JSONB key/value. `search_vector` is generated, do not write to it. |
| `product_images` | Gallery | Exactly one `is_primary` per product (partial unique index). `public_id` needed to delete from Cloudinary. |
| `favorites` | Saved items | Composite PK. |
| `analytics_events` | Views and contact clicks | Append-only. Stats are aggregated with `GROUP BY` queries. |
| `audit_logs` | Admin accountability | Written in the same transaction as the action. |

## Status rules

Shop and electrician `approval_status`:

```
pending ──approve──▶ approved ◀──reinstate── suspended
   │                    │
   └──reject──▶ rejected └──suspend──▶ suspended
rejected ──(user edits and resubmits)──▶ pending
```

Product `product_status`: `draft` (shop only), `published` (public), `archived` (shop removed it from public), `hidden` (admin took it down, shop cannot republish).

## Public visibility query (reuse everywhere)

A product is public when:

```sql
p.status = 'published'
AND s.status = 'approved'
AND u.is_active = true
```

An electrician is public when `electrician_profiles.status = 'approved' AND users.is_active = true`.

Put this in one reusable SQL fragment or view in the products repository so no endpoint forgets a condition.

## Search

```sql
-- ranked full-text with trigram fallback
WHERE (p.search_vector @@ plainto_tsquery('simple', $q) OR p.title % $q)
ORDER BY ts_rank(p.search_vector, plainto_tsquery('simple', $q)) DESC, similarity(p.title, $q) DESC
```

Use `ILIKE '%term%'` on category and brand for the filter chips only. Cap `similarity` threshold with `SET pg_trgm.similarity_threshold = 0.25` per query or use `word_similarity`.

## Stats queries (shop and admin)

- Totals: `COUNT(*) FILTER (WHERE type = 'product_view')` and `'product_contact_click'` joined through products of the shop.
- Daily series for last 30 days: `generate_series` left-joined to events grouped by `date_trunc('day', created_at)`.
- Increment `products.view_count` and insert the event in the same request. Do not count the owner's own views.
- Debounce: count at most one view per viewer (or IP for guests) per product per hour.

## Migration 002 (written in Phase 1)

- `shops.city varchar(80)` + index: shop registration and the product `city` filter use it.
- `analytics_events.ip_hash varchar(64)`: debounce guest views per IP (hashed, never the raw IP).
- Extra indexes for the view debounce check, the public product list and favorites. See `05-agent-build-plan.md` Phase 1.

## Migration approach

Plain SQL files, numbered (`001_`, `002_`…), applied in order by a small runner (`npm run migrate`) that records applied files in a `schema_migrations` table. Never edit an applied migration; add a new one.
