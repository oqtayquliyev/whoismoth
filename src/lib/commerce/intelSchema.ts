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

  // Non-fatal indexes for fast lookup on large catalogs
  const indexes = [
    'CREATE INDEX IF NOT EXISTS idx_wm_taxonomy_parent ON wm_taxonomy_nodes (parent_id)',
    'CREATE INDEX IF NOT EXISTS idx_wm_taxonomy_group ON wm_taxonomy_nodes (group_name)',
    'CREATE INDEX IF NOT EXISTS idx_wm_catalog_cat ON wm_product_catalog (category, country)',
    'CREATE INDEX IF NOT EXISTS idx_wm_obs_subject ON wm_market_observations (subject_id, country)',
    'CREATE INDEX IF NOT EXISTS idx_wm_saved_user ON wm_saved_opportunities (user_id)',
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
