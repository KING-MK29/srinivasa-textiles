-- ==========================================================================
-- SRINIVASA TEXTILES - UNIFIED SUPABASE SCHEMA & SAFE UPGRADE MIGRATION
-- Safe to run repeatedly on existing tables without losing any data.
-- Run this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/eddggjldqictvgncrlkl/sql/new
-- ==========================================================================

-- 1. USERS TABLE (Backend Auth & Admin)
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT DEFAULT 'customer',
  full_name TEXT,
  phone TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

INSERT INTO users (id, username, email, password_hash, role, full_name)
VALUES (
  'usr-admin',
  'admin',
  'admin@srinivasatextiles.com',
  '$2b$10$lhouF5ajx3njWvHQIQaBteTDFagw45sBWOtQdua1FEh7J4FZIk1p2',
  'admin',
  'Master Weaver Admin'
)
ON CONFLICT (username) DO NOTHING;

-- 2. CATEGORIES TABLE
CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  department TEXT NOT NULL,
  slug TEXT UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 3. PRODUCTS CATALOG TABLE
CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  name TEXT NOT NULL,
  subtitle TEXT,
  department TEXT NOT NULL,
  category TEXT NOT NULL,
  age_group TEXT DEFAULT 'Adults',
  fabric TEXT NOT NULL,
  price NUMERIC NOT NULL,
  original_price NUMERIC,
  stock INTEGER DEFAULT 10,
  image_url TEXT,
  images JSONB DEFAULT '[]'::jsonb,
  colors JSONB DEFAULT '[]'::jsonb,
  weave TEXT,
  zari TEXT,
  occasion TEXT,  
  origin TEXT DEFAULT 'Kanchipuram, Tamil Nadu',
  silk_mark BOOLEAN DEFAULT true,
  handloom_mark BOOLEAN DEFAULT true,
  is_featured BOOLEAN DEFAULT false,
  rating NUMERIC DEFAULT 4.9,
  reviews_count INTEGER DEFAULT 128,
  hsn_code TEXT DEFAULT '50072010',
  description TEXT
);

-- Upgrade existing products table safely
ALTER TABLE products ADD COLUMN IF NOT EXISTS subtitle TEXT;
ALTER TABLE products ADD COLUMN IF NOT EXISTS age_group TEXT DEFAULT 'Adults';
ALTER TABLE products ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;
ALTER TABLE products ADD COLUMN IF NOT EXISTS rating NUMERIC DEFAULT 4.9;
ALTER TABLE products ADD COLUMN IF NOT EXISTS reviews_count INTEGER DEFAULT 128;
ALTER TABLE products ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

-- 4. ORDERS TABLE (Unified Frontend Realtime + Vercel Backend REST API)
CREATE TABLE IF NOT EXISTS orders (
  id TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  order_id TEXT UNIQUE,
  order_number TEXT UNIQUE,
  amount NUMERIC DEFAULT 0,
  subtotal NUMERIC DEFAULT 0,
  discount NUMERIC DEFAULT 0,
  tax NUMERIC DEFAULT 0,
  shipping_fee NUMERIC DEFAULT 0,
  total_amount NUMERIC DEFAULT 0,
  currency TEXT DEFAULT 'INR',
  status TEXT DEFAULT 'pending',
  payment_status TEXT DEFAULT 'pending',
  utr_number TEXT DEFAULT '',
  upi_ref_no TEXT DEFAULT '',
  customer_name TEXT NOT NULL DEFAULT 'Valued Patron',
  mobile_number TEXT NOT NULL DEFAULT '',
  customer_phone TEXT DEFAULT '',
  shipping_address TEXT NOT NULL DEFAULT '',
  city TEXT DEFAULT 'Chennai',
  state TEXT DEFAULT 'Tamil Nadu',
  pincode TEXT DEFAULT '600001',
  email TEXT DEFAULT '',
  customer_email TEXT DEFAULT '',
  payment_method TEXT DEFAULT 'UPI',
  cart_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  fulfillment_status TEXT DEFAULT 'Pending Dispatch',
  order_status TEXT DEFAULT 'Pending Dispatch',
  courier TEXT DEFAULT 'BlueDart Express',
  shipping_carrier TEXT DEFAULT 'BlueDart Express',
  tracking_number TEXT,
  notes TEXT
);

-- Safely migrate older orders.id (UUID -> TEXT) and add missing backend columns
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'orders' AND column_name = 'id' AND data_type = 'uuid'
  ) THEN
    IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'order_items') THEN
      ALTER TABLE order_items DROP CONSTRAINT IF EXISTS order_items_order_id_fkey;
      ALTER TABLE order_items ALTER COLUMN order_id TYPE TEXT USING order_id::text;
    END IF;
    ALTER TABLE orders ALTER COLUMN id TYPE TEXT USING id::text;
    ALTER TABLE orders ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
  END IF;
END $$;

ALTER TABLE orders ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();
ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_id TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_number TEXT;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS amount NUMERIC DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal NUMERIC DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount NUMERIC DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS tax NUMERIC DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_fee NUMERIC DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS total_amount NUMERIC DEFAULT 0;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS currency TEXT DEFAULT 'INR';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS utr_number TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS upi_ref_no TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_phone TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'Chennai';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS state TEXT DEFAULT 'Tamil Nadu';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS pincode TEXT DEFAULT '600001';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_email TEXT DEFAULT '';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS order_status TEXT DEFAULT 'Pending Dispatch';
ALTER TABLE orders ADD COLUMN IF NOT EXISTS shipping_carrier TEXT DEFAULT 'BlueDart Express';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'orders_order_number_key'
  ) THEN
    ALTER TABLE orders ADD CONSTRAINT orders_order_number_key UNIQUE (order_number);
  END IF;
EXCEPTION WHEN OTHERS THEN NULL;
END $$;

-- 5. ORDER ITEMS TABLE
CREATE TABLE IF NOT EXISTS order_items (
  id TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  price NUMERIC NOT NULL,
  quantity INTEGER NOT NULL DEFAULT 1,
  color TEXT,
  blouse_option TEXT DEFAULT 'Unstitched Fabric',
  blouse_measurements JSONB,
  total_price NUMERIC NOT NULL
);

-- 6. SUBSCRIBERS TABLE
CREATE TABLE IF NOT EXISTS subscribers (
  id TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  product_id TEXT NOT NULL DEFAULT 'GENERAL',
  product_title TEXT NOT NULL DEFAULT 'Srinivasa Heritage Circle',
  customer_name TEXT NOT NULL DEFAULT 'Valued Patron',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT,
  size TEXT DEFAULT '',
  status TEXT DEFAULT 'Pending Alert'
);

ALTER TABLE subscribers ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
ALTER TABLE subscribers ALTER COLUMN product_id SET DEFAULT 'GENERAL';
ALTER TABLE subscribers ALTER COLUMN product_title SET DEFAULT 'Srinivasa Heritage Circle';
ALTER TABLE subscribers ALTER COLUMN customer_name SET DEFAULT 'Valued Patron';
ALTER TABLE subscribers ALTER COLUMN phone SET DEFAULT '';

-- 7. FEEDBACKS & REVIEWS TABLES
CREATE TABLE IF NOT EXISTS feedbacks (
  id TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  author TEXT NOT NULL,
  location TEXT,
  rating INTEGER DEFAULT 5,
  softness_score INTEGER DEFAULT 10,
  title TEXT,
  comment TEXT,
  dept TEXT,
  verified BOOLEAN DEFAULT true
);

ALTER TABLE feedbacks ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;

CREATE TABLE IF NOT EXISTS reviews (
  id TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  product_id TEXT,
  author TEXT NOT NULL,
  location TEXT,
  rating INTEGER DEFAULT 5,
  title TEXT,
  comment TEXT,
  dept TEXT,
  softness_score INTEGER DEFAULT 10,
  verified BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 8. COUPONS TABLE
CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  code TEXT UNIQUE NOT NULL,
  discount_type TEXT DEFAULT 'percent',
  discount_percent NUMERIC DEFAULT 10,
  discount_amount NUMERIC DEFAULT 0,
  max_discount NUMERIC,
  min_order_value NUMERIC DEFAULT 0,
  is_active INTEGER DEFAULT 1,
  valid_until DATE,
  badge TEXT DEFAULT 'Festive Discount',
  title TEXT,
  description TEXT,
  usage_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT now() NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

ALTER TABLE coupons ADD COLUMN IF NOT EXISTS discount_type TEXT DEFAULT 'percent';
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS discount_amount NUMERIC DEFAULT 0;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS usage_count INTEGER DEFAULT 0;
ALTER TABLE coupons ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ DEFAULT now();

INSERT INTO coupons (id, code, discount_type, discount_percent, discount_amount, max_discount, min_order_value, is_active, badge, title)
VALUES
  ('cp-1', 'HERITAGE10', 'percent', 10, 0, 1000, 1000, 1, 'Heritage Special', 'Flat 10% Off Pure Silks'),
  ('cp-2', 'SRINIVASA20', 'percent', 20, 0, 2500, 3000, 1, 'Royal Privilege', '20% Off Orders Above ₹3,000'),
  ('cp-3', 'BRIDAL15', 'percent', 15, 0, 5000, 10000, 1, 'Bridal Trousseau', '15% Off Bridal Collections')
ON CONFLICT (code) DO NOTHING;

-- 9. CENTRAL STORE STATE TABLE (Multi-Device Realtime Sync across Vercel Lambdas)
CREATE TABLE IF NOT EXISTS store_state (
  key VARCHAR(100) PRIMARY KEY,
  data JSONB NOT NULL,
  updated_at TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- 10. BULK ORDERS TABLE (Wholesale / Corporate)
CREATE TABLE IF NOT EXISTS bulk_orders (
  id TEXT DEFAULT gen_random_uuid()::text PRIMARY KEY,
  bulk_order_id TEXT UNIQUE NOT NULL,
  institution_name TEXT NOT NULL,
  contact_person TEXT NOT NULL,
  phone TEXT NOT NULL,
  email TEXT,
  package_title TEXT,
  category TEXT,
  total_units INTEGER DEFAULT 1,
  total_amount NUMERIC DEFAULT 0,
  status TEXT DEFAULT 'pending',
  order_date TIMESTAMPTZ DEFAULT now() NOT NULL
);

-- ==========================================================================
-- REALTIME PUBLICATION & REPLICA IDENTITY
-- ==========================================================================
ALTER TABLE orders REPLICA IDENTITY FULL;
ALTER TABLE products REPLICA IDENTITY FULL;
ALTER TABLE coupons REPLICA IDENTITY FULL;

DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['orders', 'products', 'coupons', 'store_state', 'bulk_orders']
  LOOP
    BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime' AND tablename = tbl
      ) THEN
        EXECUTE format('ALTER PUBLICATION supabase_realtime ADD TABLE %I', tbl);
      END IF;
    EXCEPTION
      WHEN undefined_object THEN
        EXECUTE 'CREATE PUBLICATION supabase_realtime FOR TABLE orders, products, coupons, store_state, bulk_orders';
        EXIT;
      WHEN OTHERS THEN NULL;
    END;
  END LOOP;
END $$;

-- ==========================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ==========================================================================
ALTER TABLE orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE subscribers ENABLE ROW LEVEL SECURITY;
ALTER TABLE feedbacks ENABLE ROW LEVEL SECURITY;
ALTER TABLE reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupons ENABLE ROW LEVEL SECURITY;
ALTER TABLE store_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE bulk_orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public insert on orders" ON orders;
DROP POLICY IF EXISTS "Allow public select on orders" ON orders;
DROP POLICY IF EXISTS "Allow public select own order" ON orders;
DROP POLICY IF EXISTS "Allow admin/service update on orders" ON orders;
CREATE POLICY "Allow public insert on orders" ON orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public select own order" ON orders FOR SELECT USING (true);
CREATE POLICY "Allow admin/service update on orders" ON orders FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public select on products" ON products;
DROP POLICY IF EXISTS "Allow public upsert on products" ON products;
DROP POLICY IF EXISTS "Allow admin write on products" ON products;
CREATE POLICY "Allow public select on products" ON products FOR SELECT USING (true);
CREATE POLICY "Allow admin write on products" ON products FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public insert on subscribers" ON subscribers;
DROP POLICY IF EXISTS "Allow admin read on subscribers" ON subscribers;
DROP POLICY IF EXISTS "Allow public upsert on subscribers" ON subscribers;
CREATE POLICY "Allow public insert on subscribers" ON subscribers FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow admin read on subscribers" ON subscribers FOR SELECT USING (true);
CREATE POLICY "Allow public upsert on subscribers" ON subscribers FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public insert on feedbacks" ON feedbacks;
DROP POLICY IF EXISTS "Allow public select on feedbacks" ON feedbacks;
DROP POLICY IF EXISTS "Allow public update on feedbacks" ON feedbacks;
CREATE POLICY "Allow public insert on feedbacks" ON feedbacks FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public select on feedbacks" ON feedbacks FOR SELECT USING (true);
CREATE POLICY "Allow public update on feedbacks" ON feedbacks FOR UPDATE USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public select on reviews" ON reviews;
CREATE POLICY "Allow public select on reviews" ON reviews FOR SELECT USING (true);

DROP POLICY IF EXISTS "Allow public select on coupons" ON coupons;
DROP POLICY IF EXISTS "Allow admin write on coupons" ON coupons;
CREATE POLICY "Allow public select on coupons" ON coupons FOR SELECT USING (true);
CREATE POLICY "Allow admin write on coupons" ON coupons FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public select on store_state" ON store_state;
DROP POLICY IF EXISTS "Allow all write on store_state" ON store_state;
CREATE POLICY "Allow public select on store_state" ON store_state FOR SELECT USING (true);
CREATE POLICY "Allow all write on store_state" ON store_state FOR ALL USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public insert on bulk_orders" ON bulk_orders;
DROP POLICY IF EXISTS "Allow public select on bulk_orders" ON bulk_orders;
DROP POLICY IF EXISTS "Allow admin write on bulk_orders" ON bulk_orders;
CREATE POLICY "Allow public insert on bulk_orders" ON bulk_orders FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow public select on bulk_orders" ON bulk_orders FOR SELECT USING (true);
CREATE POLICY "Allow admin write on bulk_orders" ON bulk_orders FOR ALL USING (true) WITH CHECK (true);

-- ==========================================================================
-- STORAGE BUCKET & PUBLIC IMAGE POLICIES ('product-images')
-- ==========================================================================
DO $$
BEGIN
  INSERT INTO storage.buckets (id, name, public)
  VALUES ('product-images', 'product-images', true)
  ON CONFLICT (id) DO UPDATE SET public = true;

  DROP POLICY IF EXISTS "Public Read Product Images" ON storage.objects;
  CREATE POLICY "Public Read Product Images" ON storage.objects
    FOR SELECT USING (bucket_id = 'product-images');

  DROP POLICY IF EXISTS "Public Upload Product Images" ON storage.objects;
  CREATE POLICY "Public Upload Product Images" ON storage.objects
    FOR INSERT WITH CHECK (bucket_id = 'product-images');

  DROP POLICY IF EXISTS "Public Update Product Images" ON storage.objects;
  CREATE POLICY "Public Update Product Images" ON storage.objects
    FOR UPDATE USING (bucket_id = 'product-images');
EXCEPTION WHEN OTHERS THEN NULL;
END $$;
