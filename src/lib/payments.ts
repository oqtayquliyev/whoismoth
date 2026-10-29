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
import { getDb, nowIso, type Db } from './db.ts';
import { randomId, safeEqual, sha256 } from './crypto.ts';
import type { AppEnv } from './env.ts';
import { audit } from './audit.ts';
import { voidTableRewards } from './settlement.ts';
import { sendMatchAlerts } from './alerts.ts';
import { notify } from './notify.ts';
import { getPricing, allowedProductIds, paymentsReady } from './settings.ts';
import { balanceDue, checkoutFor, coveredRewards } from './budget.ts';
import { committedRewards, creditPendingReward } from './takes.ts';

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

export async function verifySale(saleId: string, e: AppEnv, fetchImpl: typeof fetch, opts: { productIds?: string[]; allowTest?: boolean } = {}): Promise<VerifyResult> {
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
  const ids = opts.productIds ?? (e.gumroad.productId ? [e.gumroad.productId] : []);
  if (!ids.includes(sale.productId)) return { ok: false, error: 'product_mismatch' };
  if (sale.test && !e.gumroad.allowTestPurchases && !opts.allowTest) return { ok: false, error: 'test_purchase_rejected' };
  return { ok: true, sale };
}

// ---------- checkout ----------
//
// A table's budget is paid in one go, or (above the deposit threshold) as a deposit that opens the table and a balance
// paid once the work is done. Each payment goes to the Gumroad product for exactly that amount when the admin set one up
// (a fixed price tier), otherwise to the custom pay-what-you-want product (minimum $25) with the amount prefilled.

export type FundKind = 'full' | 'deposit' | 'balance';
export type FundStart =
  | { ok: true; url: string; amountCents: number; kind: FundKind; fixed: boolean }
  | { ok: false; error: 'not_configured' | 'not_found' | 'not_owner' | 'already_funded' | 'nothing_due' | 'no_product_for_amount' };

/** What the client owes next: the deposit or the full budget before the table opens, the balance after. */
export function nextPayment(p: { status: string; budget_cents: number; paid_cents: number; deposit_cents: number; reward_pool_cents: number; fee_cents: number }): { kind: FundKind; amountCents: number } | null {
  const budget = Number(p.budget_cents) || Number(p.reward_pool_cents) + Number(p.fee_cents);
  const paid = Number(p.paid_cents) || 0;
  if (p.status === 'awaiting_funding' && paid === 0) {
    const dep = Number(p.deposit_cents) || 0;
    return dep > 0 && dep < budget ? { kind: 'deposit', amountCents: dep } : { kind: 'full', amountCents: budget };
  }
  const due = balanceDue(budget, paid);
  return due > 0 ? { kind: 'balance', amountCents: due } : null;
}

export async function startFunding(productId: string, userId: string, e: AppEnv, now = new Date(), opts: { isAdmin?: boolean } = {}): Promise<FundStart> {
  const rules = await getPricing(e);
  if (!paymentsReady(rules, e)) return { ok: false, error: 'not_configured' };
  const db = await getDb();
  const p = await db.get<{ owner_id: string; status: string; reward_pool_cents: number; fee_cents: number; budget_cents: number; paid_cents: number; deposit_cents: number }>(
    'SELECT owner_id, status, reward_pool_cents, fee_cents, budget_cents, paid_cents, deposit_cents FROM products WHERE id = ?',
    [productId],
  );
  if (!p) return { ok: false, error: 'not_found' };
  if (p.owner_id !== userId) return { ok: false, error: 'not_owner' };
  if (p.status !== 'awaiting_funding' && p.status !== 'open' && p.status !== 'closed') return { ok: false, error: 'already_funded' };
  const next = nextPayment(p);
  if (!next) return { ok: false, error: p.status === 'awaiting_funding' ? 'already_funded' : 'nothing_due' };
  const checkout = checkoutFor(next.amountCents, rules);
  if (!checkout) return { ok: false, error: 'no_product_for_amount' };
  const ref = randomId(18);
  const allowTest = Boolean(opts.isAdmin && rules.adminTestPurchases);
  await db.run(
    "INSERT INTO orders (id, product_id, ref, amount_cents, status, created_at, kind, gumroad_product_id, allow_test, created_by) VALUES (?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?)",
    [randomId(), productId, ref, next.amountCents, nowIso(now), next.kind, checkout.productId, allowTest ? 1 : 0, userId],
  );
  const url = new URL(checkout.url);
  url.searchParams.set(REF_PARAM, ref);
  url.searchParams.set('wanted', 'true');
  // A fixed tier already has the right price. For the custom product, prefill the amount where Gumroad supports it;
  // the amount is also shown on our page, and the server checks the paid price either way.
  if (!checkout.fixed) url.searchParams.set('price', (next.amountCents / 100).toFixed(2));
  return { ok: true, url: url.toString(), amountCents: next.amountCents, kind: next.kind, fixed: checkout.fixed };
}

// ---------- fulfilment ----------

export type FulfilOutcome = 'funded' | 'already_funded' | 'sale_bound_elsewhere' | 'underpaid' | 'unknown_reference';

/** Rewards approved while the money did not cover them yet are credited once a later payment does. */
export async function releasePendingRewards(db: Db, productId: string, now = new Date()): Promise<number> {
  const p = await db.get<{ paid_cents: number; budget_cents: number; reward_pool_cents: number; fee_cents: number; name: string }>(
    'SELECT paid_cents, budget_cents, reward_pool_cents, fee_cents, name FROM products WHERE id = ?',
    [productId],
  );
  if (!p) return 0;
  const covered = coveredRewards(Number(p.paid_cents), Number(p.budget_cents) || Number(p.reward_pool_cents) + Number(p.fee_cents), Number(p.reward_pool_cents));
  const pending = await db.all<{ id: string; reward_pending: number }>(
    "SELECT id, reward_pending FROM seats WHERE product_id = ? AND status = 'approved' AND reward_pending > 0 ORDER BY decided_at, position",
    [productId],
  );
  let released = 0;
  for (const s of pending) {
    const committed = await committedRewards(db, productId);
    if (committed + Number(s.reward_pending) > covered) break;
    await creditPendingReward(db, s.id, now);
    released++;
  }
  return released;
}

export async function fulfilOrder(ref: string, sale: VerifiedSale, now = new Date(), method = 'sales_api'): Promise<FulfilOutcome> {
  return (await getDb()).tx(async (db) => {
    const order = await db.get<{ id: string; product_id: string; amount_cents: number; status: string; external_sale_id: string | null; kind: string }>(
      'SELECT id, product_id, amount_cents, status, external_sale_id, kind FROM orders WHERE ref = ?',
      [ref],
    );
    if (!order) return 'unknown_reference';
    const bound = await db.get<{ id: string }>('SELECT id FROM orders WHERE external_sale_id = ?', [sale.saleId]);
    if (bound && bound.id !== order.id) return 'sale_bound_elsewhere';
    if (order.status === 'paid') return 'already_funded';
    if (sale.priceCents < Number(order.amount_cents)) return 'underpaid';
    const changed = await db.run(
      "UPDATE orders SET status = 'paid', external_sale_id = ?, verification_method = ?, is_test = ?, paid_at = ? WHERE id = ? AND status = 'pending'",
      [sale.saleId, method, sale.test ? 1 : 0, nowIso(now), order.id],
    );
    if (changed === 0) return 'already_funded';
    await db.run('UPDATE products SET paid_cents = paid_cents + ?, updated_at = ? WHERE id = ?', [Number(order.amount_cents), nowIso(now), order.product_id]);
    const opened = await db.run(
      "UPDATE products SET status = 'open', funded_at = ?, updated_at = ? WHERE id = ? AND status = 'awaiting_funding'",
      [nowIso(now), nowIso(now), order.product_id],
    );
    const released = await releasePendingRewards(db, order.product_id, now);
    const p = await db.get<{ owner_id: string; slug: string; name: string; budget_cents: number; paid_cents: number }>('SELECT owner_id, slug, name, budget_cents, paid_cents FROM products WHERE id = ?', [order.product_id]);
    if (p) {
      const due = balanceDue(Number(p.budget_cents), Number(p.paid_cents));
      const amount = (Number(order.amount_cents) / 100).toFixed(2);
      const text = opened
        ? `Payment of ${amount} USD confirmed. ${p.name} is open and its seats can be claimed.${due ? ` The balance of ${(due / 100).toFixed(2)} USD is due once the work is done.` : ''}`
        : `Payment of ${amount} USD confirmed for ${p.name}.${released ? ` ${released} approved reward${released === 1 ? ' was' : 's were'} released to the team.` : ''}${due ? ` ${(due / 100).toFixed(2)} USD is still due.` : ' The table is fully paid.'}`;
      await notify(p.owner_id, text, `/p/${p.slug}`, db);
    }
    await audit('payment.funded', null, { productId: order.product_id, orderId: order.id, kind: order.kind, amountCents: sale.priceCents, test: sale.test, method }, db);
    return 'funded';
  });
}

/**
 * Admin test payment: marks the next payment of a table as paid without Gumroad. Only for tables an admin owns or
 * sandbox (test lab) tables, so it can never open a real client's table for free.
 */
export async function simulatePayment(adminId: string, productId: string, now = new Date()): Promise<{ ok: true; kind: FundKind; amountCents: number } | { ok: false; error: string }> {
  const db = await getDb();
  const p = await db.get<{ owner_id: string; is_test: number; status: string; reward_pool_cents: number; fee_cents: number; budget_cents: number; paid_cents: number; deposit_cents: number; owner_email: string }>(
    'SELECT p.owner_id, p.is_test, p.status, p.reward_pool_cents, p.fee_cents, p.budget_cents, p.paid_cents, p.deposit_cents, u.email AS owner_email FROM products p JOIN users u ON u.id = p.owner_id WHERE p.id = ?',
    [productId],
  );
  if (!p) return { ok: false, error: 'Table not found.' };
  if (p.owner_id !== adminId && !p.is_test) return { ok: false, error: 'Test payments work only on your own tables and on test-lab tables.' };
  const next = nextPayment(p);
  if (!next) return { ok: false, error: 'Nothing is due on this table.' };
  const ref = randomId(18);
  await db.run(
    "INSERT INTO orders (id, product_id, ref, amount_cents, status, created_at, kind, allow_test, created_by) VALUES (?, ?, ?, ?, 'pending', ?, ?, 1, ?)",
    [randomId(), productId, ref, next.amountCents, nowIso(now), next.kind, adminId],
  );
  const outcome = await fulfilOrder(ref, { saleId: `sim_${randomId(10)}`, productId: 'simulated', priceCents: next.amountCents, refunded: false, disputed: false, test: true }, now, 'admin_simulated');
  if (outcome !== 'funded') return { ok: false, error: outcome.replace(/_/g, ' ') };
  await audit('payment.simulated', adminId, { productId, kind: next.kind, amountCents: next.amountCents });
  return { ok: true, kind: next.kind, amountCents: next.amountCents };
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
  // Orders an admin started accept Gumroad test purchases (the seller buying their own product), so the whole flow can be tried for real.
  const pingRef = params.get(`url_params[${REF_PARAM}]`);
  const testOk = pingRef && /^[A-Za-z0-9_-]{10,40}$/.test(pingRef) ? Boolean((await db.get<{ allow_test: number }>('SELECT allow_test FROM orders WHERE ref = ?', [pingRef]))?.allow_test) : false;
  const rules = await getPricing(e, db);
  let v = await verifySale(saleId, e, fetchImpl, { productIds: allowedProductIds(rules, e), allowTest: testOk });
  if (v.ok && truthy(params.get('test')) && !e.gumroad.allowTestPurchases && !testOk) v = { ok: false, error: 'test_purchase_rejected' };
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
