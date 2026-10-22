// Takes (structured reviews), the creator's decision on each, appeals, XP and
// the reward ledger. Seat lifecycle:
//   open → taken → submitted → approved | revision → submitted … | rejected → (appeal) → approved | rejected
// Money only moves on approval, and only for funded tables.
import { getDb, nowIso, type Db } from './db.ts';
import { randomId, sha256 } from './crypto.ts';
import { ROLES, XP, type RoleKey } from './roles.ts';
import { notify } from './notify.ts';
import { audit } from './audit.ts';
import { cleanUrl, getProduct, AUTO_APPROVE_MS, type SeatRow } from './tables.ts';
import { logEvent, protocolError, queueFollowup, runChecks, saveRatings, type Ratings } from './protocol.ts';

export const MAX_REVISIONS = 2;

export interface TakeRow {
  id: string;
  seat_id: string;
  judge_id: string;
  headline: string;
  works: string;
  fixes: string;
  suggestion: string;
  score: number | null;
  basis: 'tested' | 'opinion' | 'mixed';
  evidence_url: string;
  coi_declared: number;
  content_hash: string | null;
  flags: string;
  version: number;
  observations: string;
  ai_use: 'none' | 'editing' | 'collab';
  ai_note: string;
  q_relevance: number | null;
  q_specific: number | null;
  q_actionable: number | null;
  q_evidence: number | null;
  created_at: string;
  updated_at: string;
}

export interface TakeInput {
  headline: unknown;
  works: unknown;
  fixes: unknown;
  suggestion: unknown;
  score: unknown;
  basis: unknown;
  evidenceUrl: unknown;
  coi: unknown;
  observations?: unknown;
  aiUse?: unknown;
  aiNote?: unknown;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\r\n/g, '\n').trim().slice(0, max) : '');

/** Splits the fixes textarea into items: one per line, list markers removed. */
export function fixItems(fixes: string): string[] {
  return fixes
    .split('\n')
    .map((l) => l.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, '').trim())
    .filter(Boolean);
}

function normalizeForHash(t: { works: string; fixes: string; suggestion: string }): string {
  return `${t.works}\n${t.fixes}\n${t.suggestion}`.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

export function lowEffort(t: { works: string; fixes: string; suggestion: string }): boolean {
  const total = (t.works + t.fixes + t.suggestion).replace(/\s+/g, ' ').length;
  return total < 300 || fixItems(t.fixes).length < 2;
}

export type SaveResult = { ok: true; submitted: boolean; flags: string[] } | { ok: false; error: string };

export async function saveTake(userId: string, seatId: string, input: TakeInput, submit: boolean, now = new Date()): Promise<SaveResult> {
  const t = {
    headline: str(input.headline, 140),
    works: str(input.works, 2000),
    fixes: str(input.fixes, 4000),
    suggestion: str(input.suggestion, 2000),
  };
  const score = input.score === '' || input.score === undefined || input.score === null ? null : Number(input.score);
  if (score !== null && (!Number.isInteger(score) || score < 1 || score > 10)) return { ok: false, error: 'Score must be a whole number from 1 to 10.' };
  const basis = input.basis === 'tested' || input.basis === 'mixed' ? input.basis : 'opinion';
  const evidenceRaw = str(input.evidenceUrl, 300);
  const evidence = evidenceRaw ? cleanUrl(evidenceRaw) : '';
  if (evidence === null) return { ok: false, error: 'The evidence link is not a valid URL.' };
  const observations = str(input.observations, 3000);
  const aiUse = input.aiUse === 'editing' || input.aiUse === 'collab' ? input.aiUse : 'none';
  const aiNote = str(input.aiNote, 800);
  const coi = input.coi === true || input.coi === 'on' || input.coi === '1' || input.coi === 'true';

  if (submit) {
    if (t.headline.length < 5) return { ok: false, error: 'Add a one-line verdict (at least 5 characters).' };
    if (fixItems(t.fixes).length < 1 || t.fixes.length < 40) return { ok: false, error: 'List at least one specific thing to fix (40+ characters).' };
    if (score === null) return { ok: false, error: 'Give an overall score from 1 to 10.' };
    if (!coi) return { ok: false, error: 'Confirm the conflict-of-interest statement before submitting.' };
    if (basis !== 'opinion' && !evidence && t.fixes.length < 120) {
      return { ok: false, error: 'You marked this as tested. Add an evidence link or describe what you tested in more detail.' };
    }
  }

  return (await getDb()).tx(async (db) => {
    const seat = await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [seatId]);
    if (!seat || seat.judge_id !== userId) return { ok: false as const, error: 'This is not your seat.' };
    if (seat.status !== 'taken' && seat.status !== 'revision') return { ok: false as const, error: 'This take can no longer be edited.' };
    const p = await getProduct(seat.product_id, db);
    if (!p || (p.status !== 'open' && p.status !== 'closed')) return { ok: false as const, error: 'This table is not accepting takes.' };
    if (submit) {
      const rule = protocolError(seat, { observations, aiUse, aiNote, evidenceUrl: evidence ?? '' });
      if (rule) return { ok: false as const, error: rule };
    }

    const hash = sha256(normalizeForHash(t));
    const flags: string[] = [];
    const isLow = lowEffort(t);
    if (submit) {
      const dup = await db.get('SELECT 1 AS x FROM takes WHERE content_hash = ? AND seat_id <> ? AND LENGTH(fixes) > 0', [hash, seatId]);
      if (dup) flags.push('duplicate');
      if (isLow) flags.push('low_effort');
    }
    const existing = await db.get<{ id: string; version: number }>('SELECT id, version FROM takes WHERE seat_id = ?', [seatId]);
    const version = (existing?.version ?? 0) + (submit ? 1 : 0);
    if (existing) {
      await db.run(
        `UPDATE takes SET headline = ?, works = ?, fixes = ?, suggestion = ?, score = ?, basis = ?, evidence_url = ?, coi_declared = ?,
         content_hash = ?, flags = ?, version = ?, observations = ?, ai_use = ?, ai_note = ?, updated_at = ? WHERE id = ?`,
        [t.headline, t.works, t.fixes, t.suggestion, score, basis, evidence, coi ? 1 : 0, hash, flags.join(','), version, observations, aiUse, aiNote, nowIso(now), existing.id],
      );
    } else {
      await db.run(
        `INSERT INTO takes (id, seat_id, judge_id, headline, works, fixes, suggestion, score, basis, evidence_url, coi_declared, content_hash, flags, version, observations, ai_use, ai_note, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [randomId(), seatId, userId, t.headline, t.works, t.fixes, t.suggestion, score, basis, evidence, coi ? 1 : 0, hash, flags.join(','), version, observations, aiUse, aiNote, nowIso(now), nowIso(now)],
      );
    }
    if (!submit) {
      await logEvent(db, seatId, 'draft_saved', observations.length >= 40 ? (t.fixes ? 'Draft with observations and findings' : 'Draft with observations only') : 'Draft saved', userId, now);
    }
    if (submit) {
      const firstSubmission = !seat.submitted_at;
      const saved = await db.get<TakeRow>('SELECT * FROM takes WHERE seat_id = ?', [seatId]);
      await logEvent(db, seatId, 'submitted', `Version ${version}; AI use declared: ${aiUse}`, userId, now);
      if (saved) {
        await runChecks(db, seat, saved, p, firstSubmission, isLow, now);
        await queueFollowup(db, seat, t.fixes, now);
      }
      await db.run("UPDATE seats SET status = 'submitted', submitted_at = ?, hold_expires_at = NULL WHERE id = ?", [nowIso(now), seatId]);
      await notify(p.owner_id, `A ${ROLES[seat.role].name.toLowerCase()} take on ${p.name} is ready for you.`, `/p/${p.slug}#seat-${seat.position}`, db);
    }
    return { ok: true as const, submitted: submit, flags };
  });
}

export async function getTake(seatId: string): Promise<TakeRow | null> {
  const db = await getDb();
  return (await db.get<TakeRow>('SELECT * FROM takes WHERE seat_id = ?', [seatId])) ?? null;
}

export async function takesForProduct(productId: string): Promise<Map<string, TakeRow>> {
  const db = await getDb();
  const rows = await db.all<TakeRow>('SELECT t.* FROM takes t JOIN seats s ON s.id = t.seat_id WHERE s.product_id = ?', [productId]);
  return new Map(rows.map((r) => [r.seat_id, r]));
}

// ---------- XP + ledger ----------

async function awardXp(db: Db, userId: string, role: RoleKey, kind: string, points: number, refId: string, now: Date): Promise<void> {
  await db.run(
    `INSERT INTO xp_events (id, user_id, role, kind, points, ref_id, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id, kind, ref_id) DO NOTHING`,
    [randomId(), userId, role, kind, points, refId, nowIso(now)],
  );
}

/** Approves a seat: XP for the judge and, on funded tables, a reward credit. Idempotent via unique keys. */
async function approveSeat(db: Db, seat: SeatRow, actorId: string | null, now: Date, reason: string | null = null): Promise<void> {
  const p = await getProduct(seat.product_id, db);
  await db.run("UPDATE seats SET status = 'approved', decided_at = ?, decision_reason = ? WHERE id = ?", [nowIso(now), reason, seat.id]);
  if (!seat.judge_id || !p) return;
  await logEvent(db, seat.id, 'approved', reason ?? 'Approved by the creator', actorId, now);
  await awardXp(db, seat.judge_id, seat.role, 'approved', XP.approvedTake, seat.id, now);
  if (seat.via_spin) await awardXp(db, seat.judge_id, seat.role, 'spin', XP.spinBonus, seat.id, now);
  if (seat.reward_cents > 0 && p.funded_at) {
    await db.run(
      `INSERT INTO ledger_entries (id, user_id, kind, amount_cents, seat_id, memo, created_at) VALUES (?, ?, 'reward', ?, ?, ?, ?)
       ON CONFLICT (seat_id, kind) DO NOTHING`,
      [randomId(), seat.judge_id, seat.reward_cents, seat.id, `${ROLES[seat.role].name} seat · ${p.name}`, nowIso(now)],
    );
  }
  const paid = seat.reward_cents > 0 && p.funded_at ? ` ${(seat.reward_cents / 100).toFixed(2)} USD was added to your balance.` : '';
  await notify(seat.judge_id, `Your take on ${p.name} was approved.${paid}`, `/seat/${seat.id}`, db);
  await audit('take.approved', actorId, { seatId: seat.id, productId: p.id, rewardCents: seat.reward_cents }, db);
}

export const REJECT_REASONS = {
  off_topic: 'Does not review this product or answer the seat’s question',
  no_specifics: 'No specific, actionable findings',
  copied: 'Copied or duplicated content',
  not_tested: 'Claims testing that was not done',
  abusive: 'Abusive or hateful content',
} as const;
export type RejectReason = keyof typeof REJECT_REASONS;

export type Decision = { kind: 'approve'; ratings?: Ratings } | { kind: 'revision'; note: string } | { kind: 'reject'; reason: RejectReason; note: string };

export async function decideTake(ownerId: string, seatId: string, d: Decision, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  if (d.kind === 'revision' && d.note.trim().length < 15) return { ok: false, error: 'Tell the reviewer what is missing (at least 15 characters).' };
  if (d.kind === 'reject' && !(d.reason in REJECT_REASONS)) return { ok: false, error: 'Pick one of the published rejection reasons.' };
  if (d.kind === 'reject' && d.note.trim().length < 15) return { ok: false, error: 'Explain the rejection (at least 15 characters). The reviewer can appeal.' };
  return (await getDb()).tx(async (db) => {
    const seat = await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [seatId]);
    const p = seat ? await getProduct(seat.product_id, db) : null;
    if (!seat || !p || p.owner_id !== ownerId) return { ok: false as const, error: 'Not found.' };
    if (seat.status !== 'submitted') return { ok: false as const, error: 'This take is not waiting for a decision.' };
    const take = await db.get<{ version: number }>('SELECT version FROM takes WHERE seat_id = ?', [seatId]);
    if (d.kind === 'approve') {
      if (d.ratings) await saveRatings(db, seatId, d.ratings);
      await approveSeat(db, seat, ownerId, now);
    } else if (d.kind === 'revision') {
      if ((take?.version ?? 1) > MAX_REVISIONS) return { ok: false as const, error: `This take has already been revised ${MAX_REVISIONS} times. Approve or reject it.` };
      await db.run("UPDATE seats SET status = 'revision', decided_at = ?, decision_reason = ? WHERE id = ?", [nowIso(now), d.note.trim().slice(0, 600), seatId]);
      await logEvent(db, seatId, 'revision_requested', d.note.trim().slice(0, 300), ownerId, now);
      if (seat.judge_id) await notify(seat.judge_id, `${p.name} asked for a revision of your take.`, `/seat/${seatId}`, db);
    } else {
      const text = `${REJECT_REASONS[d.reason]}: ${d.note.trim().slice(0, 600)}`;
      await db.run("UPDATE seats SET status = 'rejected', decided_at = ?, decision_reason = ? WHERE id = ?", [nowIso(now), text, seatId]);
      await logEvent(db, seatId, 'rejected', text.slice(0, 300), ownerId, now);
      if (seat.judge_id) await notify(seat.judge_id, `Your take on ${p.name} was rejected. You can appeal.`, `/seat/${seatId}`, db);
      await audit('take.rejected', ownerId, { seatId, reason: d.reason }, db);
    }
    return { ok: true as const };
  });
}

/** Creators who never decide do not block reviewers: submissions older than 7 days approve themselves. */
export async function autoApproveStale(now = new Date()): Promise<number> {
  const db = await getDb();
  const stale = await db.all<SeatRow>("SELECT * FROM seats WHERE status = 'submitted' AND submitted_at <= ?", [nowIso(new Date(now.getTime() - AUTO_APPROVE_MS))]);
  for (const s of stale) {
    await db.tx(async (t) => {
      const fresh = await t.get<SeatRow>("SELECT * FROM seats WHERE id = ? AND status = 'submitted'", [s.id]);
      if (fresh) await approveSeat(t, fresh, null, now, 'Approved automatically after 7 days without a decision.');
    });
  }
  return stale.length;
}

/** "Pass the bottle": the creator names one approved take the best at the table. Once per table. */
export async function passBottle(ownerId: string, seatId: string, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  return (await getDb()).tx(async (db) => {
    const seat = await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [seatId]);
    const p = seat ? await getProduct(seat.product_id, db) : null;
    if (!seat || !p || p.owner_id !== ownerId) return { ok: false as const, error: 'Not found.' };
    if (seat.status !== 'approved' || !seat.judge_id) return { ok: false as const, error: 'Approve this take first.' };
    const already = await db.get('SELECT 1 AS x FROM seats WHERE product_id = ? AND is_top = 1', [p.id]);
    if (already) return { ok: false as const, error: 'You already passed the bottle at this table.' };
    await db.run('UPDATE seats SET is_top = 1 WHERE id = ?', [seatId]);
    await awardXp(db, seat.judge_id, seat.role, 'top', XP.topTake, seat.id, now);
    await notify(seat.judge_id, `${p.name} passed you the bottle: your take was the best at the table. +${XP.topTake} XP`, `/p/${p.slug}`, db);
    return { ok: true as const };
  });
}

// ---------- appeals ----------

export async function appeal(judgeId: string, seatId: string, reason: string, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  const r = reason.trim();
  if (r.length < 20) return { ok: false, error: 'Explain why the rejection does not match the published requirements (20+ characters).' };
  return (await getDb()).tx(async (db) => {
    const seat = await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [seatId]);
    if (!seat || seat.judge_id !== judgeId) return { ok: false as const, error: 'Not found.' };
    if (seat.status !== 'rejected') return { ok: false as const, error: 'Only rejected takes can be appealed.' };
    const n = await db.run(
      "INSERT INTO disputes (id, seat_id, judge_id, reason, status, created_at) VALUES (?, ?, ?, ?, 'open', ?) ON CONFLICT (seat_id) DO NOTHING",
      [randomId(), seatId, judgeId, r.slice(0, 1500), nowIso(now)],
    );
    if (!n) return { ok: false as const, error: 'You already appealed this decision.' };
    await logEvent(db, seatId, 'appealed', r.slice(0, 300), judgeId, now);
    await audit('dispute.opened', judgeId, { seatId }, db);
    return { ok: true as const };
  });
}

export async function resolveDispute(adminId: string, disputeId: string, outcome: 'overturn' | 'uphold', note: string, now = new Date()): Promise<{ ok: true } | { ok: false; error: string }> {
  return (await getDb()).tx(async (db) => {
    const d = await db.get<{ id: string; seat_id: string; status: string; judge_id: string }>('SELECT id, seat_id, status, judge_id FROM disputes WHERE id = ?', [disputeId]);
    if (!d || d.status !== 'open') return { ok: false as const, error: 'This dispute is not open.' };
    await db.run('UPDATE disputes SET status = ?, resolution_note = ?, resolved_by = ?, resolved_at = ? WHERE id = ?', [
      outcome === 'overturn' ? 'overturned' : 'upheld',
      note.trim().slice(0, 1000),
      adminId,
      nowIso(now),
      disputeId,
    ]);
    const seat = await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [d.seat_id]);
    if (outcome === 'overturn' && seat && seat.status === 'rejected') {
      await approveSeat(db, seat, adminId, now, 'Approved on appeal.');
    } else {
      await notify(d.judge_id, 'Your appeal was reviewed and the rejection stands.', `/seat/${d.seat_id}`, db);
    }
    await logEvent(db, d.seat_id, 'dispute_resolved', `${outcome === 'overturn' ? 'Rejection overturned' : 'Rejection upheld'}: ${note.trim()}`.slice(0, 300), adminId, now);
    await audit('dispute.resolved', adminId, { disputeId, outcome }, db);
    return { ok: true as const };
  });
}

// ---------- earnings ----------

export interface Balances {
  pendingCents: number;
  availableCents: number;
  earnedCents: number;
  paidCents: number;
}

export async function balances(userId: string): Promise<Balances> {
  const db = await getDb();
  const sums = await db.all<{ kind: string; total: number }>('SELECT kind, SUM(amount_cents) AS total FROM ledger_entries WHERE user_id = ? GROUP BY kind', [userId]);
  const by = (k: string) => Number(sums.find((s) => s.kind === k)?.total ?? 0);
  const pending = await db.get<{ total: number }>(
    `SELECT SUM(s.reward_cents) AS total FROM seats s JOIN products p ON p.id = s.product_id
     WHERE s.judge_id = ? AND s.status IN ('submitted', 'revision') AND p.funded_at IS NOT NULL`,
    [userId],
  );
  return {
    pendingCents: Number(pending?.total ?? 0),
    availableCents: by('reward') + by('reversal') + by('payout') + by('payout_return'),
    earnedCents: by('reward') + by('reversal'),
    paidCents: 0 - (by('payout') + by('payout_return')) || 0,
  };
}

export interface LedgerRow {
  id: string;
  kind: string;
  amount_cents: number;
  memo: string;
  seat_id: string | null;
  payout_id: string | null;
  created_at: string;
}

export async function ledgerFor(userId: string, limit = 100): Promise<LedgerRow[]> {
  const db = await getDb();
  return db.all<LedgerRow>('SELECT id, kind, amount_cents, memo, seat_id, payout_id, created_at FROM ledger_entries WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId, limit]);
}

export async function recordPayout(adminId: string, userId: string, amountCents: number, method: string, reference: string, note: string, now = new Date()): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
  if (!Number.isInteger(amountCents) || amountCents <= 0) return { ok: false, error: 'Enter an amount greater than zero.' };
  const m = method.trim().slice(0, 40);
  if (!m) return { ok: false, error: 'Enter the payout method.' };
  const b = await balances(userId);
  if (amountCents > b.availableCents) return { ok: false, error: `The payable balance is only ${(b.availableCents / 100).toFixed(2)} USD.` };
  return (await getDb()).tx(async (db) => {
    const id = randomId();
    await db.run("INSERT INTO payouts (id, user_id, amount_cents, method, reference, status, note, created_by, created_at) VALUES (?, ?, ?, ?, ?, 'sent', ?, ?, ?)", [
      id,
      userId,
      amountCents,
      m,
      reference.trim().slice(0, 120),
      note.trim().slice(0, 500),
      adminId,
      nowIso(now),
    ]);
    await db.run("INSERT INTO ledger_entries (id, user_id, kind, amount_cents, payout_id, memo, created_at) VALUES (?, ?, 'payout', ?, ?, ?, ?)", [
      randomId(),
      userId,
      -amountCents,
      id,
      `Payout via ${m}`,
      nowIso(now),
    ]);
    await notify(userId, `A payout of ${(amountCents / 100).toFixed(2)} USD was sent via ${m}.`, '/earnings', db);
    await audit('payout.recorded', adminId, { payoutId: id, userId, amountCents }, db);
    return { ok: true as const, id };
  });
}

/** A payout that bounced: the money returns to the payable balance. */
export async function markPayoutFailed(adminId: string, payoutId: string, now = new Date()): Promise<boolean> {
  return (await getDb()).tx(async (db) => {
    const p = await db.get<{ user_id: string; amount_cents: number }>("SELECT user_id, amount_cents FROM payouts WHERE id = ? AND status = 'sent'", [payoutId]);
    if (!p) return false;
    await db.run("UPDATE payouts SET status = 'failed' WHERE id = ?", [payoutId]);
    await db.run(
      "INSERT INTO ledger_entries (id, user_id, kind, amount_cents, payout_id, memo, created_at) VALUES (?, ?, 'payout_return', ?, ?, 'Payout failed, returned to balance', ?) ON CONFLICT (payout_id, kind) DO NOTHING",
      [randomId(), p.user_id, Number(p.amount_cents), payoutId, nowIso(now)],
    );
    await audit('payout.failed', adminId, { payoutId }, db);
    return true;
  });
}

// ---------- reputation ----------

export interface RoleRep {
  role: RoleKey;
  xp: number;
  approved: number;
  rejected: number;
  submitted: number;
  top: number;
}

export async function reputation(userId: string): Promise<{ xp: number; byRole: RoleRep[]; approvalRate: number | null; completed: number; tops: number }> {
  const db = await getDb();
  const xpRows = await db.all<{ role: RoleKey; xp: number }>('SELECT role, SUM(points) AS xp FROM xp_events WHERE user_id = ? GROUP BY role', [userId]);
  const seatRows = await db.all<{ role: RoleKey; status: string; is_top: number; n: number }>(
    "SELECT role, status, is_top, COUNT(*) AS n FROM seats WHERE judge_id = ? AND status IN ('submitted','revision','approved','rejected') GROUP BY role, status, is_top",
    [userId],
  );
  const roles = new Map<RoleKey, RoleRep>();
  const get = (r: RoleKey) => roles.get(r) ?? (roles.set(r, { role: r, xp: 0, approved: 0, rejected: 0, submitted: 0, top: 0 }), roles.get(r)!);
  for (const x of xpRows) get(x.role).xp += Number(x.xp);
  for (const s of seatRows) {
    const rep = get(s.role);
    const n = Number(s.n);
    rep.submitted += n;
    if (s.status === 'approved') rep.approved += n;
    if (s.status === 'rejected') rep.rejected += n;
    if (Number(s.is_top)) rep.top += n;
  }
  const byRole = [...roles.values()].sort((a, b) => b.xp - a.xp);
  const approved = byRole.reduce((a, r) => a + r.approved, 0);
  const rejected = byRole.reduce((a, r) => a + r.rejected, 0);
  return {
    xp: byRole.reduce((a, r) => a + r.xp, 0),
    byRole,
    approvalRate: approved + rejected ? approved / (approved + rejected) : null,
    completed: approved,
    tops: byRole.reduce((a, r) => a + r.top, 0),
  };
}

export async function leaderboard(sinceIso: string | null, limit = 10): Promise<{ id: string; name: string; handle: string; xp: number; topRole: RoleKey | null }[]> {
  const db = await getDb();
  const rows = await db.all<{ id: string; name: string; handle: string; xp: number }>(
    `SELECT u.id, u.name, u.handle, SUM(x.points) AS xp FROM xp_events x JOIN users u ON u.id = x.user_id
     WHERE u.banned_at IS NULL${sinceIso ? ' AND x.created_at >= ?' : ''} GROUP BY u.id, u.name, u.handle ORDER BY xp DESC LIMIT ?`,
    sinceIso ? [sinceIso, limit] : [limit],
  );
  const out = [];
  for (const r of rows) {
    const top = await db.get<{ role: RoleKey }>('SELECT role FROM xp_events WHERE user_id = ? GROUP BY role ORDER BY SUM(points) DESC LIMIT 1', [r.id]);
    out.push({ ...r, xp: Number(r.xp), topRole: top?.role ?? null });
  }
  return out;
}
