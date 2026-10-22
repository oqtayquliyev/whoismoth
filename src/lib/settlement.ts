// Closing out a table's money: unfilled seats become platform credit, an empty table gets one
// automatic extension, refunds void anything still in clearing, and credit can fund the next table.
import { getDb, nowIso, type Db } from './db.ts';
import { randomId } from './crypto.ts';
import { notify } from './notify.ts';
import { audit } from './audit.ts';
import { ROLES } from './roles.ts';
import { APPEAL_WINDOW_MS, creditRejected, reverseReward } from './takes.ts';
import type { ProductRow, SeatRow } from './tables.ts';

export const EXTENSION_MS = 3 * 86_400_000;

export async function creditBalance(userId: string, tx?: Db): Promise<number> {
  const db = tx ?? (await getDb());
  const r = await db.get<{ total: number }>('SELECT SUM(amount_cents) AS total FROM credit_entries WHERE user_id = ?', [userId]);
  return Number(r?.total ?? 0);
}

export interface CreditRow {
  id: string;
  amount_cents: number;
  kind: string;
  memo: string;
  created_at: string;
}

export async function creditHistory(userId: string, limit = 50): Promise<CreditRow[]> {
  const db = await getDb();
  return db.all<CreditRow>('SELECT id, amount_cents, kind, memo, created_at FROM credit_entries WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId, limit]);
}

/**
 * One automatic extension: a table that reaches its deadline with open seats and no one holding them
 * gets three more days, once. Runs before settlement so the creator's money is not released early.
 */
export async function extendEmptyTables(now = new Date()): Promise<number> {
  const db = await getDb();
  const rows = await db.all<ProductRow>("SELECT * FROM products WHERE status = 'open' AND extended_at IS NULL AND deadline_at <= ?", [nowIso(now)]);
  let n = 0;
  for (const p of rows) {
    const seats = await db.all<SeatRow>('SELECT * FROM seats WHERE product_id = ?', [p.id]);
    const open = seats.filter((s) => s.status === 'open' || (s.status === 'taken' && s.hold_expires_at && s.hold_expires_at <= nowIso(now)));
    const taken = seats.filter((s) => s.status !== 'open' && !open.includes(s));
    if (!open.length || taken.length > 0) continue;
    const until = nowIso(new Date(now.getTime() + EXTENSION_MS));
    const changed = await db.run("UPDATE products SET deadline_at = ?, extended_at = ?, updated_at = ? WHERE id = ? AND extended_at IS NULL", [until, nowIso(now), nowIso(now), p.id]);
    if (changed) {
      n++;
      await notify(p.owner_id, `${p.name} had no reviewers by its deadline, so we extended it by 3 days. This happens once.`, `/p/${p.slug}`, db);
    }
  }
  return n;
}

/**
 * Closes tables past their deadline and returns the money for seats nobody filled as platform credit.
 * A seat counts as filled when a reviewer submitted work for it. Seats rejected for good (appeal window gone,
 * or the rejection upheld) also return to the creator. Safe to run repeatedly.
 */
export async function settleExpiredTables(now = new Date()): Promise<{ closed: number; creditedCents: number }> {
  const db = await getDb();
  const iso = nowIso(now);
  const closed = await db.run("UPDATE products SET status = 'closed', updated_at = ? WHERE status = 'open' AND deadline_at <= ?", [iso, iso]);
  const tables = await db.all<ProductRow>("SELECT * FROM products WHERE funded_at IS NOT NULL AND settled_at IS NULL AND status = 'closed' AND deadline_at <= ?", [iso]);
  let credited = 0;
  for (const p of tables) {
    credited += await db.tx(async (t) => {
      const seats = await t.all<SeatRow>('SELECT * FROM seats WHERE product_id = ?', [p.id]);
      let sum = 0;
      let unresolved = 0;
      for (const s of seats) {
        const lapsed = s.status === 'open' || (s.status === 'taken' && (!s.hold_expires_at || s.hold_expires_at <= iso));
        if (lapsed) {
          if (s.reward_cents > 0) {
            const n = await t.run(
              `INSERT INTO credit_entries (id, user_id, amount_cents, kind, product_id, seat_id, memo, created_at) VALUES (?, ?, ?, 'unfilled', ?, ?, ?, ?)
               ON CONFLICT (kind, seat_id) DO NOTHING`,
              [randomId(), p.owner_id, s.reward_cents, p.id, s.id, `Unfilled ${ROLES[s.role].name} seat · ${p.name}`, iso],
            );
            if (n) sum += s.reward_cents;
          }
        } else if (s.status === 'rejected') {
          const d = await t.get<{ status: string }>('SELECT status FROM disputes WHERE seat_id = ?', [s.id]);
          const windowOver = s.decided_at ? new Date(s.decided_at).getTime() + APPEAL_WINDOW_MS <= now.getTime() : true;
          if (d ? d.status === 'upheld' : windowOver) {
            if (s.reward_cents > 0) {
              const before = await creditBalance(p.owner_id, t);
              await creditRejected(t, s, now);
              sum += (await creditBalance(p.owner_id, t)) - before;
            }
          } else unresolved++;
        } else if (['taken', 'submitted', 'revision'].includes(s.status)) unresolved++;
      }
      if (!unresolved) await t.run('UPDATE products SET settled_at = ? WHERE id = ?', [iso, p.id]);
      if (sum > 0) await notify(p.owner_id, `${(sum / 100).toFixed(2)} USD from unfilled or rejected seats at ${p.name} was added to your platform credit.`, '/earnings', t);
      return sum;
    });
  }
  return { closed, creditedCents: credited };
}

/** A refunded order: everything still in clearing is voided. Cleared rewards stay with reviewers and are flagged for an admin. */
export async function voidTableRewards(productId: string, memo: string, now = new Date(), tx?: Db): Promise<{ voidedCents: number; clearedSeats: number }> {
  const run = async (db: Db) => {
    const seats = await db.all<{ id: string }>("SELECT id FROM seats WHERE product_id = ? AND status = 'approved'", [productId]);
    let voided = 0;
    let cleared = 0;
    for (const s of seats) {
      const v = await reverseReward(db, s.id, memo, now, { onlyUncleared: true });
      if (v) voided += v;
      else {
        const r = await db.get('SELECT 1 AS x FROM ledger_entries WHERE seat_id = ? AND kind = ?', [s.id, 'reward']);
        const rev = await db.get('SELECT 1 AS x FROM ledger_entries WHERE seat_id = ? AND kind = ?', [s.id, 'reversal']);
        if (r && !rev) cleared++;
      }
    }
    if (voided || cleared) await audit('table.rewards_voided', null, { productId, voided, cleared }, db);
    return { voidedCents: voided, clearedSeats: cleared };
  };
  return tx ? run(tx) : (await getDb()).tx(run);
}

// ---------- using credit ----------

/** Funds a free-of-charge table entirely from credit when the credit covers pool + fee. */
export async function fundWithCredit(userId: string, productId: string, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  return (await getDb()).tx(async (db) => {
    const p = await db.get<ProductRow>('SELECT * FROM products WHERE id = ?', [productId]);
    if (!p || p.owner_id !== userId) return { ok: false as const, error: 'Not found.' };
    if (p.status !== 'awaiting_funding') return { ok: false as const, error: 'This table does not need funding.' };
    const cost = p.reward_pool_cents + p.fee_cents;
    const bal = await creditBalance(userId, db);
    if (bal < cost) return { ok: false as const, error: `Your credit is ${(bal / 100).toFixed(2)} USD; this table needs ${(cost / 100).toFixed(2)} USD.` };
    const n = await db.run(
      `INSERT INTO credit_entries (id, user_id, amount_cents, kind, product_id, seat_id, memo, created_at) VALUES (?, ?, ?, 'spent', ?, NULL, ?, ?)`,
      [randomId(), userId, -cost, p.id, `Funded ${p.name} from credit`, nowIso(now)],
    );
    if (!n) return { ok: false as const, error: 'Could not use your credit.' };
    await db.run("UPDATE products SET status = 'open', funded_at = ?, updated_at = ? WHERE id = ? AND status = 'awaiting_funding'", [nowIso(now), nowIso(now), p.id]);
    await audit('table.funded_by_credit', userId, { productId: p.id, cost }, db);
    return { ok: true as const };
  });
}

// ---------- cash refund of credit ----------

export async function requestCashRefund(userId: string, amountCents: number, note: string, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!Number.isInteger(amountCents) || amountCents <= 0) return { ok: false, error: 'Enter an amount greater than zero.' };
  return (await getDb()).tx(async (db) => {
    const bal = await creditBalance(userId, db);
    const open = await db.get<{ total: number }>("SELECT SUM(amount_cents) AS total FROM refund_requests WHERE user_id = ? AND status = 'open'", [userId]);
    if (amountCents > bal - Number(open?.total ?? 0)) return { ok: false as const, error: `You have ${((bal - Number(open?.total ?? 0)) / 100).toFixed(2)} USD of credit available to refund.` };
    await db.run('INSERT INTO refund_requests (id, user_id, amount_cents, status, note, created_at) VALUES (?, ?, ?, ?, ?, ?)', [randomId(), userId, amountCents, 'open', note.trim().slice(0, 500), nowIso(now)]);
    return { ok: true as const };
  });
}

/** An admin sent the cash back through the payment provider and records it here. */
export async function resolveRefund(adminId: string, id: string, approve: boolean, resolution: string, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  return (await getDb()).tx(async (db) => {
    const r = await db.get<{ id: string; user_id: string; amount_cents: number; status: string }>('SELECT id, user_id, amount_cents, status FROM refund_requests WHERE id = ?', [id]);
    if (!r || r.status !== 'open') return { ok: false as const, error: 'This request is not open.' };
    await db.run('UPDATE refund_requests SET status = ?, resolution = ?, resolved_by = ?, resolved_at = ? WHERE id = ?', [approve ? 'refunded' : 'declined', resolution.trim().slice(0, 500), adminId, nowIso(now), id]);
    if (approve) {
      await db.run(`INSERT INTO credit_entries (id, user_id, amount_cents, kind, memo, created_at) VALUES (?, ?, ?, 'cash_refund', ?, ?)`, [randomId(), r.user_id, -Number(r.amount_cents), 'Refunded to your original payment method', nowIso(now)]);
    }
    await notify(r.user_id, approve ? `Your refund of ${(Number(r.amount_cents) / 100).toFixed(2)} USD was sent.` : 'Your refund request was declined. See the note on your earnings page.', '/earnings', db);
    await audit('refund.resolved', adminId, { id, approve }, db);
    return { ok: true as const };
  });
}

export async function openRefundRequests(): Promise<{ id: string; user_id: string; name: string; email: string; amount_cents: number; note: string; created_at: string }[]> {
  const db = await getDb();
  return db.all("SELECT r.id, r.user_id, u.name, u.email, r.amount_cents, r.note, r.created_at FROM refund_requests r JOIN users u ON u.id = r.user_id WHERE r.status = 'open' ORDER BY r.created_at");
}
