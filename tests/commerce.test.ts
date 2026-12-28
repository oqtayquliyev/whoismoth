import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import type { Db } from '../src/lib/db.ts';
import { calcUnitEconomics } from '../src/lib/commerce/types.ts';
import { SEED_OPPORTUNITIES, filterOpportunities } from '../src/lib/commerce/market.ts';
import { applyPlainEnglishCommand, generateBusinessBundle } from '../src/lib/commerce/generator.ts';
import { evaluateReadiness } from '../src/lib/commerce/readiness.ts';
import { BRAND_TAXONOMY, recommendBrandDirections } from '../src/lib/commerce/brandEngine.ts';
import { calculateLandedCost, getAllSourceAdapters, validateSafeExternalUrl } from '../src/lib/commerce/sourceAdapters.ts';
import { PRODUCT_DISCOVERY_FETCHERS, MARKET_RESEARCH_FETCHERS, listResearchSourceStates, selectRelevantSources } from '../src/lib/commerce/researchEngine.ts';
import { COMPONENT_FAMILY_COUNTS, HIDDEN_COMPONENT_LIBRARY } from '../src/lib/commerce/componentLibrary.ts';
import { assembleUniqueStoreDesign } from '../src/lib/commerce/designAssembler.ts';
import {
  createAndGenerateBusiness,
  createPublicStoreOrder,
  getBusinessForOwner,
  listBusinessOrders,
  listBusinessProducts,
  retryGenerationJob,
  updateOrderFulfilment,
} from '../src/lib/commerce/store.ts';

function makeInMemoryDb(): Db {
  const load = (process as unknown as { getBuiltinModule?: (id: string) => unknown }).getBuiltinModule!;
  const sqlite = load('node:sqlite') as {
    DatabaseSync: new (file: string) => {
      exec(sql: string): void;
      prepare(sql: string): {
        all(...p: unknown[]): Record<string, unknown>[];
        get(...p: unknown[]): Record<string, unknown> | undefined;
        run(...p: unknown[]): { changes: number | bigint };
      };
    };
  };
  const raw = new sqlite.DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = OFF;');
  raw.exec('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TEXT NOT NULL)');
  const files = fs.readdirSync('migrations').filter((f) => f.endsWith('.sql')).sort();
  for (const f of files) {
    raw.exec(fs.readFileSync(path.join('migrations', f), 'utf8'));
    raw.prepare('INSERT INTO schema_migrations (name, applied_at) VALUES (?, ?)').run(f, new Date().toISOString());
  }
  raw.exec('PRAGMA foreign_keys = ON;');

  const norm = (params: unknown[]) => params.map((p) => (typeof p === 'boolean' ? (p ? 1 : 0) : p === undefined ? null : p));
  const db: Db = {
    kind: 'sqlite',
    async all<T>(sql: string, params: unknown[] = []) {
      return raw.prepare(sql).all(...norm(params)).map((r) => ({ ...r })) as T[];
    },
    async get<T>(sql: string, params: unknown[] = []) {
      const row = raw.prepare(sql).get(...norm(params));
      return (row ? { ...row } : undefined) as T | undefined;
    },
    async run(sql: string, params: unknown[] = []) {
      return Number(raw.prepare(sql).run(...norm(params)).changes);
    },
    async tx<T>(fn: (d: Db) => Promise<T>) {
      return fn(db);
    },
  };
  return db;
}

test('unit economics accurately deducts German 19% VAT, shipping, fees, returns, and ads', () => {
  const econ = calcUnitEconomics({
    retail_price_cents: 7900,
    supplier_cost_cents: 2450,
    shipping_cost_cents: 590,
    payment_fee_pct: 2.9,
    vat_pct: 19,
    return_rate_pct: 4,
    ad_cost_cents: 950,
  });
  assert.equal(econ.retailCents, 7900);
  assert.ok(econ.vatCents > 1200 && econ.vatCents < 1300);
  assert.equal(econ.netRevenueCents + econ.vatCents, 7900);
  assert.ok(econ.netProfitCents > 0);
  assert.ok(econ.netMarginPct > 15 && econ.netMarginPct < 45);
});

test('regional opportunities carry honest data labels and filter by city/region', () => {
  assert.ok(SEED_OPPORTUNITIES.length >= 5);
  for (const o of SEED_OPPORTUNITIES) {
    assert.ok(['Verified', 'Estimated', 'AI hypothesis'].includes(o.data_status));
    assert.ok(o.source_name.length > 0);
    assert.ok(o.source_date.length > 0);
  }
  const munich = filterOpportunities(SEED_OPPORTUNITIES, { region: 'Bavaria' });
  assert.ok(munich.every((o) => o.city === 'Munich'));
});

test('generator creates 3 distinct brand directions and safe plain-English command updates', async () => {
  const bundle = await generateBusinessBundle({
    prompt: 'Affordable premium travel accessories in Munich',
    entryMode: 'build',
    city: 'Munich',
  });
  const dirs = [bundle.directions.premium, bundle.directions.playful, bundle.directions.minimal];
  const validLayouts = new Set(['editorial', 'bold-cards', 'airy-grid']);
  for (const d of dirs) {
    assert.ok(validLayouts.has(d.layoutStyle), `unexpected layoutStyle: ${d.layoutStyle}`);
    assert.ok(d.brandKit?.id, 'each generated direction must carry a brandKit id');
  }
  assert.equal(new Set(dirs.map((d) => d.brandKit?.id)).size, 3, 'all 3 brand directions must be distinct');
  assert.equal(new Set(dirs.map((d) => d.brandKit?.category)).size, 3, 'all 3 brand directions must span distinct categories');
  assert.notEqual(bundle.directions.premium.name, bundle.directions.playful.name);
  assert.ok(bundle.products.length >= 5 && bundle.products.length <= 10);
});

test('100-direction Brand Engine and 17-adapter Product Source Fetcher guardrails', () => {
  assert.equal(BRAND_TAXONOMY.length, 100, 'brand taxonomy must contain exactly 100 directions');
  assert.equal(new Set(BRAND_TAXONOMY.map((b) => b.id)).size, 100, 'all 100 brand IDs must be unique');

  const recs = recommendBrandDirections({
    prompt: 'Minimal architectural ceramics studio in Berlin',
    industry: 'Home & Living',
    country: 'DE',
    count: 3,
  });
  assert.equal(recs.length, 3);
  assert.equal(new Set(recs.map((r) => r.category)).size, 3);

  const adapters = getAllSourceAdapters();
  assert.equal(adapters.length, 17, 'source registry must expose all 17 marketplace & supplier adapters');

  assert.equal(validateSafeExternalUrl('http://127.0.0.1/secret').ok, false);
  assert.equal(validateSafeExternalUrl('http://localhost:3000/admin').ok, false);
  assert.equal(validateSafeExternalUrl('http://169.254.169.254/latest/meta-data/').ok, false);
  assert.equal(validateSafeExternalUrl('javascript:alert(1)').ok, false);
  assert.equal(validateSafeExternalUrl('https://example-supplier.com/product/123').ok, true);

  const landed = calculateLandedCost({
    unitPriceCents: 1000,
    shippingCents: 300,
    supplierCountry: 'CN',
    destinationCountry: 'DE',
    basis: 'estimated',
  });
  assert.ok(landed.totalLandedCents > 1300, 'non-EU import should include estimated duties/tax/handling');
  assert.equal(landed.basis, 'estimated');
});

test('Master Prompt 08: 20+16 research fetchers, 400 hidden components, deterministic assembly & relevance filtering', async () => {
  assert.equal(PRODUCT_DISCOVERY_FETCHERS.length, 20, 'expected 20 product discovery fetchers');
  assert.equal(MARKET_RESEARCH_FETCHERS.length, 16, 'expected 16 market research fetchers');
  assert.equal(HIDDEN_COMPONENT_LIBRARY.length, 400, 'expected 400 hidden components (50 x 8 families)');
  assert.equal(new Set(HIDDEN_COMPONENT_LIBRARY.map((c) => c.id)).size, 400, 'all 400 component IDs must be unique');
  for (const [family, count] of Object.entries(COMPONENT_FAMILY_COUNTS)) {
    assert.equal(count, 50, `family ${family} must have exactly 50 variations`);
  }

  const db = makeInMemoryDb();
  const sources = await listResearchSourceStates(db);
  const petSources = selectRelevantSources(sources, 'Ergonomic dog travel bowl and leash', 'Pet accessories');
  assert.ok(!petSources.some((s) => s.id === 'pf_indiamart'), 'pet store should skip unrelated textile/industrial B2B source');

  const r1 = await assembleUniqueStoreDesign(db, {
    businessId: 'biz_test_1',
    prompt: 'Minimal leather travel accessories',
    category: 'Travel',
    seed: 'fixed-seed-abc',
  });
  const r2 = await assembleUniqueStoreDesign(db, {
    businessId: 'biz_test_1',
    prompt: 'Minimal leather travel accessories',
    category: 'Travel',
    seed: 'fixed-seed-abc',
  });
  assert.equal(r1.heroComposition, r2.heroComposition, 'same seed must assemble consistently');
  assert.equal(r1.navLayout, r2.navLayout);
  const r3 = await assembleUniqueStoreDesign(db, {
    businessId: 'biz_test_1',
    prompt: 'Minimal leather travel accessories',
    category: 'Travel',
    seed: 'fixed-seed-def',
    previousRecipe: r1,
    regenerateSection: 'button',
  });
  assert.equal(r3.heroComposition, r1.heroComposition, 'single-section regen must preserve untouched hero');
});

test('owner isolation, resumable generation retry, orders, and fulfilment work end-to-end', async () => {
  const g = globalThis as unknown as { __wmDb?: Promise<Db> };
  const prevDb = g.__wmDb;
  const db = makeInMemoryDb();
  g.__wmDb = Promise.resolve(db);

  try {
    const now = new Date().toISOString();
    await db.run(
      "INSERT INTO users (id, email, name, handle, password_hash, email_verified_at, created_at) VALUES (?, ?, ?, ?, 'hash', ?, ?), (?, ?, ?, ?, 'hash', ?, ?)",
      ['seller_a', 'a@example.de', 'Seller A', 'sellera', now, now, 'seller_b', 'b@example.de', 'Seller B', 'sellerb', now, now],
    );

    const ownerA = { userId: 'seller_a', sessionKey: '' };
    const ownerB = { userId: 'seller_b', sessionKey: '' };

    // Simulate a failure at step 6 to verify resumable retry
    const gen = await createAndGenerateBusiness({
      owner: ownerA,
      prompt: 'Minimal travel accessories in Munich',
      entryMode: 'build',
      city: 'Munich',
      simulateFailAtStep: 6,
    });
    assert.equal(gen.job.status, 'failed');
    assert.equal(gen.job.current_step, 6);

    const retried = await retryGenerationJob(gen.business.id, ownerA);
    assert.ok(retried);
    assert.equal(retried.status, 'completed');
    assert.equal(retried.current_step, 12);

    // Strict seller isolation: Seller B must NOT read Seller A's business, products, or orders
    assert.equal(await getBusinessForOwner(gen.business.id, ownerB), null);
    assert.equal(await listBusinessProducts(gen.business.id, ownerB), null);
    assert.equal(await listBusinessOrders(gen.business.id, ownerB), null);

    // Plain-English command switches direction & locale safely
    const cmdRes = applyPlainEnglishCommand(gen.business, 'switch to playful and change language to german');
    assert.equal(cmdRes.patch.active_direction, 'playful');
    assert.equal(cmdRes.patch.active_locale, 'de');

    // Readiness gate blocks publishing until mandatory items & paid plan are ready
    const report = evaluateReadiness(gen.business, gen.products, { canPublishPlan: false });
    assert.equal(report.canPublish, false);

    // Public buyer checkout creates a Demo order visible only to Seller A
    const checkout = await createPublicStoreOrder({
      slug: gen.business.slug,
      customerName: 'Anna Weber',
      customerEmail: 'anna@example.de',
      address: { street: 'Leopoldstr. 12', city: 'Munich', postalCode: '80802', country: 'DE' },
      items: [{ product_id: gen.products[0].id, qty: 2 }],
    });
    assert.ok(checkout.order);
    assert.equal(checkout.order.is_demo, 1);

    const ordersA = await listBusinessOrders(gen.business.id, ownerA);
    assert.equal(ordersA?.length, 1);

    const fulfilled = await updateOrderFulfilment(gen.business.id, checkout.order.id, ownerA, {
      fulfilment_status: 'shipped',
      carrier: 'DHL',
      tracking_number: 'DE123456789',
    });
    assert.equal(fulfilled?.fulfilment_status, 'shipped');
    assert.equal(fulfilled?.tracking_number, 'DE123456789');

    // Seller B cannot mutate Seller A's order
    const blocked = await updateOrderFulfilment(gen.business.id, checkout.order.id, ownerB, {
      fulfilment_status: 'cancelled',
    });
    assert.equal(blocked, null);
  } finally {
    g.__wmDb = prevDb;
  }
});

test('Master Prompt 09 & 10: global taxonomy, gross vs net margin, server entitlements, and separated readiness', async () => {
  const { getEntitlementsForUser } = await import('../src/lib/commerce/entitlements.ts');
  const { computeMarginComparison, getGlobalTrendCatalog, getDatabaseInventoryCounts, ISO_COUNTRIES } = await import(
    '../src/lib/commerce/globalTaxonomy.ts'
  );

  // Anonymous entitlements must gate supplier URLs, competitor report, bulk export, publishing & custom domains
  const anon = await getEntitlementsForUser(null);
  assert.equal(anon.tier, 'anon');
  assert.equal(anon.canViewSupplierLinks, false);
  assert.equal(anon.canViewCompetitorReport, false);
  assert.equal(anon.canViewFullProfitModel, false);
  assert.equal(anon.canBulkExport, false);
  assert.equal(anon.canPublish, false);
  assert.equal(anon.canCustomDomain, false);

  // Gross margin must exceed net profit margin once tax/shipping/fees/ads/returns apply
  const m = computeMarginComparison({
    retailPrice: 50,
    supplierCost: 12,
    shippingCost: 6,
    dutiesTaxPct: 19,
    returnsPct: 4,
    adCost: 7,
    paymentFeePct: 2.9,
  });
  assert.ok(m.grossMarginPct > m.netMarginPct, 'gross margin must exceed net margin after expenses');
  assert.ok(m.taxPortion > 0 && m.paymentFee > 0 && m.returnsReserve > 0);

  // Scalable 8-level taxonomy & ISO country registry
  const catalog = getGlobalTrendCatalog();
  assert.ok(catalog.length >= 60, `expected broad multi-industry trend catalog, got ${catalog.length}`);
  assert.ok(ISO_COUNTRIES.length >= 30);
  const sample = catalog[0];
  assert.ok(sample.eightLevelPath.level1Industry && sample.eightLevelPath.level8GeoOpportunity);

  // Actual DB inventory counts seed cleanly into in-memory SQLite
  const db = makeInMemoryDb();
  const inv = await getDatabaseInventoryCounts(db);
  assert.equal(inv.actual.industries, 50);
  assert.ok(inv.actual.taxonomyNodes >= 50);
  assert.ok(inv.actual.catalogProducts >= 60);

  // Separated Publishing vs Live Checkout readiness
  const bundle = await generateBusinessBundle({ prompt: 'Travel packing cubes in Munich', entryMode: 'build', city: 'Munich' });
  const now = new Date().toISOString();
  const biz = {
    id: 'biz_rd',
    slug: 'nordic-pack',
    user_id: 'u1',
    session_key: '',
    brand_name: bundle.brandName,
    tagline: bundle.tagline,
    prompt: 'travel packing cubes',
    entry_mode: 'build' as const,
    source_opportunity_id: '',
    category: 'Travel',
    market_country: 'DE',
    market_region: 'Bavaria',
    market_city: 'Munich',
    currency: 'EUR',
    active_locale: 'en' as const,
    active_direction: 'minimal' as const,
    status: 'draft' as const,
    ai_provider: 'demo' as const,
    directions_json: bundle.directions,
    config_json: bundle.config,
    localized_json: {},
    seo_json: bundle.seo,
    legal_drafts_json: bundle.legalDrafts,
    identity_json: bundle.identity,
    payments_json: { provider: 'none' as const, connected: false, merchantOfRecord: 'Seller', testMode: true },
    version_history_json: [],
    custom_domain: '',
    published_at: null,
    created_at: now,
    updated_at: now,
  };
  const products = bundle.products.map((p, i) => ({
    ...p,
    id: `p_${i}`,
    business_id: 'biz_rd',
    image_is_ai: 1,
    image_approved: 1,
    payment_fee_pct: 2.9,
    vat_pct: 19,
    return_rate_pct: 4,
    stock_qty: 10,
    image_rights_note: 'preview',
    sample_ordered: 0,
    active: 1,
    position: i,
    created_at: now,
    updated_at: now,
  }));
  const report = evaluateReadiness(biz, products, { canPublishPlan: true });
  assert.equal(report.publishing.ready, true, 'preview-ready store with SEO & approved assets should pass publishing checks');
  assert.equal(report.checkout.ready, false, 'live checkout must stay blocked until payments/legal/shipping are confirmed');
  assert.equal(report.canAcceptLivePayments, false);
});
