// Funding paid tables through Gumroad.
//
// Gumroad does not split one purchase between several people, so WHOISMOTH
// collects the full amount (reward pool + platform fee) as one sale, credits
// each judge's ledger when their take is approved, and an admin records the
// payout to the judge. Nothing is ever granted from the browser's return trip:
//   1. "Fund this table" creates an order with a random ref and sends the creator
//      to the Gumroad product (a pay-what-you-want product) with ?whoismoth_ref=.
//   2. Gumroad's Ping POSTs to /api/webhooks/gumroad?token=<GUMROAD_WEBHOOK_SECRET>.
//      Pings are not signed, so the token only filters noise.
//   3. Every sale is re-confirmed with GET /v2/sales/:id using our access token.
//   4. Only a confirmed, non-refunded, non-test sale for our product whose
//      price covers the order amount marks the order paid and opens the table.
//      A sale id can fund exactly one order (unique constraint).
import { getDb, nowIso } from './db.ts';
import { randomId, safeEqual, sha256 } from './crypto.ts';
import type { AppEnv } from './env.ts';
import { audit } from './audit.ts';
import { voidTableRewards } from './settlement.ts';
import { sendMatchAlerts } from './alerts.ts';
import { notify } from './notify.ts';

const API = 'https://api.gumroad.com/v2';
export const REF_PARAM = 'whoismoth_ref';

export interface VerifiedSale {
  saleId: string;
  productId: string;
  priceCents: number;
  refunded: boolean;
  disputed: boolean;
  test: boolean;
}

type VerifyResult = { ok: true; sale: VerifiedSale } | { ok: false; error: string; transient?: boolean };
const truthy = (v: unknown) => v === true || v === 'true' || v === 1 || v === '1';

export async function verifySale(saleId: string, e: AppEnv, fetchImpl: typeof fetch): Promise<VerifyResult> {
  if (!e.gumroad.accessToken) return { ok: false, error: 'no_verification_method' };
  let res: Response;
  try {
    res = await fetchImpl(`${API}/sales/${encodeURIComponent(saleId)}`, { headers: { Authorization: `Bearer ${e.gumroad.accessToken}` } });
  } catch {
    return { ok: false, error: 'provider_unavailable', transient: true };
  }
  if (res.status >= 500) return { ok: false, error: 'provider_unavailable', transient: true };
  const body = (await res.json().catch(() => null)) as { success?: boolean; sale?: Record<string, unknown> } | null;
  if (!res.ok || !body?.success || !body.sale) return { ok: false, error: 'sale_not_found' };
  const s = body.sale;
  const sale: VerifiedSale = {
    saleId: String(s.id ?? ''),
    productId: String(s.product_id ?? ''),
    priceCents: Number(s.price ?? 0),
    refunded: truthy(s.refunded) || truthy(s.partially_refunded),
    disputed: truthy(s.chargedback) || truthy(s.chargebacked) || truthy(s.disputed),
    test: truthy(s.test),
  };
  if (sale.saleId !== saleId) return { ok: false, error: 'sale_not_found' };
  if (!e.gumroad.productId || sale.productId !== e.gumroad.productId) return { ok: false, error: 'product_mismatch' };
  if (sale.test && !e.gumroad.allowTestPurchases) return { ok: false, error: 'test_purchase_rejected' };
  return { ok: true, sale };
}

// ---------- checkout ----------

export type FundStart = { ok: true; url: string; amountCents: number } | { ok: false; error: 'not_configured' | 'not_found' | 'not_owner' | 'already_funded' };

export async function startFunding(productId: string, userId: string, e: AppEnv, now = new Date()): Promise<FundStart> {
  if (!e.gumroad.productUrl || !e.gumroad.productId || !e.gumroad.webhookToken || !e.gumroad.accessToken) return { ok: false, error: 'not_configured' };
  const db = await getDb();
  const p = await db.get<{ owner_id: string; status: string; reward_pool_cents: number; fee_cents: number }>(
    'SELECT owner_id, status, reward_pool_cents, fee_cents FROM products WHERE id = ?',
    [productId],
  );
  if (!p) return { ok: false, error: 'not_found' };
  if (p.owner_id !== userId) return { ok: false, error: 'not_owner' };
  if (p.status !== 'awaiting_funding') return { ok: false, error: 'already_funded' };
  const amountCents = Number(p.reward_pool_cents) + Number(p.fee_cents);
  const ref = randomId(18);
  await db.run("INSERT INTO orders (id, product_id, ref, amount_cents, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)", [
    randomId(),
    productId,
    ref,
    amountCents,
    nowIso(now),
  ]);
  const url = new URL(e.gumroad.productUrl);
  url.searchParams.set(REF_PARAM, ref);
  url.searchParams.set('wanted', 'true');
  // Pre-fills pay-what-you-want amounts where Gumroad supports it. The amount is
  // also shown on our page; the server checks the paid price either way.
  url.searchParams.set('price', (amountCents / 100).toFixed(2));
  return { ok: true, url: url.toString(), amountCents };
}

// ---------- fulfilment ----------

export type FulfilOutcome = 'funded' | 'already_funded' | 'sale_bound_elsewhere' | 'underpaid' | 'unknown_reference';

export async function fulfilOrder(ref: string, sale: VerifiedSale, now = new Date()): Promise<FulfilOutcome> {
  return (await getDb()).tx(async (db) => {
    const order = await db.get<{ id: string; product_id: string; amount_cents: number; status: string; external_sale_id: string | null }>(
      'SELECT id, product_id, amount_cents, status, external_sale_id FROM orders WHERE ref = ?',
      [ref],
    );
    if (!order) return 'unknown_reference';
    const bound = await db.get<{ id: string }>('SELECT id FROM orders WHERE external_sale_id = ?', [sale.saleId]);
    if (bound && bound.id !== order.id) return 'sale_bound_elsewhere';
    if (order.status === 'paid') return 'already_funded';
    if (sale.priceCents < Number(order.amount_cents)) return 'underpaid';
    const changed = await db.run(
      "UPDATE orders SET status = 'paid', external_sale_id = ?, verification_method = 'sales_api', is_test = ?, paid_at = ? WHERE id = ? AND status = 'pending'",
      [sale.saleId, sale.test ? 1 : 0, nowIso(now), order.id],
    );
    if (changed === 0) return 'already_funded';
    const opened = await db.run(
      "UPDATE products SET status = 'open', funded_at = ?, updated_at = ? WHERE id = ? AND status = 'awaiting_funding'",
      [nowIso(now), nowIso(now), order.product_id],
    );
    const p = await db.get<{ owner_id: string; slug: string; name: string }>('SELECT owner_id, slug, name FROM products WHERE id = ?', [order.product_id]);
    if (p && opened) await notify(p.owner_id, `Payment confirmed. ${p.name} is open and paid seats can be claimed.`, `/p/${p.slug}`, db);
    await audit('payment.funded', null, { productId: order.product_id, orderId: order.id, amountCents: sale.priceCents, test: sale.test }, db);
    return 'funded';
  });
}

export async function markOrderRefunded(saleId: string): Promise<boolean> {
  return (await getDb()).tx(async (db) => {
    const order = await db.get<{ id: string; product_id: string }>('SELECT id, product_id FROM orders WHERE external_sale_id = ?', [saleId]);
    if (!order) return false;
    await db.run("UPDATE orders SET status = 'refunded' WHERE id = ?", [order.id]);
    // Close the table to new claims. Rewards already approved stay owed to judges;
    // an admin settles any shortfall (see README → Refunds).
    // Money that already cleared stays with reviewers (an admin can claw it back for fraud). Money still in
    // clearing is voided, and the table stops paying: nothing more is owed, so nothing is credited back either.
    const voided = await voidTableRewards(order.product_id, 'Order refunded: reward voided', new Date(), db);
    await db.run("UPDATE products SET status = CASE WHEN status IN ('open', 'awaiting_funding') THEN 'closed' ELSE status END, funded_at = NULL, settled_at = ?, updated_at = ? WHERE id = ?", [nowIso(), nowIso(), order.product_id]);
    await audit('payment.refunded', null, { productId: order.product_id, orderId: order.id, ...voided }, db);
    return true;
  });
}

// ---------- inbound ping ----------

export async function handleGumroadPing(rawBody: string, providedToken: string | null, e: AppEnv, fetchImpl: typeof fetch = fetch): Promise<{ httpStatus: number; outcome: string }> {
  if (!e.gumroad.webhookToken || !providedToken || !safeEqual(providedToken, e.gumroad.webhookToken)) return { httpStatus: 401, outcome: 'bad_token' };
  if (rawBody.length > 64_000) return { httpStatus: 413, outcome: 'too_large' };
  const params = new URLSearchParams(rawBody);
  const saleId = params.get('sale_id');
  const eventKey = sha256(rawBody);
  const db = await getDb();

  const fresh = await db.run(
    `INSERT INTO payment_events (id, event_key, external_sale_id, outcome, error_code, received_at)
     VALUES (?, ?, ?, 'processing', NULL, ?) ON CONFLICT (event_key) DO NOTHING`,
    [randomId(), eventKey, saleId, nowIso()],
  );
  if (!fresh) return { httpStatus: 200, outcome: 'duplicate_event' };
  const finish = (outcome: string, code: string | null) => db.run('UPDATE payment_events SET outcome = ?, error_code = ? WHERE event_key = ?', [outcome, code, eventKey]);

  if (!saleId || !/^[A-Za-z0-9_=-]{4,80}$/.test(saleId)) {
    await finish('rejected', 'missing_sale_id');
    return { httpStatus: 200, outcome: 'rejected' };
  }
  let v = await verifySale(saleId, e, fetchImpl);
  if (v.ok && truthy(params.get('test')) && !e.gumroad.allowTestPurchases) v = { ok: false, error: 'test_purchase_rejected' };
  if (!v.ok) {
    if (v.transient) {
      await db.run('DELETE FROM payment_events WHERE event_key = ?', [eventKey]); // let Gumroad retry
      return { httpStatus: 503, outcome: 'retry' };
    }
    await finish('rejected', v.error);
    return { httpStatus: 200, outcome: 'rejected' };
  }
  if (v.sale.refunded || v.sale.disputed || truthy(params.get('refunded')) || truthy(params.get('disputed'))) {
    const found = await markOrderRefunded(v.sale.saleId);
    await finish('refunded', found ? null : 'unknown_sale');
    return { httpStatus: 200, outcome: 'refunded' };
  }
  const ref = params.get(`url_params[${REF_PARAM}]`);
  if (!ref || !/^[A-Za-z0-9_-]{10,40}$/.test(ref)) {
    await finish('rejected', 'unknown_reference');
    return { httpStatus: 200, outcome: 'rejected' };
  }
  const outcome = await fulfilOrder(ref, v.sale);
  if (outcome === 'funded') {
    // The table just opened: tell reviewers whose skills match. A failure here must never undo a payment.
    try {
      const o = await db.get<{ product_id: string }>('SELECT product_id FROM orders WHERE ref = ?', [ref]);
      if (o) await sendMatchAlerts(o.product_id);
    } catch {
      /* alerts are best effort */
    }
  }
  const good = outcome === 'funded' || outcome === 'already_funded';
  await finish(good ? outcome : 'rejected', good ? null : outcome);
  return { httpStatus: 200, outcome };
}
