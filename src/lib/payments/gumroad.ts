// Gumroad checkout and purchase verification.
//
// How a purchase is trusted (nothing is granted from the browser's return):
//   1. We create a random purchase reference bound to one report and send the
//      buyer to the Gumroad product URL with ?whoismoth_ref=<ref>.
//   2. Gumroad's Ping (sale notification) POSTs form data to
//      /api/webhooks/gumroad?token=<GUMROAD_WEBHOOK_SECRET>. Pings are not
//      signed, so the secret URL token only filters noise — it is NOT treated
//      as proof of payment.
//   3. We confirm the sale directly with Gumroad's API: GET /v2/sales/:id with
//      the seller's access token, or, if no token is configured, POST
//      /v2/licenses/verify with the license key from the ping.
//   4. Only a confirmed, non-refunded sale for our product unlocks the report,
//      and a sale ID can unlock exactly one report (unique constraint).
// Buyers whose ping went missing can paste the license key from their Gumroad
// receipt; it goes through the same verification and binding rules.
import { getDb, nowIso, transaction } from '../db.ts';
import { randomId, safeEqual, sha256 } from '../crypto.ts';
import type { AppEnv } from '../env.ts';

const API = 'https://api.gumroad.com/v2';
export const INTENT_TTL_MS = 24 * 60 * 60_000;
export const REF_PARAM = 'whoismoth_ref';

export interface VerifiedSale {
  saleId: string;
  productId: string;
  priceCents: number;
  currency: string;
  refunded: boolean;
  disputed: boolean;
  test: boolean;
  method: 'sales_api' | 'license_verify';
}

export type VerifyError =
  | 'no_verification_method'
  | 'sale_not_found'
  | 'product_mismatch'
  | 'test_purchase_rejected'
  | 'amount_mismatch'
  | 'provider_unavailable'
  | 'invalid_license';

type VerifyResult = { ok: true; sale: VerifiedSale } | { ok: false; error: VerifyError; transient?: boolean };

const truthy = (v: unknown) => v === true || v === 'true' || v === 1 || v === '1';

function checkSale(sale: VerifiedSale, e: AppEnv): VerifyResult {
  if (!e.gumroad.productId || sale.productId !== e.gumroad.productId) return { ok: false, error: 'product_mismatch' };
  if (sale.test && !e.gumroad.allowTestPurchases) return { ok: false, error: 'test_purchase_rejected' };
  if (!sale.refunded && !sale.disputed && !sale.test && e.gumroad.expectedPriceCents !== null && sale.priceCents < e.gumroad.expectedPriceCents) {
    return { ok: false, error: 'amount_mismatch' };
  }
  return { ok: true, sale };
}

export async function verifySaleViaApi(saleId: string, e: AppEnv, fetchImpl: typeof fetch): Promise<VerifyResult> {
  if (!e.gumroad.accessToken) return { ok: false, error: 'no_verification_method' };
  let res: Response;
  try {
    res = await fetchImpl(`${API}/sales/${encodeURIComponent(saleId)}`, {
      headers: { Authorization: `Bearer ${e.gumroad.accessToken}` },
    });
  } catch {
    return { ok: false, error: 'provider_unavailable', transient: true };
  }
  if (res.status >= 500) return { ok: false, error: 'provider_unavailable', transient: true };
  const body = (await res.json().catch(() => null)) as { success?: boolean; sale?: Record<string, unknown> } | null;
  if (!res.ok || !body?.success || !body.sale) return { ok: false, error: 'sale_not_found' };
  const s = body.sale;
  return checkSale(
    {
      saleId: String(s.id ?? saleId),
      productId: String(s.product_id ?? ''),
      priceCents: Number(s.price ?? 0),
      currency: String(s.currency ?? 'usd').toLowerCase(),
      refunded: truthy(s.refunded) || truthy(s.partially_refunded),
      disputed: truthy(s.chargedback) || truthy(s.chargebacked) || truthy(s.disputed),
      test: truthy(s.test),
      method: 'sales_api',
    },
    e,
  );
}

export async function verifyLicenseKey(licenseKey: string, e: AppEnv, fetchImpl: typeof fetch): Promise<VerifyResult> {
  if (!e.gumroad.productId) return { ok: false, error: 'no_verification_method' };
  if (!/^[A-Za-z0-9-]{8,64}$/.test(licenseKey)) return { ok: false, error: 'invalid_license' };
  let res: Response;
  try {
    res = await fetchImpl(`${API}/licenses/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ product_id: e.gumroad.productId, license_key: licenseKey, increment_uses_count: 'false' }).toString(),
    });
  } catch {
    return { ok: false, error: 'provider_unavailable', transient: true };
  }
  if (res.status >= 500) return { ok: false, error: 'provider_unavailable', transient: true };
  const body = (await res.json().catch(() => null)) as { success?: boolean; purchase?: Record<string, unknown> } | null;
  if (!res.ok || !body?.success || !body.purchase) return { ok: false, error: 'invalid_license' };
  const p = body.purchase;
  if (!p.sale_id) return { ok: false, error: 'invalid_license' };
  return checkSale(
    {
      saleId: String(p.sale_id),
      productId: String(p.product_id ?? e.gumroad.productId),
      priceCents: Number(p.price ?? 0),
      currency: String(p.currency ?? 'usd').toLowerCase(),
      refunded: truthy(p.refunded),
      disputed: truthy(p.chargebacked) || truthy(p.disputed),
      test: truthy(p.test),
      method: 'license_verify',
    },
    e,
  );
}

// ---------- Intents (checkout start) ----------

export type CheckoutStart = { ok: true; url: string } | { ok: false; error: 'not_configured' | 'already_paid' };

export function startCheckout(reportId: string, e: AppEnv, now = new Date()): CheckoutStart {
  if (!e.gumroad.productUrl || !e.gumroad.productId || !e.gumroad.webhookToken) return { ok: false, error: 'not_configured' };
  const db = getDb();
  const report = db.prepare('SELECT purchase_status FROM reports WHERE id = ?').get(reportId) as { purchase_status: string } | undefined;
  if (report?.purchase_status === 'paid') return { ok: false, error: 'already_paid' };
  const ref = randomId(18);
  transaction(db, () => {
    db.prepare("INSERT INTO purchase_intents (ref, report_id, status, created_at, expires_at) VALUES (?, ?, 'pending', ?, ?)").run(
      ref,
      reportId,
      nowIso(now),
      nowIso(new Date(now.getTime() + INTENT_TTL_MS)),
    );
    db.prepare("UPDATE reports SET purchase_status = 'pending', updated_at = ? WHERE id = ? AND purchase_status IN ('free','pending')").run(nowIso(now), reportId);
  });
  const url = new URL(e.gumroad.productUrl);
  url.searchParams.set(REF_PARAM, ref);
  url.searchParams.set('wanted', 'true');
  return { ok: true, url: url.toString() };
}

// ---------- Fulfilment ----------

export type FulfilOutcome = 'fulfilled' | 'already_fulfilled' | 'sale_bound_elsewhere' | 'report_missing';

function recomputePurchaseStatus(reportId: string): void {
  const db = getDb();
  const good = db
    .prepare("SELECT 1 FROM payments WHERE report_id = ? AND verification_status = 'verified' AND refund_status = 'none' LIMIT 1")
    .get(reportId);
  const any = db.prepare('SELECT 1 FROM payments WHERE report_id = ? LIMIT 1').get(reportId);
  const status = good ? 'paid' : any ? 'refunded' : 'free';
  db.prepare('UPDATE reports SET purchase_status = ?, updated_at = ? WHERE id = ?').run(status, nowIso(), reportId);
}

export function fulfil(reportId: string, sale: VerifiedSale, now = new Date()): FulfilOutcome {
  const db = getDb();
  return transaction(db, () => {
    const existing = db
      .prepare("SELECT report_id FROM payments WHERE provider = 'gumroad' AND external_sale_id = ?")
      .get(sale.saleId) as { report_id: string | null } | undefined;
    if (existing) return existing.report_id === reportId ? 'already_fulfilled' : 'sale_bound_elsewhere';
    const report = db.prepare('SELECT id FROM reports WHERE id = ?').get(reportId);
    if (!report) return 'report_missing';
    db.prepare(
      `INSERT INTO payments (id, report_id, provider, external_sale_id, product_id, amount_cents, currency,
        verification_status, verification_method, refund_status, is_test, created_at, updated_at)
       VALUES (?, ?, 'gumroad', ?, ?, ?, ?, 'verified', ?, 'none', ?, ?, ?)`,
    ).run(randomId(), reportId, sale.saleId, sale.productId, sale.priceCents, sale.currency, sale.method, sale.test ? 1 : 0, nowIso(now), nowIso(now));
    db.prepare("UPDATE purchase_intents SET status = 'fulfilled' WHERE report_id = ?").run(reportId);
    recomputePurchaseStatus(reportId);
    return 'fulfilled';
  });
}

export function markRefund(saleId: string, status: 'refunded' | 'disputed'): boolean {
  const db = getDb();
  return transaction(db, () => {
    const row = db.prepare("SELECT report_id FROM payments WHERE provider = 'gumroad' AND external_sale_id = ?").get(saleId) as
      | { report_id: string | null }
      | undefined;
    if (!row) return false;
    db.prepare("UPDATE payments SET refund_status = ?, updated_at = ? WHERE provider = 'gumroad' AND external_sale_id = ?").run(status, nowIso(), saleId);
    if (row.report_id) recomputePurchaseStatus(row.report_id);
    return true;
  });
}

// ---------- Inbound ping ----------

export interface PingResult {
  httpStatus: number;
  outcome: string;
}

function recordEvent(eventKey: string, saleId: string | null, outcome: string, errorCode: string | null): boolean {
  try {
    getDb()
      .prepare('INSERT INTO payment_events (id, provider, event_key, external_sale_id, outcome, error_code, received_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(randomId(), 'gumroad', eventKey, saleId, outcome, errorCode, nowIso());
    return true;
  } catch {
    return false; // UNIQUE(event_key) — already processed
  }
}

function finishEvent(eventKey: string, outcome: string, errorCode: string | null): void {
  getDb().prepare('UPDATE payment_events SET outcome = ?, error_code = ? WHERE event_key = ?').run(outcome, errorCode, eventKey);
}

export async function handleGumroadPing(
  rawBody: string,
  providedToken: string | null,
  e: AppEnv,
  fetchImpl: typeof fetch = fetch,
): Promise<PingResult> {
  if (!e.gumroad.webhookToken || !providedToken || !safeEqual(providedToken, e.gumroad.webhookToken)) {
    return { httpStatus: 401, outcome: 'bad_token' };
  }
  if (rawBody.length > 64_000) return { httpStatus: 413, outcome: 'too_large' };

  const params = new URLSearchParams(rawBody);
  const saleId = params.get('sale_id');
  const eventKey = sha256(rawBody);

  if (!recordEvent(eventKey, saleId, 'processing', null)) return { httpStatus: 200, outcome: 'duplicate_event' };

  if (!saleId || !/^[A-Za-z0-9_=-]{4,80}$/.test(saleId)) {
    finishEvent(eventKey, 'rejected', 'missing_sale_id');
    return { httpStatus: 200, outcome: 'rejected' };
  }

  let verified: VerifyResult;
  if (e.gumroad.accessToken) verified = await verifySaleViaApi(saleId, e, fetchImpl);
  else if (params.get('license_key')) verified = await verifyLicenseKey(params.get('license_key')!, e, fetchImpl);
  else verified = { ok: false, error: 'no_verification_method' };

  if (verified.ok && verified.sale.saleId !== saleId) verified = { ok: false, error: 'sale_not_found' };
  // The ping's own test flag is honoured even if the API omits one.
  if (verified.ok && truthy(params.get('test')) && !e.gumroad.allowTestPurchases) verified = { ok: false, error: 'test_purchase_rejected' };

  if (!verified.ok) {
    if (verified.transient) {
      // Let Gumroad retry: forget this event so an identical retry is processed.
      getDb().prepare('DELETE FROM payment_events WHERE event_key = ?').run(eventKey);
      return { httpStatus: 503, outcome: 'retry' };
    }
    finishEvent(eventKey, 'rejected', verified.error);
    return { httpStatus: 200, outcome: 'rejected' };
  }

  const sale = verified.sale;
  if (sale.refunded || sale.disputed || truthy(params.get('refunded')) || truthy(params.get('disputed'))) {
    const found = markRefund(sale.saleId, sale.disputed || truthy(params.get('disputed')) ? 'disputed' : 'refunded');
    finishEvent(eventKey, 'refunded', found ? null : 'unknown_sale');
    return { httpStatus: 200, outcome: 'refunded' };
  }

  const ref = params.get(`url_params[${REF_PARAM}]`);
  const intent = ref && /^[A-Za-z0-9_-]{10,40}$/.test(ref)
    ? (getDb().prepare('SELECT report_id FROM purchase_intents WHERE ref = ?').get(ref) as { report_id: string } | undefined)
    : undefined;
  if (!intent) {
    finishEvent(eventKey, 'rejected', 'unknown_reference');
    return { httpStatus: 200, outcome: 'rejected' };
  }

  const outcome = fulfil(intent.report_id, sale);
  finishEvent(eventKey, outcome === 'fulfilled' || outcome === 'already_fulfilled' ? outcome : 'rejected', outcome === 'fulfilled' || outcome === 'already_fulfilled' ? null : outcome);
  return { httpStatus: 200, outcome };
}

export type RedeemResult =
  | { ok: true; outcome: 'fulfilled' | 'already_fulfilled' }
  | { ok: false; error: VerifyError | 'sale_bound_elsewhere' | 'refunded' | 'report_missing' };

/** Buyer-initiated fallback: paste the license key from the Gumroad receipt. */
export async function redeemLicense(reportId: string, licenseKey: string, e: AppEnv, fetchImpl: typeof fetch = fetch): Promise<RedeemResult> {
  const v = await verifyLicenseKey(licenseKey.trim(), e, fetchImpl);
  if (!v.ok) return { ok: false, error: v.error };
  if (v.sale.refunded || v.sale.disputed) return { ok: false, error: 'refunded' };
  const outcome = fulfil(reportId, v.sale);
  if (outcome === 'fulfilled' || outcome === 'already_fulfilled') return { ok: true, outcome };
  return { ok: false, error: outcome };
}
