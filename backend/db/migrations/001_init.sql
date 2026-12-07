-- 001_init.sql  |  PostgreSQL (Neon)
-- Run once. Wrap in a transaction in the migration runner.

CREATE EXTENSION IF NOT EXISTS pgcrypto;   -- gen_random_uuid()
CREATE EXTENSION IF NOT EXISTS pg_trgm;    -- typo-tolerant search

-- ---------- Enums ----------
CREATE TYPE user_role         AS ENUM ('super_admin', 'shop', 'electrician', 'customer');
CREATE TYPE approval_status   AS ENUM ('pending', 'approved', 'rejected', 'suspended');
CREATE TYPE product_status    AS ENUM ('draft', 'published', 'archived', 'hidden');
CREATE TYPE product_condition AS ENUM ('new', 'used', 'refurbished');
CREATE TYPE stock_status      AS ENUM ('in_stock', 'low_stock', 'out_of_stock');
CREATE TYPE event_type        AS ENUM (
  'product_view', 'product_contact_click',
  'shop_view', 'shop_contact_click',
  'electrician_view', 'electrician_contact_click'
);

-- ---------- Helpers ----------
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------- Users ----------
CREATE TABLE users (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role              user_role   NOT NULL DEFAULT 'customer',
  full_name         varchar(120) NOT NULL,
  phone             varchar(20)  NOT NULL UNIQUE,
  email             varchar(255) UNIQUE,
  password_hash     text         NOT NULL,
  telegram_username varchar(64),
  address           varchar(255),
  city              varchar(80),
  avatar_url        text,
  is_active         boolean      NOT NULL DEFAULT true,
  last_login_at     timestamptz,
  created_at        timestamptz  NOT NULL DEFAULT now(),
  updated_at        timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX idx_users_role ON users (role);
CREATE TRIGGER trg_users_updated BEFORE UPDATE ON users
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE refresh_tokens (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash  text NOT NULL UNIQUE,           -- sha256 of the token, never the raw token
  user_agent  text,
  ip          varchar(64),
  expires_at  timestamptz NOT NULL,
  revoked_at  timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_refresh_user ON refresh_tokens (user_id);

-- ---------- Shops ----------
CREATE TABLE shops (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id         uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  name             varchar(150) NOT NULL,
  slug             varchar(180) NOT NULL UNIQUE,
  description      text,
  logo_url         text,
  cover_url        text,
  status           approval_status NOT NULL DEFAULT 'pending',
  rejection_reason text,
  reviewed_by      uuid REFERENCES users(id),
  reviewed_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_shops_status ON shops (status);
CREATE TRIGGER trg_shops_updated BEFORE UPDATE ON shops
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ---------- Electricians ----------
CREATE TABLE electrician_profiles (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id          uuid NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  headline         varchar(160),
  bio              text,
  years_experience smallint CHECK (years_experience BETWEEN 0 AND 60),
  service_area     varchar(200),
  portfolio_images jsonb NOT NULL DEFAULT '[]',   -- [{url, public_id}]
  is_available     boolean NOT NULL DEFAULT true,
  status           approval_status NOT NULL DEFAULT 'pending',
  rejection_reason text,
  reviewed_by      uuid REFERENCES users(id),
  reviewed_at      timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_electricians_status ON electrician_profiles (status);
CREATE TRIGGER trg_electricians_updated BEFORE UPDATE ON electrician_profiles
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE skills (
  id         serial PRIMARY KEY,
  name       varchar(80) NOT NULL UNIQUE,
  slug       varchar(100) NOT NULL UNIQUE,
  is_active  boolean NOT NULL DEFAULT true
);

CREATE TABLE electrician_skills (
  electrician_id uuid    NOT NULL REFERENCES electrician_profiles(id) ON DELETE CASCADE,
  skill_id       integer NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  PRIMARY KEY (electrician_id, skill_id)
);
CREATE INDEX idx_electrician_skills_skill ON electrician_skills (skill_id);

-- ---------- Catalog ----------
CREATE TABLE categories (
  id          serial PRIMARY KEY,
  parent_id   integer REFERENCES categories(id) ON DELETE SET NULL,
  name        varchar(100) NOT NULL,
  slug        varchar(120) NOT NULL UNIQUE,
  icon        varchar(60),
  sort_order  integer NOT NULL DEFAULT 0,
  is_active   boolean NOT NULL DEFAULT true
);
CREATE INDEX idx_categories_parent ON categories (parent_id);

CREATE TABLE products (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shop_id         uuid NOT NULL REFERENCES shops(id) ON DELETE CASCADE,
  category_id     integer NOT NULL REFERENCES categories(id),
  title           varchar(200) NOT NULL,
  slug            varchar(240) NOT NULL UNIQUE,
  description     text,
  brand           varchar(80),
  model           varchar(80),
  price           numeric(12,2) NOT NULL CHECK (price >= 0),
  currency        char(3) NOT NULL DEFAULT 'ETB',
  is_negotiable   boolean NOT NULL DEFAULT false,
  condition       product_condition NOT NULL DEFAULT 'new',
  stock_status    stock_status NOT NULL DEFAULT 'in_stock',
  quantity        integer CHECK (quantity >= 0),
  warranty_months smallint CHECK (warranty_months >= 0),
  specs           jsonb NOT NULL DEFAULT '{}',     -- {"Voltage":"220V","Power":"1500W"}
  status          product_status NOT NULL DEFAULT 'published',
  hidden_reason   text,
  view_count      integer NOT NULL DEFAULT 0,
  search_vector   tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('simple', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(brand, '') || ' ' || coalesce(model, '')), 'B') ||
    setweight(to_tsvector('simple', coalesce(description, '')), 'C')
  ) STORED,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_products_shop      ON products (shop_id);
CREATE INDEX idx_products_category  ON products (category_id);
CREATE INDEX idx_products_status    ON products (status);
CREATE INDEX idx_products_price     ON products (price);
CREATE INDEX idx_products_created   ON products (created_at DESC);
CREATE INDEX idx_products_search    ON products USING gin (search_vector);
CREATE INDEX idx_products_title_trgm ON products USING gin (title gin_trgm_ops);
CREATE TRIGGER trg_products_updated BEFORE UPDATE ON products
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE product_images (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  url         text NOT NULL,
  public_id   text NOT NULL,                 -- Cloudinary id, needed to delete
  position    smallint NOT NULL DEFAULT 0,
  is_primary  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_product_images_product ON product_images (product_id, position);
CREATE UNIQUE INDEX uq_product_primary_image ON product_images (product_id) WHERE is_primary;

CREATE TABLE favorites (
  user_id     uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

-- ---------- Analytics and audit ----------
CREATE TABLE analytics_events (
  id          bigserial PRIMARY KEY,
  type        event_type NOT NULL,
  target_id   uuid NOT NULL,                 -- product / shop / electrician id
  viewer_id   uuid REFERENCES users(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_events_target ON analytics_events (type, target_id, created_at DESC);

CREATE TABLE audit_logs (
  id          bigserial PRIMARY KEY,
  actor_id    uuid REFERENCES users(id) ON DELETE SET NULL,
  action      varchar(80) NOT NULL,          -- e.g. shop.approve, product.hide
  entity      varchar(40) NOT NULL,
  entity_id   uuid,
  meta        jsonb NOT NULL DEFAULT '{}',
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_entity ON audit_logs (entity, entity_id);
