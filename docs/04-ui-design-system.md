# 04 · UI Design System

Goal: a modern, professional, calm interface that looks designed by a person, not generated. Think Linear, Stripe, Airbnb listings: lots of whitespace, strong typography, real content doing the work.

## 1. The anti-"vibe-coded" rules (most important)

1. **No box inside a box inside a box.** Maximum one container level per section. A card never contains another card. Group related content with spacing and a thin divider, not another bordered rectangle.
2. **Page sections are not cards.** Sections sit directly on the page background, separated by vertical space (`py-12` to `py-16`). Only repeating items (product, electrician) and form panels get a surface.
3. **No gradients, glows, glassmorphism, blobs, or neon.** Flat colors. One subtle shadow level at most.
4. **No emoji as icons.** Use one icon set (Lucide on web, `lucide_icons` / Material Symbols on Flutter), one stroke width (1.75), one size scale (16/20/24).
5. **One accent color, used sparingly**: primary buttons, active states, links, key numbers. Everything else is neutral.
6. **Real hierarchy**: one clear H1 per page, strong size/weight contrast, muted secondary text. Not everything bold, not everything gray.
7. **Consistent radius**: 8px for controls and cards, 12px for images and large panels. No pill-shaped everything. Pills only for tags/chips.
8. **Left-aligned text** by default. Center only hero headings and empty states.
9. **Real copy, no lorem ipsum, no "Welcome to our platform!"** Short, specific labels: "Show contact", "Post an item", "Pending review".
10. **Dense where users scan, airy where they decide.** Tables and lists are compact; product detail and forms breathe.
11. **Imagery first.** Product cards are image-led: large square-ish image, then title, price. No decorative icons beside every field.
12. **No default-library look.** Don't ship stock shadcn/MUI appearance untouched; apply these tokens.

## 2. Tokens

### Color (Tailwind `theme.extend.colors`)

| Token | Hex | Use |
|---|---|---|
| `ink` | `#111318` | Primary text, primary buttons |
| `ink-soft` | `#3B4150` | Body text |
| `muted` | `#6B7280` | Secondary text, placeholders |
| `line` | `#E6E8EC` | Borders, dividers |
| `surface` | `#FFFFFF` | Cards, inputs |
| `canvas` | `#F7F8FA` | App background for dashboards; white on public pages |
| `volt` | `#F5B800` | Brand accent (fills, badges, highlights). Never as text on white. |
| `volt-ink` | `#7A5B00` | Text on volt-tinted backgrounds |
| `volt-tint` | `#FFF6D6` | Subtle highlight backgrounds |
| `link` | `#1F5FD1` | Text links, focus ring |
| `success` / `success-tint` | `#15803D` / `#E8F5EC` | Approved, in stock |
| `warning` / `warning-tint` | `#B45309` / `#FEF3E2` | Pending, low stock |
| `danger` / `danger-tint` | `#B91C1C` / `#FDECEC` | Rejected, errors, out of stock |

Primary button: `ink` background, white text, hover `#000`. Accent button (rare, e.g. "Show contact" on product page): `volt` background, `ink` text. Verify all text pairs meet WCAG AA.

### Typography

Font: **Inter** (variable) for UI, system fallback. Numbers: `font-variant-numeric: tabular-nums` for prices and tables.

| Role | Size / line | Weight |
|---|---|---|
| Display (home hero only) | 44/48 (md), 32/38 (mobile) | 650 |
| H1 | 30/36 | 650 |
| H2 | 22/28 | 600 |
| H3 | 18/24 | 600 |
| Body | 15/24 | 400 |
| Small | 13/20 | 400/500 |
| Label | 13/16 | 500 |
| Price (card) | 16/24 | 650 tabular |
| Price (detail) | 28/34 | 650 tabular |

Letter-spacing `-0.01em` on H1–Display only.

### Spacing and layout

4px base scale. Page max width 1200px, side padding 16 (mobile) / 24 (tablet) / 32 (desktop). Section vertical rhythm 48–64px. Grid gap 16 (mobile) / 24 (desktop). Product grid: 2 cols mobile, 3 tablet, 4 desktop (5 on ≥1440).

### Elevation

- Default: border `1px line`, no shadow.
- Hover on product card: border darkens slightly, image scales 1.02 (200ms). No lift, no shadow.
- Popovers/modals: `0 8px 24px rgba(17,19,24,.12)`.

### Motion

150–200ms ease-out for hover/focus/open. Skeleton shimmer for loading. Respect `prefers-reduced-motion`.

## 3. Components (build once in `components/ui`, pure presentational)

Button (primary, secondary, accent, ghost, danger; sizes sm/md/lg; loading state), IconButton, Input, PasswordInput, Textarea, Select, Combobox (multi-select for skills), Checkbox, Switch, RadioGroup, FormField (label + control + hint + error), Badge/StatusBadge, Chip (filter chip, removable), Tabs (underline style), Dropdown menu, Modal, Drawer (mobile filters), Toast, Skeleton, EmptyState, Pagination, Breadcrumbs, Avatar, PriceTag, ImageGallery, DataTable (compact, sticky header), Stat (number + label + delta, **no box**, uses a top border), ConfirmDialog.

Status badge colors: pending = warning-tint, approved = success-tint, rejected/suspended = danger-tint, hidden = neutral, draft = neutral.

## 4. Page layouts

### Public shell
Top bar (64px): logo left, search field center (grows), right: Electricians link, Favorites icon, account menu or Login / Register. Under it, a single-row category strip (horizontal scroll on mobile). Footer: 3 short columns, no marketing fluff.

### Home
1. Hero: one headline, one search field with category select, 4–6 popular category links. Plain background. No illustration collage.
2. Categories: icon + name grid, no card borders, hover underline.
3. "New arrivals": product grid (8).
4. "Electricians near you": horizontal row of electrician items (6) with "View all".
5. "Are you a shop or electrician?" single quiet band with two text links. Not a giant CTA box.

### Product listing
Left filter sidebar (260px, sticky) on desktop; "Filters" button opening a drawer on mobile. Filters stacked with dividers (not boxed): Category, Price (two inputs), Brand (checkbox list, searchable), Condition, Availability. Top of results: count, active filter chips, sort select. Grid below. Pagination at the bottom.

### Product detail
Two columns on desktop: gallery left (large image + thumbnail strip), info right (title, price, tags row, short specs, shop line, **Show contact** + favorite). Below: tabs or stacked sections for Description and Specifications (two-column key/value rows with hairline dividers, not a bordered grid). Then "More from this shop", "Similar items".

Contact reveal: button → (login modal if guest) → inline panel replaces the button: Phone (Call button), Telegram (Open Telegram), Address (Copy). No second modal.

### Electrician directory
Filter row on top (skill multi-select, city, available toggle, search) instead of a sidebar. List of electrician rows: avatar, name, headline, skill chips (max 4 + "+n"), experience, city, "View profile".

### Auth pages
Single centered column, 400px, on a plain page. Role choice on register as a segmented control (Customer / Shop / Electrician) that reveals the extra fields. Phone field with `+251` prefix handling. Pending/rejected state shown as a full-width banner on the dashboard, not a separate dead-end page.

### Shop dashboard
Sidebar (Overview, Products, Stats, Shop profile). Overview: stat row (4 numbers separated by dividers) + last 30 days line chart + top products table. Products: compact table with thumbnail, title, price, stock, status, views, row actions menu. Product form: two-column on desktop (details left, images right), sticky save bar.

### Super admin
Distinct shell: dark ink sidebar `#111318`, content on `canvas`. Pages are dense tables with filters and row drawers for detail. Approvals page: tabs with counts, each row shows applicant, contact, submitted date, and Approve / Reject buttons; reject opens a small modal asking for a reason. Charts are minimal: one line chart, one bar list.

### Empty, loading, error
Every list has: skeleton while loading, an empty state with one sentence and one action, an error state with Retry. 404 page with a link home.

## 5. Mobile app (Flutter)

Same tokens (define `AppColors`, `AppText`, `AppSpacing`, `ThemeData` in `core/theme`). Material 3 with overridden colors, no default purple. Bottom navigation: Home, Browse, Electricians, Saved, Account (shop users get Dashboard instead of Saved). Product cards identical in proportion to web. Filters in a bottom sheet. Contact reveal as a bottom sheet with Call / Telegram / Copy address actions (`url_launcher`). Pull to refresh, infinite scroll, shimmer skeletons, cached images (`cached_network_image`).

## 6. Code separation rule (applies to webapp and mobile)

UI files contain markup and styling only. They receive data and callbacks through props/parameters. State, API calls, and business logic live in hooks/slices/providers/repositories. Never call an API or dispatch an action inside `components/ui` or `components/layout`. When changing the look, edit only UI files; when changing behavior, edit only logic files.

## 7. Self-review checklist before calling a screen done

- Can I find a card inside a card? Flatten it.
- More than one accent color on the screen? Remove extras.
- Is there any gradient, emoji icon, or lorem ipsum? Remove.
- Does every interactive element have hover, focus-visible, disabled, and loading states?
- Does it work at 360px width and at 1440px width?
- Are empty, loading, and error states built?
- Is every text/background pair AA?
