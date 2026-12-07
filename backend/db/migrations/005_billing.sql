-- Monthly billing for shops and electricians.
-- Admin turns billing on in payment_settings. While it is on, a shop or electrician is
-- public and can edit only while paid_until is in the future. Owners send a payment
-- screenshot (CBE or Telebirr); an admin approves it, which extends paid_until.

CREATE TABLE payment_settings (
  id                  smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  enabled             boolean      NOT NULL DEFAULT false,
  cbe_account_name    varchar(120),
  cbe_account_number  varchar(40),
  telebirr_name       varchar(120),
  telebirr_number     varchar(20),
  shop_fee            integer      NOT NULL DEFAULT 0 CHECK (shop_fee >= 0),
  electrician_fee     integer      NOT NULL DEFAULT 0 CHECK (electrician_fee >= 0),
  period_days         smallint     NOT NULL DEFAULT 30 CHECK (period_days BETWEEN 1 AND 366),
  reminder_days       smallint     NOT NULL DEFAULT 5 CHECK (reminder_days BETWEEN 0 AND 60),
  updated_at          timestamptz  NOT NULL DEFAULT now(),
  updated_by          uuid REFERENCES users(id) ON DELETE SET NULL
);
INSERT INTO payment_settings (id) VALUES (1);

ALTER TABLE shops                ADD COLUMN paid_until timestamptz;
ALTER TABLE electrician_profiles ADD COLUMN paid_until timestamptz;

CREATE TABLE subscription_payments (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id               uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind                  varchar(12) NOT NULL CHECK (kind IN ('shop', 'electrician')),
  method                varchar(12) NOT NULL CHECK (method IN ('cbe', 'telebirr')),
  amount                integer     NOT NULL CHECK (amount >= 0),
  reference             varchar(80),
  screenshot_url        text        NOT NULL,
  screenshot_public_id  text,
  status                varchar(10) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  rejection_reason      varchar(500),
  period_start          timestamptz,
  period_end            timestamptz,
  reviewed_by           uuid REFERENCES users(id) ON DELETE SET NULL,
  reviewed_at           timestamptz,
  created_at            timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX subscription_payments_user_idx   ON subscription_payments (user_id, created_at DESC);
CREATE INDEX subscription_payments_status_idx ON subscription_payments (status, created_at DESC);
-- One payment waiting for review per account at a time.
CREATE UNIQUE INDEX subscription_payments_one_pending ON subscription_payments (user_id) WHERE status = 'pending';
