-- Zapmattress — PostgreSQL schema
--
-- Design choice: products.variants, image_urls, recommended_for, medical_tags,
-- payment_options, faq_block, and orders.items are stored as JSONB/arrays
-- rather than normalized into separate tables.
--
-- Why: these were always small, embedded arrays the application reads/writes
-- as a unit (never joined, filtered, or aggregated across rows in the app's
-- logic) — e.g. "this product's 2 size variants" or "this order's 3 line
-- items". Normalizing them into child tables would add join complexity with
-- no real benefit at this scale, while JSONB still gives Postgres's actual
-- wins over the old flat-file store: atomic writes, concurrent-safe updates,
-- real backups, and the ability to query/filter/index on the scalar columns
-- (status, category, brand, created_at, etc.) with SQL.
--
-- Run this once against a fresh database:
--   psql "$DATABASE_URL" -f db/schema.sql

CREATE TABLE IF NOT EXISTS products (
  product_id              TEXT PRIMARY KEY,
  brand_sku                TEXT,
  product_name             TEXT NOT NULL,
  brand                    TEXT NOT NULL,
  slug                     TEXT NOT NULL UNIQUE,
  series_name               TEXT,
  series_tagline            TEXT,
  category                 TEXT NOT NULL,
  short_description         TEXT NOT NULL DEFAULT '',
  long_description          TEXT NOT NULL DEFAULT '',
  variants                 JSONB NOT NULL DEFAULT '[]',
  warehouse_zone            TEXT NOT NULL DEFAULT 'NCR',
  instant_delivery_eligible BOOLEAN NOT NULL DEFAULT true,
  standard_eta_hours        INTEGER NOT NULL DEFAULT 72,
  pickup_available          BOOLEAN NOT NULL DEFAULT true,
  firmness                  TEXT NOT NULL DEFAULT '',
  material_layers           TEXT NOT NULL DEFAULT '',
  cover_fabric              TEXT,
  warranty_years            INTEGER NOT NULL DEFAULT 0,
  trial_period_days         INTEGER NOT NULL DEFAULT 100,
  recommended_for           JSONB NOT NULL DEFAULT '[]',
  medical_tags              JSONB NOT NULL DEFAULT '[]',
  image_urls                JSONB NOT NULL DEFAULT '[]',
  video_url                 TEXT,
  rating_avg                NUMERIC,
  rating_count              INTEGER,
  meta_title                TEXT,
  meta_description          TEXT,
  faq_block                 JSONB NOT NULL DEFAULT '[]',
  status                    TEXT NOT NULL DEFAULT 'draft'
                             CHECK (status IN ('live', 'draft', 'pause')),
  payment_options            JSONB NOT NULL DEFAULT '["cod"]',
  emi_available              BOOLEAN NOT NULL DEFAULT false,
  created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at                 TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_products_status ON products (status);
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category);
CREATE INDEX IF NOT EXISTS idx_products_slug ON products (slug);

CREATE TABLE IF NOT EXISTS orders (
  order_id          TEXT PRIMARY KEY,
  items              JSONB NOT NULL DEFAULT '[]',
  total_amount        NUMERIC NOT NULL,
  customer_name       TEXT NOT NULL,
  customer_phone      TEXT NOT NULL,
  delivery_address    TEXT NOT NULL,
  pincode             TEXT NOT NULL,
  delivery_mode       TEXT NOT NULL DEFAULT 'instant_home'
                       CHECK (delivery_mode IN ('instant_home', 'store_pickup')),
  payment_mode        TEXT NOT NULL DEFAULT 'Cash on Delivery'
                       CHECK (payment_mode IN ('Cash on Delivery', 'Pre-Payment', 'Call to Order')),
  status              TEXT NOT NULL DEFAULT 'Order Accepted'
                       CHECK (status IN (
                         'Order Accepted', 'Packing', 'Shipping', 'In-transit',
                         'Payment Pending', 'Payment Completed', 'Order Delivered'
                       )),
  eta_hours           INTEGER NOT NULL DEFAULT 72,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders (customer_phone);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders (created_at DESC);
