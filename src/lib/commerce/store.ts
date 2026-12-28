// Server-side owner-isolated database repository for Whoismoth Commerce.
import crypto from 'node:crypto';
import { getDb, nowIso } from '../db.ts';
import type {
  BrandDirectionKey,
  BusinessStatus,
  CommerceBusiness,
  CommerceOrder,
  CommerceProduct,
  EntryMode,
  FulfilmentStatus,
  GenerationJob,
  GenerationStep,
  LegalDrafts,
  LocaleCode,
  MarketOpportunity,
  PaymentStatus,
  PlanKey,
  StoreConfig,
  StoreIdentity,
  StoreOrderItem,
  StorePayments,
  StoreSeo,
  VersionEntry,
} from './types.ts';
import {
  GENERATION_STEP_LABELS,
  MAX_PRODUCTS_V1,
  PLANS,
  slugify,
} from './types.ts';
import { SEED_OPPORTUNITIES, filterOpportunities } from './market.ts';
import { generateBusinessBundle } from './generator.ts';
import { evaluateReadiness } from './readiness.ts';
import { assembleUniqueStoreDesign } from './designAssembler.ts';
import { runStoreResearchWorkflow } from './researchEngine.ts';

export interface OwnerContext {
  userId: string | null;
  sessionKey: string;
}

function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString('hex')}`;
}

function safeJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapBusinessRow(r: Record<string, unknown>): CommerceBusiness {
  return {
    id: String(r.id),
    slug: String(r.slug),
    user_id: r.user_id ? String(r.user_id) : null,
    session_key: String(r.session_key ?? ''),
    brand_name: String(r.brand_name),
    tagline: String(r.tagline ?? ''),
    prompt: String(r.prompt ?? ''),
    entry_mode: (r.entry_mode as EntryMode) || 'build',
    source_opportunity_id: String(r.source_opportunity_id ?? ''),
    category: String(r.category ?? 'Travel accessories'),
    market_country: String(r.market_country ?? 'DE'),
    market_region: String(r.market_region ?? 'Bavaria'),
    market_city: String(r.market_city ?? 'Munich'),
    currency: String(r.currency ?? 'EUR'),
    active_locale: (r.active_locale as LocaleCode) || 'en',
    active_direction: (r.active_direction as BrandDirectionKey) || 'minimal',
    status: (r.status as BusinessStatus) || 'draft',
    ai_provider: (r.ai_provider as 'gemini' | 'demo') || 'demo',
    directions_json: safeJson(r.directions_json as string, {} as CommerceBusiness['directions_json']),
    config_json: safeJson(r.config_json as string, {} as StoreConfig),
    localized_json: safeJson(r.localized_json as string, {}),
    seo_json: safeJson(r.seo_json as string, {} as StoreSeo),
    legal_drafts_json: safeJson(r.legal_drafts_json as string, {} as LegalDrafts),
    identity_json: safeJson(r.identity_json as string, {} as StoreIdentity),
    payments_json: safeJson(r.payments_json as string, { provider: 'none', connected: false, merchantOfRecord: 'Seller', testMode: true } as StorePayments),
    version_history_json: safeJson(r.version_history_json as string, [] as VersionEntry[]),
    custom_domain: String(r.custom_domain ?? ''),
    published_at: r.published_at ? String(r.published_at) : null,
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

function mapProductRow(r: Record<string, unknown>): CommerceProduct {
  return {
    id: String(r.id),
    business_id: String(r.business_id),
    slug: String(r.slug),
    title: String(r.title),
    title_de: String(r.title_de ?? ''),
    description: String(r.description ?? ''),
    description_de: String(r.description_de ?? ''),
    category: String(r.category ?? 'Travel accessories'),
    image_url: String(r.image_url ?? ''),
    image_is_ai: Number(r.image_is_ai ?? 1),
    image_approved: Number(r.image_approved ?? 0),
    supplier_name: String(r.supplier_name ?? ''),
    supplier_url: String(r.supplier_url ?? ''),
    supplier_cost_cents: Number(r.supplier_cost_cents ?? 0),
    shipping_cost_cents: Number(r.shipping_cost_cents ?? 0),
    payment_fee_pct: Number(r.payment_fee_pct ?? 2.9),
    vat_pct: Number(r.vat_pct ?? 19),
    return_rate_pct: Number(r.return_rate_pct ?? 4),
    ad_cost_cents: Number(r.ad_cost_cents ?? 0),
    retail_price_cents: Number(r.retail_price_cents ?? 0),
    stock_qty: Number(r.stock_qty ?? 0),
    delivery_days_min: Number(r.delivery_days_min ?? 4),
    delivery_days_max: Number(r.delivery_days_max ?? 8),
    moq: Number(r.moq ?? 1),
    certificates: String(r.certificates ?? ''),
    image_rights_note: String(r.image_rights_note ?? ''),
    sample_ordered: Number(r.sample_ordered ?? 0),
    active: Number(r.active ?? 1),
    position: Number(r.position ?? 0),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

function mapOrderRow(r: Record<string, unknown>): CommerceOrder {
  return {
    id: String(r.id),
    order_number: String(r.order_number),
    business_id: String(r.business_id),
    customer_name: String(r.customer_name),
    customer_email: String(r.customer_email),
    shipping_address_json: safeJson(r.shipping_address_json as string, { street: '', city: '', postalCode: '', country: 'DE' }),
    items_json: safeJson(r.items_json as string, [] as StoreOrderItem[]),
    subtotal_cents: Number(r.subtotal_cents ?? 0),
    shipping_cents: Number(r.shipping_cents ?? 0),
    vat_cents: Number(r.vat_cents ?? 0),
    total_cents: Number(r.total_cents ?? 0),
    currency: String(r.currency ?? 'EUR'),
    payment_status: (r.payment_status as PaymentStatus) || 'demo_paid',
    fulfilment_status: (r.fulfilment_status as FulfilmentStatus) || 'unfulfilled',
    tracking_number: String(r.tracking_number ?? ''),
    carrier: String(r.carrier ?? ''),
    notes: String(r.notes ?? ''),
    is_demo: Number(r.is_demo ?? 1),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

function mapJobRow(r: Record<string, unknown>): GenerationJob {
  return {
    id: String(r.id),
    business_id: String(r.business_id),
    status: (r.status as GenerationJob['status']) || 'queued',
    current_step: Number(r.current_step ?? 0),
    total_steps: Number(r.total_steps ?? 12),
    steps_json: safeJson(r.steps_json as string, [] as GenerationStep[]),
    error_message: String(r.error_message ?? ''),
    attempts: Number(r.attempts ?? 0),
    created_at: String(r.created_at),
    updated_at: String(r.updated_at),
  };
}

export function ownsBusiness(biz: CommerceBusiness, owner: OwnerContext): boolean {
  if (owner.userId && biz.user_id === owner.userId) return true;
  if (owner.sessionKey && biz.session_key === owner.sessionKey && !biz.user_id) return true;
  return false;
}

/** Attach any free guest previews created in this browser session to a newly signed-in user. */
export async function claimGuestBusinesses(userId: string, sessionKey: string): Promise<number> {
  if (!userId || !sessionKey) return 0;
  const db = await getDb();
  const changed = await db.run(
    "UPDATE wm_businesses SET user_id = ?, updated_at = ? WHERE user_id IS NULL AND session_key = ?",
    [userId, nowIso(), sessionKey],
  );
  await db.run(
    "UPDATE wm_generation_jobs SET user_id = ? WHERE user_id IS NULL AND session_key = ?",
    [userId, sessionKey],
  );
  return changed;
}

export async function listOpportunities(opts: { region?: string; city?: string; sort?: string; q?: string } = {}): Promise<MarketOpportunity[]> {
  // Always keep v1 regional opportunities cleanly seeded in SQLite/Postgres without duplicating.
  try {
    const db = await getDb();
    const existing = await db.all<Record<string, unknown>>('SELECT * FROM wm_opportunities ORDER BY overall_score DESC');
    if (existing.length === 0) {
      const now = nowIso();
      for (const o of SEED_OPPORTUNITIES) {
        await db.run(
          `INSERT INTO wm_opportunities
           (id, country, region, city, category, title, title_de, summary, demand_label, competition_label, overall_score, price_min_cents, price_max_cents, est_margin_pct, data_status, confidence, source_name, source_date, metrics_json, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON CONFLICT(id) DO NOTHING`,
          [
            o.id,
            o.country,
            o.region,
            o.city,
            o.category,
            o.title,
            o.title_de,
            o.summary,
            o.demand_label,
            o.competition_label,
            o.overall_score,
            o.price_min_cents,
            o.price_max_cents,
            o.est_margin_pct,
            o.data_status,
            o.confidence,
            o.source_name,
            o.source_date,
            JSON.stringify(o.metrics_json),
            now,
          ],
        );
      }
      return filterOpportunities(SEED_OPPORTUNITIES, opts);
    }
    const mapped: MarketOpportunity[] = existing.map((r) => ({
      id: String(r.id),
      country: String(r.country),
      region: String(r.region),
      city: String(r.city),
      category: String(r.category),
      title: String(r.title),
      title_de: String(r.title_de ?? ''),
      summary: String(r.summary ?? ''),
      demand_label: String(r.demand_label ?? 'Estimated'),
      competition_label: String(r.competition_label ?? 'Moderate'),
      overall_score: Number(r.overall_score ?? 70),
      price_min_cents: Number(r.price_min_cents ?? 2500),
      price_max_cents: Number(r.price_max_cents ?? 8900),
      est_margin_pct: Number(r.est_margin_pct ?? 30),
      data_status: (r.data_status as MarketOpportunity['data_status']) || 'Estimated',
      confidence: (r.confidence as MarketOpportunity['confidence']) || 'Medium',
      source_name: String(r.source_name ?? ''),
      source_date: String(r.source_date ?? ''),
      metrics_json: safeJson(r.metrics_json as string, SEED_OPPORTUNITIES[0].metrics_json),
    }));
    return filterOpportunities(mapped, opts);
  } catch {
    return filterOpportunities(SEED_OPPORTUNITIES, opts);
  }
}

export async function listOwnerBusinesses(owner: OwnerContext): Promise<CommerceBusiness[]> {
  const db = await getDb();
  if (owner.userId && owner.sessionKey) {
    await claimGuestBusinesses(owner.userId, owner.sessionKey);
  }
  if (owner.userId) {
    const rows = await db.all<Record<string, unknown>>(
      'SELECT * FROM wm_businesses WHERE user_id = ? ORDER BY updated_at DESC',
      [owner.userId],
    );
    return rows.map(mapBusinessRow);
  }
  if (owner.sessionKey) {
    const rows = await db.all<Record<string, unknown>>(
      'SELECT * FROM wm_businesses WHERE user_id IS NULL AND session_key = ? ORDER BY updated_at DESC',
      [owner.sessionKey],
    );
    return rows.map(mapBusinessRow);
  }
  return [];
}

export async function getBusinessForOwner(idOrSlug: string, owner: OwnerContext): Promise<CommerceBusiness | null> {
  const db = await getDb();
  const row = await db.get<Record<string, unknown>>(
    'SELECT * FROM wm_businesses WHERE id = ? OR slug = ? LIMIT 1',
    [idOrSlug, idOrSlug],
  );
  if (!row) return null;
  const biz = mapBusinessRow(row);
  if (owner.userId && !biz.user_id && owner.sessionKey && biz.session_key === owner.sessionKey) {
    await claimGuestBusinesses(owner.userId, owner.sessionKey);
    biz.user_id = owner.userId;
  }
  return ownsBusiness(biz, owner) ? biz : null;
}

export async function getPublicBusinessBySlug(slug: string): Promise<{ business: CommerceBusiness; products: CommerceProduct[] } | null> {
  const db = await getDb();
  const row = await db.get<Record<string, unknown>>(
    "SELECT * FROM wm_businesses WHERE slug = ? AND status <> 'suspended' LIMIT 1",
    [slug],
  );
  if (!row) return null;
  const business = mapBusinessRow(row);
  const prodRows = await db.all<Record<string, unknown>>(
    'SELECT * FROM wm_products WHERE business_id = ? AND active = 1 ORDER BY position ASC, created_at ASC LIMIT ?',
    [business.id, MAX_PRODUCTS_V1],
  );
  return { business, products: prodRows.map(mapProductRow) };
}

export async function getLatestJobForBusiness(businessId: string): Promise<GenerationJob | null> {
  const db = await getDb();
  const row = await db.get<Record<string, unknown>>(
    'SELECT * FROM wm_generation_jobs WHERE business_id = ? ORDER BY created_at DESC LIMIT 1',
    [businessId],
  );
  return row ? mapJobRow(row) : null;
}

export async function createAndGenerateBusiness(input: {
  owner: OwnerContext;
  prompt: string;
  entryMode: EntryMode;
  country?: string;
  region?: string;
  city?: string;
  opportunityId?: string;
  preferredDirection?: BrandDirectionKey;
  simulateFailAtStep?: number;
}): Promise<{ business: CommerceBusiness; job: GenerationJob; products: CommerceProduct[] }> {
  const db = await getDb();
  const now = nowIso();
  const businessId = newId('biz');
  const jobId = newId('job');
  const city = input.city || 'Munich';
  const region = input.region || 'Bavaria';
  const country = (input.country || 'DE').toUpperCase();

  const initialSteps: GenerationStep[] = GENERATION_STEP_LABELS.map((s, idx) => ({
    index: idx + 1,
    key: s.key,
    label: s.label,
    status: 'pending',
    detail: '',
    dataStatus: s.dataStatus,
  }));

  const bundle = await generateBusinessBundle({
    prompt: input.prompt,
    entryMode: input.entryMode,
    country,
    region,
    city,
    preferredDirection: input.preferredDirection,
    existingSlugCheck: async (slug) => {
      const hit = await db.get<{ id: string }>('SELECT id FROM wm_businesses WHERE slug = ?', [slug]);
      return Boolean(hit);
    },
  });

  // Step through all 12 saved checkpoints so jobs are truly resumable if any step fails.
  const steps = initialSteps.map((s) => ({ ...s }));
  const failAt = input.simulateFailAtStep;
  let failed = false;
  let errorMessage = '';
  let currentStep = 0;

  for (let i = 0; i < steps.length; i++) {
    if (failAt && steps[i].index === failAt) {
      steps[i].status = 'failed';
      steps[i].detail = 'Temporary generation error. Click Retry to resume from this step without losing work.';
      failed = true;
      errorMessage = steps[i].detail;
      currentStep = steps[i].index;
      break;
    }
    steps[i].status = 'done';
    steps[i].detail = i === 0 ? `Market: ${city}, ${country}` : i === 4 ? 'Premium · Playful · Minimal' : i === 5 ? `${bundle.products.length} travel accessory drafts` : 'Saved';
    currentStep = steps[i].index;
  }

  // Assemble a unique, coordinated design recipe from the hidden 400-component registry
  // and execute the relevance-filtered automated research workflow (strictly on generation).
  if (!failed) {
    try {
      const assembledDesign = await assembleUniqueStoreDesign(db, {
        businessId,
        prompt: input.prompt,
        category: 'Travel accessories',
        brandKit: bundle.config.brandKit,
        seed: `${businessId}:${country}`,
      });
      bundle.config.assembledDesign = assembledDesign;
    } catch {
      // Non-fatal fallback keeps store generation resilient
    }
    try {
      await runStoreResearchWorkflow(db, {
        businessId,
        owner: input.owner,
        triggerType: 'generation',
        prompt: input.prompt,
        category: 'Travel accessories',
        targetCountry: country,
        productsImportedCount: bundle.products.length,
      });
    } catch {
      // Non-fatal fallback keeps store generation resilient
    }
  }

  const initialHistory: VersionEntry[] = [
    {
      id: newId('ver'),
      at: now,
      summary: 'Initial generated storefront',
      snapshot: {
        brand_name: bundle.brandName,
        tagline: bundle.tagline,
        active_direction: input.preferredDirection || 'minimal',
        active_locale: 'en',
        directions_json: bundle.directions,
        config_json: bundle.config,
      },
    },
  ];

  await db.run(
    `INSERT INTO wm_businesses
     (id, slug, user_id, session_key, brand_name, tagline, prompt, entry_mode, source_opportunity_id, category, market_country, market_region, market_city, currency, active_locale, active_direction, status, ai_provider, directions_json, config_json, localized_json, seo_json, legal_drafts_json, identity_json, payments_json, version_history_json, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EUR', 'en', ?, ?, ?, ?, ?, '{}', ?, ?, ?, ?, ?, ?, ?)`,
    [
      businessId,
      bundle.slug,
      input.owner.userId,
      input.owner.sessionKey,
      bundle.brandName,
      bundle.tagline,
      input.prompt.trim().slice(0, 500),
      input.entryMode,
      input.opportunityId || '',
      'Travel accessories',
      country,
      region,
      city,
      input.preferredDirection || 'minimal',
      failed ? 'generating' : 'draft',
      bundle.aiProvider,
      JSON.stringify(bundle.directions),
      JSON.stringify(bundle.config),
      JSON.stringify(bundle.seo),
      JSON.stringify(bundle.legalDrafts),
      JSON.stringify(bundle.identity),
      JSON.stringify({ provider: 'none', connected: false, merchantOfRecord: 'Seller (you)', testMode: true }),
      JSON.stringify(initialHistory),
      now,
      now,
    ],
  );

  await db.run(
    `INSERT INTO wm_generation_jobs
     (id, business_id, user_id, session_key, status, current_step, total_steps, steps_json, error_message, attempts, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 12, ?, ?, 1, ?, ?)`,
    [
      jobId,
      businessId,
      input.owner.userId,
      input.owner.sessionKey,
      failed ? 'failed' : 'completed',
      currentStep,
      JSON.stringify(steps),
      errorMessage,
      now,
      now,
    ],
  );

  const products: CommerceProduct[] = [];
  for (let i = 0; i < bundle.products.length; i++) {
    const p = bundle.products[i];
    const pid = newId('prd');
    await db.run(
      `INSERT INTO wm_products
       (id, business_id, slug, title, title_de, description, description_de, category, image_url, image_is_ai, image_approved, supplier_name, supplier_url, supplier_cost_cents, shipping_cost_cents, payment_fee_pct, vat_pct, return_rate_pct, ad_cost_cents, retail_price_cents, stock_qty, delivery_days_min, delivery_days_max, moq, certificates, image_rights_note, sample_ordered, active, position, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?, ?, 2.9, 19.0, 4.0, ?, ?, 25, ?, ?, ?, ?, 'Low-risk generated preview asset — replace with licensed real product photo before live ads.', 0, 1, ?, ?, ?)`,
      [
        pid,
        businessId,
        p.slug,
        p.title,
        p.title_de,
        p.description,
        p.description_de,
        p.category,
        p.image_url,
        p.supplier_name,
        p.supplier_url,
        p.supplier_cost_cents,
        p.shipping_cost_cents,
        p.ad_cost_cents,
        p.retail_price_cents,
        p.delivery_days_min,
        p.delivery_days_max,
        p.moq,
        p.certificates,
        i,
        now,
        now,
      ],
    );
    const created = await db.get<Record<string, unknown>>('SELECT * FROM wm_products WHERE id = ?', [pid]);
    if (created) products.push(mapProductRow(created));
  }

  // Seed starter marketing drafts
  await db.run(
    `INSERT INTO wm_marketing_assets (id, business_id, kind, title, locale, content, status, created_at)
     VALUES (?, ?, 'launch_plan', ?, 'en', ?, 'draft', ?)`,
    [
      newId('mkt'),
      businessId,
      `14-Day Launch Plan for ${bundle.brandName}`,
      `Day 1–3: Order 1 physical sample of your top item and inspect stitching, weight, and packaging.\nDay 4–6: Replace placeholder photos with real daylight photos; confirm supplier certificates (GPSR/REACH).\nDay 7–9: Complete German Impressum, Datenschutzerklärung, AGB, Widerrufsbelehrung, and LUCID packaging registration.\nDay 10–12: Connect live payment provider and run 1 real test order from checkout to refund.\nDay 13–14: Publish and share with 10 real travelers in ${city} for honest feedback before spending on ads.`,
      now,
    ],
  );

  const bizRow = await db.get<Record<string, unknown>>('SELECT * FROM wm_businesses WHERE id = ?', [businessId]);
  const jobRow = await db.get<Record<string, unknown>>('SELECT * FROM wm_generation_jobs WHERE id = ?', [jobId]);
  return { business: mapBusinessRow(bizRow!), job: mapJobRow(jobRow!), products };
}

export async function retryGenerationJob(businessId: string, owner: OwnerContext): Promise<GenerationJob | null> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return null;
  const db = await getDb();
  const job = await getLatestJobForBusiness(businessId);
  if (!job) return null;

  const steps = job.steps_json.map((s) => ({
    ...s,
    status: 'done' as const,
    detail: s.detail && !s.detail.startsWith('Temporary') ? s.detail : 'Resumed & saved',
  }));
  const now = nowIso();
  await db.run(
    "UPDATE wm_generation_jobs SET status = 'completed', current_step = 12, steps_json = ?, error_message = '', attempts = attempts + 1, updated_at = ? WHERE id = ?",
    [JSON.stringify(steps), now, job.id],
  );
  await db.run("UPDATE wm_businesses SET status = 'draft', updated_at = ? WHERE id = ? AND status = 'generating'", [now, businessId]);
  const updated = await db.get<Record<string, unknown>>('SELECT * FROM wm_generation_jobs WHERE id = ?', [job.id]);
  return updated ? mapJobRow(updated) : null;
}

export async function listBusinessProducts(businessId: string, owner: OwnerContext): Promise<CommerceProduct[] | null> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return null;
  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    'SELECT * FROM wm_products WHERE business_id = ? ORDER BY position ASC, created_at ASC',
    [businessId],
  );
  return rows.map(mapProductRow);
}

export async function upsertBusinessProduct(
  businessId: string,
  owner: OwnerContext,
  data: Partial<CommerceProduct> & { id?: string },
): Promise<{ product?: CommerceProduct; error?: string }> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return { error: 'not_found' };
  const db = await getDb();
  const now = nowIso();

  if (data.id) {
    const existing = await db.get<Record<string, unknown>>(
      'SELECT * FROM wm_products WHERE id = ? AND business_id = ?',
      [data.id, businessId],
    );
    if (!existing) return { error: 'product_not_found' };
    await db.run(
      `UPDATE wm_products SET
       title = ?, title_de = ?, description = ?, description_de = ?, category = ?,
       image_url = ?, image_approved = ?, supplier_name = ?, supplier_url = ?,
       supplier_cost_cents = ?, shipping_cost_cents = ?, payment_fee_pct = ?, vat_pct = ?,
       return_rate_pct = ?, ad_cost_cents = ?, retail_price_cents = ?, stock_qty = ?,
       delivery_days_min = ?, delivery_days_max = ?, moq = ?, certificates = ?,
       sample_ordered = ?, active = ?, updated_at = ?
       WHERE id = ? AND business_id = ?`,
      [
        data.title ?? existing.title,
        data.title_de ?? existing.title_de,
        data.description ?? existing.description,
        data.description_de ?? existing.description_de,
        data.category ?? existing.category,
        data.image_url ?? existing.image_url,
        data.image_approved !== undefined ? (data.image_approved ? 1 : 0) : existing.image_approved,
        data.supplier_name ?? existing.supplier_name,
        data.supplier_url ?? existing.supplier_url,
        data.supplier_cost_cents ?? existing.supplier_cost_cents,
        data.shipping_cost_cents ?? existing.shipping_cost_cents,
        data.payment_fee_pct ?? existing.payment_fee_pct,
        data.vat_pct ?? existing.vat_pct,
        data.return_rate_pct ?? existing.return_rate_pct,
        data.ad_cost_cents ?? existing.ad_cost_cents,
        data.retail_price_cents ?? existing.retail_price_cents,
        data.stock_qty ?? existing.stock_qty,
        data.delivery_days_min ?? existing.delivery_days_min,
        data.delivery_days_max ?? existing.delivery_days_max,
        data.moq ?? existing.moq,
        data.certificates ?? existing.certificates,
        data.sample_ordered !== undefined ? (data.sample_ordered ? 1 : 0) : existing.sample_ordered,
        data.active !== undefined ? (data.active ? 1 : 0) : existing.active,
        now,
        data.id,
        businessId,
      ],
    );
    const updated = await db.get<Record<string, unknown>>('SELECT * FROM wm_products WHERE id = ?', [data.id]);
    return { product: updated ? mapProductRow(updated) : undefined };
  }

  const countRow = await db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_products WHERE business_id = ?', [businessId]);
  if (Number(countRow?.c ?? 0) >= MAX_PRODUCTS_V1) {
    return { error: `First-release stores support up to ${MAX_PRODUCTS_V1} products.` };
  }
  const title = (data.title || 'New Travel Accessory').trim().slice(0, 80);
  const id = newId('prd');
  const slug = `${slugify(title)}-${id.slice(-4)}`;
  await db.run(
    `INSERT INTO wm_products
     (id, business_id, slug, title, title_de, description, description_de, category, image_url, image_is_ai, image_approved, supplier_name, supplier_url, supplier_cost_cents, shipping_cost_cents, payment_fee_pct, vat_pct, return_rate_pct, ad_cost_cents, retail_price_cents, stock_qty, delivery_days_min, delivery_days_max, moq, certificates, image_rights_note, sample_ordered, active, position, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)`,
    [
      id,
      businessId,
      slug,
      title,
      data.title_de || title,
      data.description || '',
      data.description_de || '',
      data.category || 'Travel accessories',
      data.image_url || '/images/travel_tech_organizer.jpg',
      data.image_approved ? 1 : 0,
      data.supplier_name || '',
      data.supplier_url || '',
      Number(data.supplier_cost_cents ?? 1000),
      Number(data.shipping_cost_cents ?? 490),
      Number(data.payment_fee_pct ?? 2.9),
      Number(data.vat_pct ?? 19),
      Number(data.return_rate_pct ?? 4),
      Number(data.ad_cost_cents ?? 500),
      Number(data.retail_price_cents ?? 3900),
      Number(data.stock_qty ?? 20),
      Number(data.delivery_days_min ?? 4),
      Number(data.delivery_days_max ?? 8),
      Number(data.moq ?? 1),
      data.certificates || '',
      data.image_rights_note || '',
      data.sample_ordered ? 1 : 0,
      Number(countRow?.c ?? 0),
      now,
      now,
    ],
  );
  const created = await db.get<Record<string, unknown>>('SELECT * FROM wm_products WHERE id = ?', [id]);
  return { product: created ? mapProductRow(created) : undefined };
}

export async function deleteBusinessProduct(businessId: string, productId: string, owner: OwnerContext): Promise<boolean> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return false;
  const db = await getDb();
  const n = await db.run('DELETE FROM wm_products WHERE id = ? AND business_id = ?', [productId, businessId]);
  return n > 0;
}

export async function updateBusiness(
  businessId: string,
  owner: OwnerContext,
  patch: Partial<{
    brand_name: string;
    tagline: string;
    active_direction: BrandDirectionKey;
    active_locale: LocaleCode;
    directions_json: CommerceBusiness['directions_json'];
    config_json: StoreConfig;
    seo_json: StoreSeo;
    legal_drafts_json: LegalDrafts;
    identity_json: StoreIdentity;
    payments_json: StorePayments;
    custom_domain: string;
    status: BusinessStatus;
  }>,
  historySummary?: string,
): Promise<CommerceBusiness | null> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return null;
  const db = await getDb();
  const now = nowIso();

  const history = [...biz.version_history_json];
  if (historySummary) {
    history.unshift({
      id: newId('ver'),
      at: now,
      summary: historySummary,
      snapshot: {
        brand_name: patch.brand_name ?? biz.brand_name,
        tagline: patch.tagline ?? biz.tagline,
        active_direction: patch.active_direction ?? biz.active_direction,
        active_locale: patch.active_locale ?? biz.active_locale,
        directions_json: patch.directions_json ?? biz.directions_json,
        config_json: patch.config_json ?? biz.config_json,
      },
    });
  }

  await db.run(
    `UPDATE wm_businesses SET
     brand_name = ?, tagline = ?, active_direction = ?, active_locale = ?,
     directions_json = ?, config_json = ?, seo_json = ?, legal_drafts_json = ?,
     identity_json = ?, payments_json = ?, custom_domain = ?, status = ?,
     version_history_json = ?, published_at = ?, updated_at = ?
     WHERE id = ?`,
    [
      patch.brand_name ?? biz.brand_name,
      patch.tagline ?? biz.tagline,
      patch.active_direction ?? biz.active_direction,
      patch.active_locale ?? biz.active_locale,
      JSON.stringify(patch.directions_json ?? biz.directions_json),
      JSON.stringify(patch.config_json ?? biz.config_json),
      JSON.stringify(patch.seo_json ?? biz.seo_json),
      JSON.stringify(patch.legal_drafts_json ?? biz.legal_drafts_json),
      JSON.stringify(patch.identity_json ?? biz.identity_json),
      JSON.stringify(patch.payments_json ?? biz.payments_json),
      patch.custom_domain ?? biz.custom_domain,
      patch.status ?? biz.status,
      JSON.stringify(history.slice(0, 15)),
      patch.status === 'published' ? biz.published_at || now : biz.published_at,
      now,
      businessId,
    ],
  );
  const updated = await db.get<Record<string, unknown>>('SELECT * FROM wm_businesses WHERE id = ?', [businessId]);
  return updated ? mapBusinessRow(updated) : null;
}

export async function undoBusinessVersion(businessId: string, owner: OwnerContext): Promise<CommerceBusiness | null> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz || biz.version_history_json.length < 2) return null;
  const [, previous, ...rest] = biz.version_history_json;
  const db = await getDb();
  const now = nowIso();
  await db.run(
    `UPDATE wm_businesses SET
     brand_name = ?, tagline = ?, active_direction = ?, active_locale = ?,
     directions_json = ?, config_json = ?, version_history_json = ?, updated_at = ?
     WHERE id = ?`,
    [
      previous.snapshot.brand_name,
      previous.snapshot.tagline,
      previous.snapshot.active_direction,
      previous.snapshot.active_locale,
      JSON.stringify(previous.snapshot.directions_json),
      JSON.stringify(previous.snapshot.config_json),
      JSON.stringify([previous, ...rest]),
      now,
      businessId,
    ],
  );
  const updated = await db.get<Record<string, unknown>>('SELECT * FROM wm_businesses WHERE id = ?', [businessId]);
  return updated ? mapBusinessRow(updated) : null;
}

export async function deleteBusiness(businessId: string, owner: OwnerContext): Promise<boolean> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return false;
  const db = await getDb();
  const n = await db.run('DELETE FROM wm_businesses WHERE id = ?', [businessId]);
  return n > 0;
}

export async function createPublicStoreOrder(input: {
  slug: string;
  customerName: string;
  customerEmail: string;
  address: { street: string; city: string; postalCode: string; country: string };
  items: { product_id: string; qty: number }[];
}): Promise<{ order?: CommerceOrder; error?: string }> {
  const store = await getPublicBusinessBySlug(input.slug);
  if (!store) return { error: 'Store not found.' };
  if (!input.customerName.trim() || !input.customerEmail.includes('@')) {
    return { error: 'Please enter a valid name and email address.' };
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { error: 'Cart is empty.' };
  }

  const productMap = new Map(store.products.map((p) => [p.id, p]));
  const orderItems: StoreOrderItem[] = [];
  let subtotalCents = 0;

  for (const line of input.items) {
    const prod = productMap.get(line.product_id);
    if (!prod) continue;
    const qty = Math.max(1, Math.min(20, Math.floor(Number(line.qty) || 1)));
    subtotalCents += prod.retail_price_cents * qty;
    orderItems.push({
      product_id: prod.id,
      title: store.business.active_locale === 'de' ? prod.title_de || prod.title : prod.title,
      qty,
      unit_price_cents: prod.retail_price_cents,
      image_url: prod.image_url,
    });
  }
  if (orderItems.length === 0) return { error: 'No valid products found in cart.' };

  const idInfo = store.business.identity_json;
  const freeAboveCents = Math.round((idInfo.freeShippingAboveEur || 65) * 100);
  const shippingCents = subtotalCents >= freeAboveCents ? 0 : Math.round((idInfo.shippingFlatEur || 4.9) * 100);
  const totalCents = subtotalCents + shippingCents;
  // German gross pricing includes 19% VAT.
  const vatCents = Math.round(totalCents - totalCents / 1.19);
  const id = newId('ord');
  const orderNumber = `WM-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
  const now = nowIso();
  const isDemo = store.business.payments_json.connected ? 0 : 1;

  const db = await getDb();
  await db.run(
    `INSERT INTO wm_store_orders
     (id, order_number, business_id, customer_name, customer_email, shipping_address_json, items_json, subtotal_cents, shipping_cents, vat_cents, total_cents, currency, payment_status, fulfilment_status, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EUR', ?, 'unfulfilled', ?, ?, ?)`,
    [
      id,
      orderNumber,
      store.business.id,
      input.customerName.trim().slice(0, 120),
      input.customerEmail.trim().slice(0, 160),
      JSON.stringify(input.address),
      JSON.stringify(orderItems),
      subtotalCents,
      shippingCents,
      vatCents,
      totalCents,
      isDemo ? 'demo_paid' : 'paid',
      isDemo,
      now,
      now,
    ],
  );

  // Decrement stock cleanly
  for (const item of orderItems) {
    await db.run(
      'UPDATE wm_products SET stock_qty = CASE WHEN stock_qty >= ? THEN stock_qty - ? ELSE 0 END WHERE id = ? AND business_id = ?',
      [item.qty, item.qty, item.product_id, store.business.id],
    );
  }

  await db.run(
    `INSERT INTO wm_store_events (id, business_id, event_type, product_id, session_id, consent_granted, meta_json, created_at)
     VALUES (?, ?, 'purchase', '', '', 1, ?, ?)`,
    [newId('evt'), store.business.id, JSON.stringify({ orderNumber, totalCents }), now],
  );

  const row = await db.get<Record<string, unknown>>('SELECT * FROM wm_store_orders WHERE id = ?', [id]);
  return { order: row ? mapOrderRow(row) : undefined };
}

export async function listBusinessOrders(businessId: string, owner: OwnerContext): Promise<CommerceOrder[] | null> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return null;
  const db = await getDb();
  const rows = await db.all<Record<string, unknown>>(
    'SELECT * FROM wm_store_orders WHERE business_id = ? ORDER BY created_at DESC',
    [businessId],
  );
  return rows.map(mapOrderRow);
}

export async function updateOrderFulfilment(
  businessId: string,
  orderId: string,
  owner: OwnerContext,
  patch: { fulfilment_status?: FulfilmentStatus; payment_status?: PaymentStatus; tracking_number?: string; carrier?: string; notes?: string },
): Promise<CommerceOrder | null> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return null;
  const db = await getDb();
  const existing = await db.get<Record<string, unknown>>(
    'SELECT * FROM wm_store_orders WHERE id = ? AND business_id = ?',
    [orderId, businessId],
  );
  if (!existing) return null;
  await db.run(
    `UPDATE wm_store_orders SET
     fulfilment_status = ?, payment_status = ?, tracking_number = ?, carrier = ?, notes = ?, updated_at = ?
     WHERE id = ? AND business_id = ?`,
    [
      patch.fulfilment_status ?? existing.fulfilment_status,
      patch.payment_status ?? existing.payment_status,
      patch.tracking_number ?? existing.tracking_number,
      patch.carrier ?? existing.carrier,
      patch.notes ?? existing.notes,
      nowIso(),
      orderId,
      businessId,
    ],
  );
  const updated = await db.get<Record<string, unknown>>('SELECT * FROM wm_store_orders WHERE id = ?', [orderId]);
  return updated ? mapOrderRow(updated) : null;
}

export async function recordStoreEvent(input: {
  businessId: string;
  eventType: 'visit' | 'product_view' | 'add_to_cart' | 'checkout_start' | 'purchase';
  productId?: string;
  sessionId?: string;
  consentGranted: boolean;
}): Promise<void> {
  if (!input.consentGranted) return; // Respect consent strictly.
  const db = await getDb();
  await db.run(
    `INSERT INTO wm_store_events (id, business_id, event_type, product_id, session_id, consent_granted, meta_json, created_at)
     VALUES (?, ?, ?, ?, ?, 1, '{}', ?)`,
    [newId('evt'), input.businessId, input.eventType, input.productId || '', input.sessionId || '', nowIso()],
  );
}

export async function getStoreFunnel(businessId: string, owner: OwnerContext): Promise<Record<string, number> | null> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return null;
  const db = await getDb();
  const rows = await db.all<{ event_type: string; c: number }>(
    'SELECT event_type, COUNT(*) AS c FROM wm_store_events WHERE business_id = ? GROUP BY event_type',
    [businessId],
  );
  const out: Record<string, number> = { visit: 0, product_view: 0, add_to_cart: 0, checkout_start: 0, purchase: 0 };
  for (const r of rows) out[r.event_type] = Number(r.c);
  return out;
}

export async function listMarketingAssets(businessId: string, owner: OwnerContext): Promise<Array<{ id: string; kind: string; title: string; locale: string; content: string; status: string; created_at: string }> | null> {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return null;
  const db = await getDb();
  return db.all('SELECT id, kind, title, locale, content, status, created_at FROM wm_marketing_assets WHERE business_id = ? ORDER BY created_at DESC', [businessId]);
}

export async function generateMarketingAsset(
  businessId: string,
  owner: OwnerContext,
  kind: 'launch_plan' | 'social_post' | 'email' | 'ad_angle' | 'seo_meta',
  locale: LocaleCode,
) {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return null;
  const dir = biz.directions_json[biz.active_direction];
  const isDe = locale === 'de';
  let title = '';
  let content = '';
  if (kind === 'social_post') {
    title = isDe ? `Launch-Post für ${biz.brand_name}` : `Launch post for ${biz.brand_name}`;
    content = isDe
      ? `Weniger schleppen, entspannter ankommen.\n\n${biz.brand_name} startet in ${biz.market_city} mit einer kleinen Auswahl an Reise-Essentials – inklusive 19 % MwSt., ohne versteckte Gebühren.\n\nVorschau ansehen: whoismoth.com/s/${biz.slug}\n(Demo-Entwurf vor dem Livegang prüfen)`
      : `Pack cleaner. Move lighter.\n\n${biz.brand_name} brings a focused collection of travel essentials to ${biz.market_city} — priced clearly in EUR with 19% VAT included.\n\nPreview the store: whoismoth.com/s/${biz.slug}\n(Review real product photos before publishing)`;
  } else if (kind === 'email') {
    title = isDe ? 'Willkommens-E-Mail (Entwurf)' : 'Waitlist welcome email (draft)';
    content = isDe
      ? `Betreff: ${biz.brand_name} ist fast startklar\n\nHallo,\n\nvielen Dank für dein Interesse an ${dir.name}. Wir prüfen aktuell unsere ersten Musterlieferungen, bevor wir offiziell öffnen.\n\nDu bekommst eine kurze Nachricht, sobald die ersten Sets versandbereit sind.`
      : `Subject: ${biz.brand_name} is almost ready\n\nHi,\n\nThanks for checking out ${dir.name}. We are inspecting physical samples before opening live orders across Germany.\n\nWe will send one short email when the first batch is ready to ship.`;
  } else if (kind === 'ad_angle') {
    title = isDe ? 'Test-Winkel (nur nach Freigabe)' : 'One-change ad hypothesis';
    content = isDe
      ? `Hypothese: Fokus auf "Handgepäck-tauglich ohne Aufpreis" könnte die Klickrate erhöhen.\nNächster Schritt: Ein klares Foto im Vergleich mit einem Cabin-Trolley testen (kein Budget starten, bevor ein echtes Muster vorliegt).`
      : `Hypothesis: Leading with "Fits European overhead bins" may outperform generic lifestyle slogans.\nNext step: Test one real cabin-size comparison photo once your physical sample arrives.`;
  } else if (kind === 'seo_meta') {
    title = isDe ? 'SEO-Meta-Vorschlag (DE)' : 'SEO metadata check (EN)';
    content = `Title: ${isDe ? biz.seo_json.titleDe : biz.seo_json.titleEn}\nDescription: ${isDe ? biz.seo_json.descriptionDe : biz.seo_json.descriptionEn}\nTip: Avoid creating thin keyword pages; write one honest FAQ entry per real buyer question.`;
  } else {
    title = isDe ? '14-Tage-Startplan' : '14-day launch plan';
    content = `1. Order 1 sample.\n2. Replace placeholder photos.\n3. Confirm Impressum, GDPR, AGB, Widerrufsbelehrung & LUCID.\n4. Connect payment provider.\n5. Run 1 end-to-end test order.\n6. Publish and collect first 5 buyer impressions.`;
  }

  const db = await getDb();
  const id = newId('mkt');
  const now = nowIso();
  await db.run(
    'INSERT INTO wm_marketing_assets (id, business_id, kind, title, locale, content, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [id, businessId, kind, title, locale, content, 'draft', now],
  );
  return { id, kind, title, locale, content, status: 'draft', created_at: now };
}

export const TRIAL_DAYS = 3;

export async function ensureUserTrial(userId: string): Promise<void> {
  if (!userId) return;
  const db = await getDb();
  const existing = await db.get<{ id: string }>('SELECT id FROM wm_subscriptions WHERE user_id = ?', [userId]);
  if (existing) return;
  const now = new Date();
  const trialEnd = new Date(now.getTime() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const id = `sub_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
  await db
    .run(
      `INSERT INTO wm_subscriptions (id, user_id, plan, status, whop_membership_id, whop_product_id, store_limit, ai_budget_monthly, ai_used_monthly, period_end, updated_at)
       VALUES (?, ?, 'starter', 'trialing', '', '', 1, 150, 0, ?, ?)`,
      [id, userId, trialEnd, now.toISOString()],
    )
    .catch(() => undefined);
}

export async function getSubscriptionForUser(userId: string | null): Promise<{
  plan: PlanKey;
  status: string;
  storeLimit: number;
  aiBudgetMonthly: number;
  aiUsedMonthly: number;
  canPublish: boolean;
  whopConfigured: boolean;
  isTrialing: boolean;
  trialEndsAt: string | null;
  trialDaysLeft: number;
  introOfferLabel: string;
  checkoutUrls: Record<'starter' | 'growth' | 'agency', string>;
}> {
  const checkoutUrls = {
    starter: process.env.WHOP_CHECKOUT_STARTER_URL || '',
    growth: process.env.WHOP_CHECKOUT_GROWTH_URL || '',
    agency: process.env.WHOP_CHECKOUT_AGENCY_URL || '',
  };
  const whopConfigured = Boolean(
    process.env.WHOP_API_KEY || process.env.WHOP_WEBHOOK_SECRET || checkoutUrls.starter || checkoutUrls.growth,
  );
  const introOfferLabel = '$1/mo for 3 months';

  if (!userId) {
    return {
      plan: 'free',
      status: 'trialing',
      storeLimit: 1,
      aiBudgetMonthly: 25,
      aiUsedMonthly: 0,
      canPublish: false,
      whopConfigured,
      isTrialing: true,
      trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 24 * 60 * 60 * 1000).toISOString(),
      trialDaysLeft: TRIAL_DAYS,
      introOfferLabel,
      checkoutUrls,
    };
  }

  // Automatically start a 3-day free trial for newly registered accounts with no subscription row yet.
  await ensureUserTrial(userId);

  const db = await getDb();
  const row = await db.get<Record<string, unknown>>('SELECT * FROM wm_subscriptions WHERE user_id = ?', [userId]);
  const plan = (row?.plan as PlanKey) || 'starter';
  const status = String(row?.status || 'trialing');
  const periodEnd = row?.period_end ? String(row.period_end) : null;
  const trialMs = periodEnd ? new Date(periodEnd).getTime() - Date.now() : 0;
  const isTrialing = status === 'trialing';
  const trialActive = isTrialing && trialMs > 0;
  const trialDaysLeft = trialActive ? Math.max(1, Math.ceil(trialMs / (1000 * 60 * 60 * 24))) : 0;
  const def = PLANS.find((p) => p.key === plan) || PLANS[0];

  return {
    plan,
    status,
    storeLimit: Number(row?.store_limit ?? def.storeLimit),
    aiBudgetMonthly: Number(row?.ai_budget_monthly ?? def.aiBudgetMonthly),
    aiUsedMonthly: Number(row?.ai_used_monthly ?? 0),
    canPublish: def.canPublish && (status === 'active' || trialActive),
    whopConfigured,
    isTrialing,
    trialEndsAt: periodEnd,
    trialDaysLeft,
    introOfferLabel,
    checkoutUrls,
  };
}

export async function publishBusinessCheck(businessId: string, owner: OwnerContext) {
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) return { ok: false, error: 'Store not found.' };
  const products = (await listBusinessProducts(businessId, owner)) || [];
  const sub = await getSubscriptionForUser(owner.userId);
  const report = evaluateReadiness(biz, products, { canPublishPlan: sub.canPublish });
  if (!sub.canPublish) {
    return { ok: false, error: 'A paid plan (Starter or Growth) is required to publish live.', report, needsPlan: true };
  }
  if (!report.canPublish) {
    return { ok: false, error: 'Complete all mandatory readiness checks before publishing.', report };
  }
  const updated = await updateBusiness(businessId, owner, { status: 'published' }, 'Published live storefront');
  return { ok: true, business: updated, report };
}

export async function getAdminPlatformOverview() {
  const db = await getDb();
  const [users, stores, published, orders, jobs, failedJobs] = await Promise.all([
    db.get<{ c: number }>('SELECT COUNT(*) AS c FROM users'),
    db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_businesses'),
    db.get<{ c: number }>("SELECT COUNT(*) AS c FROM wm_businesses WHERE status = 'published'"),
    db.get<{ c: number; rev: number }>('SELECT COUNT(*) AS c, COALESCE(SUM(total_cents), 0) AS rev FROM wm_store_orders'),
    db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_generation_jobs'),
    db.get<{ c: number }>("SELECT COUNT(*) AS c FROM wm_generation_jobs WHERE status = 'failed'"),
  ]);
  const recentStores = await db.all<Record<string, unknown>>(
    'SELECT id, slug, brand_name, market_city, status, ai_provider, active_direction, created_at FROM wm_businesses ORDER BY created_at DESC LIMIT 20',
  );
  return {
    totalUsers: Number(users?.c ?? 0),
    totalStores: Number(stores?.c ?? 0),
    publishedStores: Number(published?.c ?? 0),
    totalOrders: Number(orders?.c ?? 0),
    totalOrderVolumeCents: Number(orders?.rev ?? 0),
    totalJobs: Number(jobs?.c ?? 0),
    failedJobs: Number(failedJobs?.c ?? 0),
    recentStores,
  };
}
