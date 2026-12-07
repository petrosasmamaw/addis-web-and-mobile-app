-- 002_fixes.sql  |  gaps found while planning (see docs/DECISIONS.md 1-2)

-- Shop city: used at registration, on product cards and by the `city` filter.
ALTER TABLE shops ADD COLUMN city varchar(80);
CREATE INDEX idx_shops_city ON shops (lower(city));

-- Guest view debounce: sha256(ip + secret), never the raw IP.
ALTER TABLE analytics_events ADD COLUMN ip_hash varchar(64);
CREATE INDEX idx_events_debounce_viewer ON analytics_events (type, target_id, viewer_id, created_at DESC)
  WHERE viewer_id IS NOT NULL;
CREATE INDEX idx_events_debounce_ip ON analytics_events (type, target_id, ip_hash, created_at DESC)
  WHERE viewer_id IS NULL;

-- Public product list: filter by shop/category + status, newest first.
CREATE INDEX idx_products_shop_status ON products (shop_id, status);
CREATE INDEX idx_products_category_status_created ON products (category_id, status, created_at DESC);
CREATE INDEX idx_products_brand_lower ON products (lower(brand));

-- Favorites page: newest first per user.
CREATE INDEX idx_favorites_user_created ON favorites (user_id, created_at DESC);

-- Electrician directory by city.
CREATE INDEX idx_users_city ON users (lower(city));
