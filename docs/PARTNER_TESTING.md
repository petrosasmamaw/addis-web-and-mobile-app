# Electro Market — partner testing guide

Short guide to test the **web app**, **mobile app (APK)**, and **mobile web preview**. Currency: **ETB**. Login is **Ethiopian mobile number + password** (not email).

---

## Web app vs mobile app (same backend, different screens)

Both use the **same API** and the **same login** (phone + password). The difference is **which roles each client supports** and **how the UI is laid out**.

| | **Web app** (browser) | **Mobile app** (Android APK) |
|---|---|---|
| **Best for** | Desktop/laptop testing, admin work | Phone testing, daily shop/electrician/customer use |
| **URL / install** | https://addis-web-and-mobile-app.vercel.app | Install `electro market.apk` |
| **Super admin** | Yes — full **Admin** panel | **No** — super admin cannot use the mobile app for admin tasks |
| **Customer** | Yes — browse, favorites, contact reveal | Yes — same flows, mobile navigation |
| **Shop** | Yes — dashboard, products, stats | Yes — shop dashboard on phone |
| **Electrician** | Yes — dashboard, profile, skills | Yes — electrician dashboard on phone |
| **Register new accounts** | Yes (all roles except super admin) | Yes (customer, shop, electrician) |
| **Layout** | Wide pages, admin sidebar | Bottom tabs, phone-sized screens |

**Roles in the system (4 total):** `customer`, `shop`, `electrician`, `super_admin` (admin is created by seed only, not public registration).

---

## 1. Where to open the apps

| Surface | URL / file | Who uses it |
|--------|------------|-------------|
| **Web app (hosted)** | https://addis-web-and-mobile-app.vercel.app | Customers, shops, electricians, super admin |
| **Web app (alternate)** | https://electro-market.onrender.com | Same (if primary link is down) |
| **API health check** | https://addis-web-and-mobile-app.onrender.com/health | Should return `{"status":"ok","db":"up"}` |
| **Android APK** | `electro market.apk` in the project root | Install on a phone (talks to hosted API) |
| **Local web (optional)** | http://localhost:5173 | Needs API on http://localhost:5000 |
| **Local mobile preview (optional)** | http://localhost:8080/phone.html | Flutter web in a phone frame; needs local API |

**Note:** The hosted API on Render’s free tier may **sleep** after ~15 minutes of no traffic. The first request after that can take **up to ~1 minute**.

---

## 2. Test passwords

All **pre-created demo accounts** in the live database use this password:

| | |
|---|---|
| **Password** | `12345678` |

(Must be at least 8 characters with letters and a digit — this meets the rule.)

---

## 3. Login (all demo accounts)

Phone format: `09XXXXXXXX` or `+2519XXXXXXXX`. **Password:** `12345678`

---

## 4. Tests by role (do these in order)

### A. Guest (no login) — **Web + Mobile**

- [ ] Home: promo banners, categories, popular products
- [ ] Browse / search products and electricians
- [ ] Product page loads (price, images) — **no** shop phone/Telegram without login
- [ ] Register and Login screens open

---

### B. Customer — **Web + Mobile**

**Account:** Register → Customer → e.g. `0933333333` / `12345678` (no fixed demo customer)

- [ ] **Home & catalog**
  - [ ] Search and category filters
  - [ ] Open a product detail page
- [ ] **Contact**
  - [ ] Tap **Show contact** while logged in → shop phone/Telegram appears
  - [ ] Logged out → contact stays hidden
- [ ] **Favorites**
  - [ ] Save a product → appears under **Saved**
  - [ ] Remove from saved list
- [ ] **Electricians**
  - [ ] Open electrician list → filter by skill → open a profile
- [ ] **Account**
  - [ ] Edit name / Telegram → change password

---

### C. Shop — **Web + Mobile** (test both)

**Login:** `0911111111` (Dawit Bekele) or `0922222222` (Selam Tesfaye) / `12345678`

- [ ] **Dashboard (overview)**
  - [ ] Opens after login
  - [ ] Shows shop summary / quick links
- [ ] **Products**
  - [ ] List own products
  - [ ] **Add** product: title, category, price, photo → publish
  - [ ] **Edit** product: change price or image → saves
  - [ ] New product visible on public catalog (check as guest or customer)
- [ ] **Stats**
  - [ ] Page loads (views / contacts if shown)
- [ ] **Shop profile**
  - [ ] Edit shop name, description, logo
  - [ ] Changes visible on public shop page
- [ ] **Account**
  - [ ] Password change works

---

### D. Electrician — **Web + Mobile** (test both)

**Login:** `0944444444` (Abebe Girma) or `0900000102` / `0900000103` / `12345678`

- [ ] **Dashboard (overview)**
  - [ ] Opens after login
- [ ] **Profile & skills**
  - [ ] Edit headline, bio, years of experience, service area
  - [ ] Select / update **skills**
  - [ ] Upload **portfolio** photos (if available)
  - [ ] Toggle **available** on/off
- [ ] **Public listing**
  - [ ] Find this electrician on **Electricians** (web or APK) while logged out or as customer
  - [ ] Profile page shows bio/skills (contact rules same as products)
- [ ] **Account**
  - [ ] Password change works

---

### E. Super admin — **Web only** (not on APK)

**Login:** `0900000000` (Super Admin) / `12345678` → open **Admin** area

- [ ] **Dashboard**
  - [ ] Counts / charts load (shops, electricians, signups)
- [ ] **Approvals**
  - [ ] Shops tab: list loads; approve / reject / suspend (if test pending exists)
  - [ ] Electricians tab: same
- [ ] **Shops**
  - [ ] Search shops → open detail → see owner + products
- [ ] **Electricians**
  - [ ] Search → open detail → see skills and status
- [ ] **Products**
  - [ ] List all products → **hide** one with reason → hidden on public site
- [ ] **Users**
  - [ ] User list loads → activate/deactivate (not yourself)
- [ ] **Categories**
  - [ ] Top categories list → add/rename → upload category **image**
  - [ ] Sub-categories under a parent
- [ ] **Skills**
  - [ ] List skills → add/rename → upload skill **image**
- [ ] **Payments** (optional)
  - [ ] Payment settings page opens (fees / reminders)
- [ ] **Audit log**
  - [ ] Recent admin actions listed
- [ ] **Account**
  - [ ] Admin can change own password

---

## 5. Local setup (for developers only)

```bash
npm --prefix backend ci && npm --prefix webapp ci
cd mobile && flutter pub get

# Terminal 1 — API
npm run dev:api          # http://localhost:5000

# Terminal 2 — Web
npm run dev:web          # http://localhost:5173

# Terminal 3 — Mobile web preview (no extra Chrome window)
npm run dev:mobile       # http://localhost:8080/phone.html
```

Copy `backend/.env.example`, `webapp/.env.example`, and `mobile/.env.example` to `.env` in each folder before local runs.

---

## 6. Security reminder

These credentials are for **testing only**. Before real users, change the super-admin password and remove or disable demo accounts (see `DEPLOY.md`).

Questions or blocked flows → note **role**, **phone used**, **screen URL**, and screenshot for the dev team.