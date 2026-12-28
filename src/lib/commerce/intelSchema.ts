// Server-only scalable intelligence schema & honest external source registry.
// Additive IF NOT EXISTS tables compatible with both Postgres and SQLite.
// Does not modify existing migrations or EXPECTED_SCHEMA.
import type { Db } from '../db.ts';

let ensuredFor: WeakSet<Db> = new WeakSet();

export async function ensureIntelTables(db: Db): Promise<void> {
  if (ensuredFor.has(db)) return;

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_taxonomy_nodes (
      id TEXT PRIMARY KEY,
      parent_id TEXT,
      level INTEGER NOT NULL,
      slug TEXT NOT NULL,
      name TEXT NOT NULL,
      group_name TEXT NOT NULL DEFAULT '',
      seasonality TEXT NOT NULL DEFAULT 'Year-round',
      basis TEXT NOT NULL DEFAULT 'Estimated',
      updated_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_product_catalog (
      id TEXT PRIMARY KEY,
      taxonomy_id TEXT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'WW',
      currency TEXT NOT NULL DEFAULT 'USD',
      price_min_cents INTEGER NOT NULL DEFAULT 0,
      price_max_cents INTEGER NOT NULL DEFAULT 0,
      media_url TEXT NOT NULL DEFAULT '',
      media_source TEXT NOT NULL DEFAULT '',
      data_status TEXT NOT NULL DEFAULT 'Estimated',
      updated_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_market_observations (
      id TEXT PRIMARY KEY,
      subject_id TEXT NOT NULL,
      country TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      metric_key TEXT NOT NULL,
      metric_value REAL,
      confidence TEXT NOT NULL DEFAULT 'low',
      basis TEXT NOT NULL DEFAULT 'Estimated',
      source_name TEXT NOT NULL DEFAULT 'Whoismoth benchmark model',
      observed_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_saved_opportunities (
      user_id TEXT NOT NULL,
      opportunity_id TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      saved_at TEXT NOT NULL,
      PRIMARY KEY (user_id, opportunity_id)
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_research_jobs (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      query_text TEXT NOT NULL,
      country TEXT NOT NULL DEFAULT 'WW',
      status TEXT NOT NULL DEFAULT 'queued',
      source_summary TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_brand_kits (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      direction_id TEXT NOT NULL,
      category_code TEXT NOT NULL,
      brand_name TEXT NOT NULL,
      kit_json TEXT NOT NULL,
      applied INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_source_listings (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      session_key TEXT NOT NULL DEFAULT '',
      source_id TEXT NOT NULL,
      source_name TEXT NOT NULL,
      external_id TEXT NOT NULL DEFAULT '',
      title TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      supplier_name TEXT NOT NULL DEFAULT '',
      supplier_country TEXT NOT NULL DEFAULT '',
      listing_url TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      image_rights_json TEXT NOT NULL DEFAULT '{}',
      unit_price_cents INTEGER NOT NULL DEFAULT 0,
      shipping_cents INTEGER NOT NULL DEFAULT 0,
      duties_cents INTEGER NOT NULL DEFAULT 0,
      tax_cents INTEGER NOT NULL DEFAULT 0,
      currency TEXT NOT NULL DEFAULT 'EUR',
      moq INTEGER NOT NULL DEFAULT 1,
      delivery_days_min INTEGER NOT NULL DEFAULT 5,
      delivery_days_max INTEGER NOT NULL DEFAULT 14,
      dropship_supported INTEGER NOT NULL DEFAULT 0,
      private_label_supported INTEGER NOT NULL DEFAULT 0,
      variants_json TEXT NOT NULL DEFAULT '[]',
      specs_json TEXT NOT NULL DEFAULT '{}',
      cost_basis TEXT NOT NULL DEFAULT 'estimated',
      is_demo INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_import_history (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      listing_id TEXT NOT NULL,
      source_id TEXT NOT NULL,
      source_name TEXT NOT NULL,
      permission_status TEXT NOT NULL DEFAULT 'Restricted - preview only',
      imported_by TEXT,
      created_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_source_cache (
      cache_key TEXT PRIMARY KEY,
      source_id TEXT NOT NULL,
      payload_json TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_source_configs (
      source_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      priority INTEGER NOT NULL DEFAULT 50,
      rate_limit_per_min INTEGER NOT NULL DEFAULT 30,
      updated_by TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_research_runs (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL DEFAULT '',
      user_id TEXT,
      trigger_type TEXT NOT NULL DEFAULT 'generation',
      prompt TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT '',
      target_country TEXT NOT NULL DEFAULT 'WW',
      status TEXT NOT NULL DEFAULT 'queued',
      activated_sources_json TEXT NOT NULL DEFAULT '[]',
      tasks_json TEXT NOT NULL DEFAULT '[]',
      products_found INTEGER NOT NULL DEFAULT 0,
      images_retrieved INTEGER NOT NULL DEFAULT 0,
      products_imported INTEGER NOT NULL DEFAULT 0,
      failed_requests INTEGER NOT NULL DEFAULT 0,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      est_api_cost_cents INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_component_overrides (
      component_id TEXT PRIMARY KEY,
      enabled INTEGER NOT NULL DEFAULT 1,
      weight INTEGER NOT NULL DEFAULT 50,
      tags_json TEXT NOT NULL DEFAULT '[]',
      custom_name TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL
    )
  `);

  await db.run(`
    CREATE TABLE IF NOT EXISTS wm_assembled_designs (
      id TEXT PRIMARY KEY,
      business_id TEXT NOT NULL,
      seed TEXT NOT NULL,
      signature_hash TEXT NOT NULL,
      recipe_json TEXT NOT NULL,
      created_at TEXT NOT NULL
    )
  `);

  // Non-fatal indexes for fast lookup on large catalogs
  const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_wm_taxonomy_parent ON wm_taxonomy_nodes (parent_id)',
    'CREATE INDEX IF NOT EXISTS idx_wm_taxonomy_group ON wm_taxonomy_nodes (group_name)',
    'CREATE INDEX IF NOT EXISTS idx_wm_catalog_cat ON wm_product_catalog (category, country)',
    'CREATE INDEX IF NOT EXISTS idx_wm_obs_subject ON wm_market_observations (subject_id, country)',
    'CREATE INDEX IF NOT EXISTS idx_wm_saved_user ON wm_saved_opportunities (user_id)',
    'CREATE INDEX IF NOT EXISTS idx_wm_brand_kits_biz ON wm_brand_kits (business_id)',
    'CREATE INDEX IF NOT EXISTS idx_wm_source_listings_src ON wm_source_listings (source_id, category)',
    'CREATE INDEX IF NOT EXISTS idx_wm_import_hist_biz ON wm_import_history (business_id)',
    'CREATE INDEX IF NOT EXISTS idx_wm_research_runs_biz ON wm_research_runs (business_id, created_at)',
    'CREATE INDEX IF NOT EXISTS idx_wm_assembled_biz ON wm_assembled_designs (business_id)',
    'CREATE INDEX IF NOT EXISTS idx_wm_assembled_sig ON wm_assembled_designs (signature_hash)',
  ];
  for (const sql of indexes) {
    try {
      await db.run(sql);
    } catch {
      // Ignore if dialect index creation races
    }
  }

  ensuredFor.add(db);
}

export interface IntelSourceStatus {
  id: string;
  name: string;
  category: 'Search & Trends' | 'Supplier API' | 'Marketplace' | 'Model';
  connected: boolean;
  statusLabel: 'Active' | 'Configured' | 'Not connected';
  envVar: string;
  note: string;
}

export function getExternalIntelSources(): IntelSourceStatus[] {
  const hasTrends = Boolean(process.env.SERPAPI_KEY || process.env.GOOGLE_TRENDS_API_KEY);
  const hasAli = Boolean(process.env.ALIEXPRESS_APP_KEY);
  const hasAmazon = Boolean(process.env.AMAZON_PAAPI_KEY);
  const hasEbay = Boolean(process.env.EBAY_APP_ID);
  const hasCj = Boolean(process.env.CJDROPSHIPPING_API_KEY);

  return [
    {
      id: 'whoismoth_model',
      name: 'Whoismoth benchmark taxonomy',
      category: 'Model',
      connected: true,
      statusLabel: 'Active',
      envVar: 'Built-in',
      note: '50-sector catalog and structured scoring model (estimated indicators clearly labeled).',
    },
    {
      id: 'google_trends',
      name: 'Google Trends / SerpApi',
      category: 'Search & Trends',
      connected: hasTrends,
      statusLabel: hasTrends ? 'Configured' : 'Not connected',
      envVar: 'SERPAPI_KEY / GOOGLE_TRENDS_API_KEY',
      note: hasTrends
        ? 'Key detected — ready to enrich search-interest curves.'
        : 'Awaiting API key. Search-interest series currently use illustrative curves.',
    },
    {
      id: 'cjdropshipping',
      name: 'CJdropshipping Official API',
      category: 'Supplier API',
      connected: hasCj,
      statusLabel: hasCj ? 'Configured' : 'Not connected',
      envVar: 'CJDROPSHIPPING_API_KEY',
      note: hasCj
        ? 'Key detected — live SKU quotes and shipping weights supported.'
        : 'Awaiting API key. Supplier table shows general channel benchmarks.',
    },
    {
      id: 'aliexpress',
      name: 'AliExpress Affiliate API',
      category: 'Supplier API',
      connected: hasAli,
      statusLabel: hasAli ? 'Configured' : 'Not connected',
      envVar: 'ALIEXPRESS_APP_KEY',
      note: hasAli ? 'Key detected for authorized product search.' : 'Awaiting official affiliate API credentials.',
    },
    {
      id: 'amazon',
      name: 'Amazon PA-API 5.0',
      category: 'Marketplace',
      connected: hasAmazon,
      statusLabel: hasAmazon ? 'Configured' : 'Not connected',
      envVar: 'AMAZON_PAAPI_KEY',
      note: hasAmazon ? 'Key detected for authorized catalog pricing.' : 'Awaiting PA-API approval and key.',
    },
    {
      id: 'ebay',
      name: 'eBay Browse API',
      category: 'Marketplace',
      connected: hasEbay,
      statusLabel: hasEbay ? 'Configured' : 'Not connected',
      envVar: 'EBAY_APP_ID',
      note: hasEbay ? 'Key detected for active listing comps.' : 'Awaiting developer App ID.',
    },
  ];
}
