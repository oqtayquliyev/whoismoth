// Read models and actions for the admin dashboard. Every caller must have
// passed the server-side admin gate (ADMIN_EMAILS) first.
import { getDb, nowIso } from './db.ts';
import { audit } from './audit.ts';
import { balances } from './takes.ts';
import { verifySale, fulfilOrder } from './payments.ts';
import type { AppEnv } from './env.ts';

export async function adminStats() {
  const db = await getDb();
  const one = async (sql: string, p: unknown[] = []) => Number((await db.get<{ n: number }>(sql, p))?.n ?? 0);
  return {
    users: await one('SELECT COUNT(*) AS n FROM users'),
    openTables: await one("SELECT COUNT(*) AS n FROM products WHERE status = 'open'"),
    awaitingFunding: await one("SELECT COUNT(*) AS n FROM products WHERE status = 'awaiting_funding'"),
    takesToDecide: await one("SELECT COUNT(*) AS n FROM seats WHERE status = 'submitted'"),
    openDisputes: await one("SELECT COUNT(*) AS n FROM disputes WHERE status = 'open'"),
    flagged: await one("SELECT COUNT(*) AS n FROM takes WHERE flags <> ''"),
    fundedCents: await one("SELECT COALESCE(SUM(amount_cents), 0) AS n FROM orders WHERE status = 'paid'"),
    owedCents: await one('SELECT COALESCE(SUM(amount_cents), 0) AS n FROM ledger_entries'),
  };
}

export async function adminUsers(q = '') {
  const db = await getDb();
  const like = `%${q.toLowerCase().replace(/[%_]/g, '')}%`;
  return db.all<{ id: string; email: string; name: string; handle: string; email_verified_at: string | null; banned_at: string | null; created_at: string; has_google: number; has_password: number }>(
    `SELECT u.id, u.email, u.name, u.handle, u.email_verified_at, u.banned_at, u.created_at,
       CASE WHEN EXISTS (SELECT 1 FROM auth_accounts a WHERE a.user_id = u.id AND a.provider = 'google') THEN 1 ELSE 0 END AS has_google,
       CASE WHEN u.password_hash IS NULL THEN 0 ELSE 1 END AS has_password
     FROM users u WHERE LOWER(u.email) LIKE ? OR LOWER(u.handle) LIKE ? ORDER BY u.created_at DESC LIMIT 200`,
    [like, like],
  );
}

export async function setBanned(adminId: string, userId: string, banned: boolean): Promise<void> {
  const db = await getDb();
  await db.run('UPDATE users SET banned_at = ? WHERE id = ?', [banned ? nowIso() : null, userId]);
  if (banned) await db.run('DELETE FROM sessions WHERE user_id = ?', [userId]);
  await audit(banned ? 'user.banned' : 'user.unbanned', adminId, { userId });
}

export async function adminTables() {
  const db = await getDb();
  return db.all<{ id: string; slug: string; name: string; status: string; reward_pool_cents: number; fee_cents: number; funded_at: string | null; created_at: string; owner_email: string; filled: number }>(
    `SELECT p.id, p.slug, p.name, p.status, p.reward_pool_cents, p.fee_cents, p.funded_at, p.created_at, u.email AS owner_email,
       (SELECT COUNT(*) FROM seats s WHERE s.product_id = p.id AND s.status IN ('submitted','approved','rejected','revision')) AS filled
     FROM products p JOIN users u ON u.id = p.owner_id ORDER BY p.created_at DESC LIMIT 200`,
  );
}

export async function adminDisputes() {
  const db = await getDb();
  return db.all<{ id: string; seat_id: string; reason: string; status: string; created_at: string; judge_handle: string; product_name: string; product_slug: string; decision_reason: string | null; resolution_note: string }>(
    `SELECT d.id, d.seat_id, d.reason, d.status, d.created_at, d.resolution_note, u.handle AS judge_handle, p.name AS product_name, p.slug AS product_slug, s.decision_reason
     FROM disputes d JOIN seats s ON s.id = d.seat_id JOIN products p ON p.id = s.product_id JOIN users u ON u.id = d.judge_id
     ORDER BY CASE WHEN d.status = 'open' THEN 0 ELSE 1 END, d.created_at DESC LIMIT 200`,
  );
}

export async function adminFlagged() {
  const db = await getDb();
  return db.all<{ seat_id: string; flags: string; headline: string; judge_handle: string; product_name: string; product_slug: string; status: string }>(
    `SELECT t.seat_id, t.flags, t.headline, u.handle AS judge_handle, p.name AS product_name, p.slug AS product_slug, s.status
     FROM takes t JOIN seats s ON s.id = t.seat_id JOIN products p ON p.id = s.product_id JOIN users u ON u.id = t.judge_id
     WHERE t.flags <> '' ORDER BY t.updated_at DESC LIMIT 100`,
  );
}

export async function payableJudges() {
  const db = await getDb();
  const rows = await db.all<{ id: string; name: string; handle: string; email: string; payout_method: string | null; payout_details: string | null }>(
    'SELECT DISTINCT u.id, u.name, u.handle, u.email, u.payout_method, u.payout_details FROM users u JOIN ledger_entries l ON l.user_id = u.id ORDER BY u.handle',
  );
  const out = [];
  for (const r of rows) out.push({ ...r, ...(await balances(r.id)) });
  return out;
}

export async function payoutHistory(userId?: string) {
  const db = await getDb();
  return db.all<{ id: string; user_id: string; handle: string; amount_cents: number; method: string; reference: string; status: string; note: string; created_at: string }>(
    `SELECT po.id, po.user_id, u.handle, po.amount_cents, po.method, po.reference, po.status, po.note, po.created_at
     FROM payouts po JOIN users u ON u.id = po.user_id ${userId ? 'WHERE po.user_id = ?' : ''} ORDER BY po.created_at DESC LIMIT 200`,
    userId ? [userId] : [],
  );
}

export async function paymentLog() {
  const db = await getDb();
  const orders = await db.all<{ id: string; ref: string; amount_cents: number; status: string; external_sale_id: string | null; is_test: number; created_at: string; paid_at: string | null; product_name: string; product_slug: string }>(
    `SELECT o.id, o.ref, o.amount_cents, o.status, o.external_sale_id, o.is_test, o.created_at, o.paid_at, p.name AS product_name, p.slug AS product_slug
     FROM orders o JOIN products p ON p.id = o.product_id ORDER BY o.created_at DESC LIMIT 100`,
  );
  const events = await db.all<{ id: string; external_sale_id: string | null; outcome: string; error_code: string | null; received_at: string }>(
    'SELECT id, external_sale_id, outcome, error_code, received_at FROM payment_events ORDER BY received_at DESC LIMIT 100',
  );
  return { orders, events };
}

export async function auditLog() {
  const db = await getDb();
  return db.all<{ id: string; actor_id: string | null; action: string; metadata_json: string; created_at: string }>('SELECT * FROM audit_events ORDER BY created_at DESC LIMIT 300');
}

/** For a ping that never arrived: confirm a sale id with Gumroad and attach it to an order ref. */
export async function confirmSaleManually(adminId: string, ref: string, saleId: string, e: AppEnv, fetchImpl: typeof fetch = fetch): Promise<{ ok: boolean; message: string }> {
  if (!/^[A-Za-z0-9_=-]{4,80}$/.test(saleId)) return { ok: false, message: 'That does not look like a Gumroad sale id.' };
  const v = await verifySale(saleId, e, fetchImpl);
  if (!v.ok) return { ok: false, message: `Gumroad did not confirm this sale (${v.error}).` };
  if (v.sale.refunded || v.sale.disputed) return { ok: false, message: 'That sale was refunded or disputed.' };
  const outcome = await fulfilOrder(ref, v.sale);
  await audit('payment.manual_confirm', adminId, { ref, outcome });
  return { ok: outcome === 'funded' || outcome === 'already_funded', message: outcome.replace(/_/g, ' ') };
}
