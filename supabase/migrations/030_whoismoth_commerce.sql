-- Whoismoth Commerce Platform (v1 Germany/EU Travel Accessories + expandable multi-market model)
-- Strictly additive PostgreSQL migration preserving existing auth/users tables.

CREATE TABLE IF NOT EXISTS wm_businesses (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  session_key TEXT NOT NULL DEFAULT '',
  brand_name TEXT NOT NULL,
  tagline TEXT NOT NULL DEFAULT '',
  prompt TEXT NOT NULL DEFAULT '',
  entry_mode TEXT NOT NULL DEFAULT 'build' CHECK (entry_mode IN ('discover', 'product', 'build')),
  source_opportunity_id TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Travel accessories',
  market_country TEXT NOT NULL DEFAULT 'DE',
  market_region TEXT NOT NULL DEFAULT 'Bavaria',
  market_city TEXT NOT NULL DEFAULT 'Munich',
  currency TEXT NOT NULL DEFAULT 'EUR',
  active_locale TEXT NOT NULL DEFAULT 'en' CHECK (active_locale IN ('en', 'de')),
  active_direction TEXT NOT NULL DEFAULT 'minimal' CHECK (active_direction IN ('premium', 'playful', 'minimal')),
  status TEXT NOT NULL DEFAULT 'generating' CHECK (status IN ('generating', 'draft', 'ready', 'published', 'suspended')),
  ai_provider TEXT NOT NULL DEFAULT 'demo' CHECK (ai_provider IN ('gemini', 'demo')),
  directions_json TEXT NOT NULL DEFAULT '{}',
  config_json TEXT NOT NULL DEFAULT '{}',
  localized_json TEXT NOT NULL DEFAULT '{}',
  seo_json TEXT NOT NULL DEFAULT '{}',
  legal_drafts_json TEXT NOT NULL DEFAULT '{}',
  identity_json TEXT NOT NULL DEFAULT '{}',
  payments_json TEXT NOT NULL DEFAULT '{}',
  version_history_json TEXT NOT NULL DEFAULT '[]',
  custom_domain TEXT NOT NULL DEFAULT '',
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wm_businesses_user ON wm_businesses(user_id, updated_at);
CREATE INDEX IF NOT EXISTS wm_businesses_session ON wm_businesses(session_key, updated_at);
CREATE INDEX IF NOT EXISTS wm_businesses_status ON wm_businesses(status, updated_at);

CREATE TABLE IF NOT EXISTS wm_generation_jobs (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES wm_businesses(id) ON DELETE CASCADE,
  user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  session_key TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'running', 'completed', 'failed')),
  current_step INTEGER NOT NULL DEFAULT 0,
  total_steps INTEGER NOT NULL DEFAULT 12,
  steps_json TEXT NOT NULL DEFAULT '[]',
  error_message TEXT NOT NULL DEFAULT '',
  attempts INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wm_gen_jobs_business ON wm_generation_jobs(business_id);
CREATE INDEX IF NOT EXISTS wm_gen_jobs_status ON wm_generation_jobs(status, updated_at);

CREATE TABLE IF NOT EXISTS wm_opportunities (
  id TEXT PRIMARY KEY,
  country TEXT NOT NULL DEFAULT 'DE',
  region TEXT NOT NULL DEFAULT 'Bavaria',
  city TEXT NOT NULL DEFAULT 'Munich',
  category TEXT NOT NULL DEFAULT 'Travel accessories',
  title TEXT NOT NULL,
  title_de TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  demand_label TEXT NOT NULL DEFAULT 'Estimated',
  competition_label TEXT NOT NULL DEFAULT 'Moderate',
  overall_score INTEGER NOT NULL DEFAULT 70,
  price_min_cents INTEGER NOT NULL DEFAULT 2500,
  price_max_cents INTEGER NOT NULL DEFAULT 9500,
  est_margin_pct INTEGER NOT NULL DEFAULT 32,
  data_status TEXT NOT NULL DEFAULT 'Estimated' CHECK (data_status IN ('Verified', 'Estimated', 'AI hypothesis')),
  confidence TEXT NOT NULL DEFAULT 'Medium',
  source_name TEXT NOT NULL DEFAULT '',
  source_date TEXT NOT NULL DEFAULT '',
  metrics_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wm_opps_region ON wm_opportunities(country, region, city);

CREATE TABLE IF NOT EXISTS wm_products (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES wm_businesses(id) ON DELETE CASCADE,
  slug TEXT NOT NULL,
  title TEXT NOT NULL,
  title_de TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  description_de TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Travel accessories',
  image_url TEXT NOT NULL DEFAULT '',
  image_is_ai INTEGER NOT NULL DEFAULT 1,
  image_approved INTEGER NOT NULL DEFAULT 0,
  supplier_name TEXT NOT NULL DEFAULT '',
  supplier_url TEXT NOT NULL DEFAULT '',
  supplier_cost_cents INTEGER NOT NULL DEFAULT 0,
  shipping_cost_cents INTEGER NOT NULL DEFAULT 490,
  payment_fee_pct DOUBLE PRECISION NOT NULL DEFAULT 2.9,
  vat_pct DOUBLE PRECISION NOT NULL DEFAULT 19.0,
  return_rate_pct DOUBLE PRECISION NOT NULL DEFAULT 4.0,
  ad_cost_cents INTEGER NOT NULL DEFAULT 600,
  retail_price_cents INTEGER NOT NULL DEFAULT 3900,
  stock_qty INTEGER NOT NULL DEFAULT 25,
  delivery_days_min INTEGER NOT NULL DEFAULT 4,
  delivery_days_max INTEGER NOT NULL DEFAULT 8,
  moq INTEGER NOT NULL DEFAULT 1,
  certificates TEXT NOT NULL DEFAULT '',
  image_rights_note TEXT NOT NULL DEFAULT 'Verify supplier rights or use approved original photo before launch.',
  sample_ordered INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (business_id, slug)
);
CREATE INDEX IF NOT EXISTS wm_products_biz ON wm_products(business_id, position);

CREATE TABLE IF NOT EXISTS wm_store_orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  business_id TEXT NOT NULL REFERENCES wm_businesses(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_email TEXT NOT NULL,
  shipping_address_json TEXT NOT NULL DEFAULT '{}',
  items_json TEXT NOT NULL DEFAULT '[]',
  subtotal_cents INTEGER NOT NULL DEFAULT 0,
  shipping_cents INTEGER NOT NULL DEFAULT 0,
  vat_cents INTEGER NOT NULL DEFAULT 0,
  total_cents INTEGER NOT NULL DEFAULT 0,
  currency TEXT NOT NULL DEFAULT 'EUR',
  payment_status TEXT NOT NULL DEFAULT 'demo_paid' CHECK (payment_status IN ('pending', 'paid', 'demo_paid', 'refunded')),
  fulfilment_status TEXT NOT NULL DEFAULT 'unfulfilled' CHECK (fulfilment_status IN ('unfulfilled', 'processing', 'shipped', 'delivered', 'returned', 'cancelled')),
  tracking_number TEXT NOT NULL DEFAULT '',
  carrier TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  is_demo INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wm_orders_biz ON wm_store_orders(business_id, created_at);

CREATE TABLE IF NOT EXISTS wm_store_events (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES wm_businesses(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (event_type IN ('visit', 'product_view', 'add_to_cart', 'checkout_start', 'purchase')),
  product_id TEXT NOT NULL DEFAULT '',
  session_id TEXT NOT NULL DEFAULT '',
  consent_granted INTEGER NOT NULL DEFAULT 0,
  meta_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wm_events_biz ON wm_store_events(business_id, event_type, created_at);

CREATE TABLE IF NOT EXISTS wm_marketing_assets (
  id TEXT PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES wm_businesses(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('launch_plan', 'social_post', 'email', 'ad_angle', 'seo_meta')),
  title TEXT NOT NULL,
  locale TEXT NOT NULL DEFAULT 'en' CHECK (locale IN ('en', 'de')),
  content TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS wm_marketing_biz ON wm_marketing_assets(business_id, kind);

CREATE TABLE IF NOT EXISTS wm_subscriptions (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  plan TEXT NOT NULL DEFAULT 'free' CHECK (plan IN ('free', 'starter', 'growth', 'agency')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'past_due', 'canceled', 'trialing')),
  whop_membership_id TEXT NOT NULL DEFAULT '',
  whop_product_id TEXT NOT NULL DEFAULT '',
  store_limit INTEGER NOT NULL DEFAULT 1,
  ai_budget_monthly INTEGER NOT NULL DEFAULT 25,
  ai_used_monthly INTEGER NOT NULL DEFAULT 0,
  period_end TEXT,
  updated_at TEXT NOT NULL
);

DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'wm_businesses',
    'wm_generation_jobs',
    'wm_opportunities',
    'wm_products',
    'wm_store_orders',
    'wm_store_events',
    'wm_marketing_assets',
    'wm_subscriptions'
  ]
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
      EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', t);
    END IF;
  END LOOP;
END $$;
