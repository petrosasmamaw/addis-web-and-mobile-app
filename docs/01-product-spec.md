# 01 · Product Spec

## 1. What this is

A marketplace where Ethiopian electrical shops list their items and electricians list their skills. Customers find what they need and contact the seller directly (call or Telegram). The platform owner (super admin) controls who is allowed to publish.

It is a **catalog + lead-generation marketplace**, not a checkout store. Why: electrical goods are bought by comparing price, brand and availability, then calling the shop. Cash on delivery and Telegram ordering are the norm. Shops get value from being found and contacted, and from seeing how many people viewed and contacted them.

## 2. Roles and permissions

| Action | Guest | Customer | Shop (pending) | Shop (approved) | Electrician (pending) | Electrician (approved) | Super admin |
|---|---|---|---|---|---|---|---|
| Browse/search products, shops, electricians | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Reveal phone/Telegram/address | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| Favorite products | ✗ | ✓ | ✓ | ✓ | ✓ | ✓ | ✗ |
| Create/edit own products | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| See own shop stats | ✗ | ✗ | ✗ | ✓ | ✗ | ✗ | ✗ |
| Edit skills, bio, portfolio | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ | ✗ |
| Approve / reject / suspend | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ |
| See all shops, their items and stats | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ |
| Hide a product, manage categories and skills | ✗ | ✗ | ✗ | ✗ | ✗ | ✗ | ✓ |

Rules:
- Super admin accounts are created only by the seed script. There is no public route that can create or promote one.
- Public pages show a shop, electrician or product only when `status = approved` (for products: `published` and the shop approved) and the owner account `is_active`.
- A rejected or suspended shop keeps login access but sees a status banner with the admin's reason. Its products disappear from public views immediately.

## 3. Core flows

### 3.1 Shop onboarding
1. Register form: **full name (required), phone (required), password (required), Telegram username (optional), address (optional)**, plus shop name (required), city, short description, logo (optional).
2. Account is created with role `shop`; shop row `status = pending`.
3. Shop owner lands on a dashboard showing "Pending review". Product creation is locked. UI explains what happens next.
4. Super admin sees it in the **Approvals** queue → Approve, or Reject with a reason.
5. On approval, the dashboard unlocks: Products, Stats, Shop profile.

### 3.2 Electrician onboarding
1. Register: **full name, phone, password (required), Telegram, address (optional)**. Role `electrician`; profile `status = pending`.
2. Pending screen until approved.
3. After approval the electrician completes the profile: pick skills (multi-select from the skills list), headline, bio, years of experience, service area, portfolio photos, availability toggle.
4. Profile is public and searchable by skill and city.

### 3.3 Customer
1. Optional browsing with no account.
2. Register: **name, phone, password (required), Telegram, address (optional)**.
3. Taps **Show contact** on a product (shop contact) or an electrician → the app asks to log in if needed → reveals phone (tap to call), Telegram (opens `t.me/<username>`), address. Each reveal is logged as a contact click.
4. Can favorite products and see them under Saved.

### 3.4 Super admin
- Dashboard: pending approvals count, total shops/electricians/products/customers, new signups last 30 days, top shops by contact clicks.
- Approvals: tabs Shops / Electricians, filter by status, search, approve / reject (reason required) / suspend / reinstate.
- Shop detail: owner contact, status history, product list (with Hide/Unhide), stats (products, views, contact clicks, last 30 days chart).
- Electrician detail: profile, skills, status actions.
- Products: global list, search, filter by shop/category/status, hide with reason.
- Categories and skills: add, rename, reorder, deactivate.
- Users: list, search, deactivate/reactivate.
- Every admin action is written to `audit_logs`.

## 4. Marketplace features (v1)

**Discovery**
- Global search box (products first, with shops and electricians as secondary tabs). Postgres full-text on title/brand/model/description plus trigram fallback for typos.
- Category navigation: top-level categories on home, child categories as filter chips on listing pages.
- Product listing filters: category, price range, brand, condition, availability (in stock only), shop, city.
- Sort: newest, price low→high, price high→low, most viewed.
- Pagination: page-based on web; infinite scroll on mobile (same API).
- Electrician directory filters: skill, city, availability, experience (years), search by name.

**Product page**
- Image gallery (up to 8, first is cover), title, price (ETB, "negotiable" tag), condition, availability, warranty, brand/model, specification table from `specs`, description.
- Shop block: name, logo, link to shop page, **Show contact** button.
- Favorite button. Share button (copy link / Telegram share).
- "More from this shop" and "Similar items" (same category).

**Shop page**: cover, logo, name, city, description, product grid with category filter, Show contact.

**Electrician page**: avatar, name, headline, skills, years of experience, service area, bio, portfolio gallery, availability, Show contact.

**Shop dashboard**: products table (search, status filter, edit, archive, delete), product form (below), stats (views, contact clicks, per-product breakdown, last 30 days), shop profile edit.

**Product form fields**: title*, category*, brand, model, price*, negotiable toggle, condition*, availability*, quantity, warranty months, description, specifications (dynamic key/value rows, max 20), images (drag to reorder, pick cover, 5 MB each, jpeg/png/webp).

**Quality-of-life**: empty states with a next action, loading skeletons, friendly error messages, form validation inline, toasts for success, optimistic favorite toggle, remembered filters in the URL (shareable links).

## 5. Out of scope for v1 (put on the roadmap)

- Cart, checkout, online payment (Telebirr/Chapa), orders and delivery
- Reviews and ratings for shops and electricians
- In-app chat
- Report listing / flag abuse
- Push notifications (approval result, price drop on favorites)
- Multi-language (Amharic UI) — build all strings through one i18n layer from day one so adding `am` later is cheap
- Electrician job requests

## 6. Non-functional requirements

- **Security**: bcrypt password hashing, short-lived access JWT (15 min) + rotating refresh token (30 days, hashed in DB, httpOnly cookie on web, secure storage on mobile), helmet, CORS allow-list, rate limit (stricter on auth), zod validation on every input, parameterized SQL only, upload type/size checks, role guards on every protected route.
- **Privacy**: contact details only through the authenticated reveal endpoint.
- **Performance**: list endpoints paginated (max 50), indexes in migration, Cloudinary URLs with width/format transforms for thumbnails.
- **Accessibility**: keyboard reachable, visible focus ring, AA contrast, alt text on images, labels on all inputs.
- **Phone format**: store normalized (`09XXXXXXXX` or `+2519XXXXXXXX` → normalize to one form, e.g. `+2519XXXXXXXX`); validate Ethiopian mobile numbers.
