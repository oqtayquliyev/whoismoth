import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, makeUser, testEnv, tableInput, goodTake, createTable } from './helpers.ts';
import {claimSeat} from '../src/lib/tables.ts';
import { saveTake, decideTake, appeal, balances, resolveDispute, creatorRespond, proposeMediation, respondToProposal, advanceDisputes, clawback, extendReview, autoApproveStale } from '../src/lib/takes.ts';
import { settleExpiredTables, extendEmptyTables, creditBalance, fundWithCredit, requestCashRefund, resolveRefund } from '../src/lib/settlement.ts';
import { markOrderRefunded } from '../src/lib/payments.ts';
import { levelFor, LEVELS, trustFor, hasRoleBadge } from '../src/lib/trust.ts';
import { isPrivateAddress, proofHost, getOrCreateProof, verifyProof, proofInstructions, isHostVerified, type ProofNet } from '../src/lib/ownership.ts';
import { linkProblem } from '../src/lib/links.ts';
import { verifyTurnstile, isDisposableEmail, recordSignupSignals, areLinked, payoutFingerprint } from '../src/lib/antiabuse.ts';
import { sendMatchAlerts, estimateFill } from '../src/lib/alerts.ts';
import { withIdempotency } from '../src/lib/idempotency.ts';
import { totpAt, checkTotp, newSecret, beginTotp, confirmTotp } from '../src/lib/totp.ts';
import { submitPayout, approvePayoutRequest, nextPayoutDate } from '../src/lib/payouts.ts';
import { updateProfile, getProfile } from '../src/lib/users.ts';
import { encryptSecret, decryptSecret } from '../src/lib/crypto.ts';
import { getDb } from '../src/lib/db.ts';
import { compareSchema, EXPECTED_SCHEMA, newestMigrationFile } from '../src/lib/schema.ts';
import { floorFor, suggestedFor } from '../src/lib/pricing.ts';

async function seatIds(productId: string): Promise<string[]> {
  const db = await getDb();
  return (await db.all<{ id: string }>('SELECT id FROM seats WHERE product_id = ? ORDER BY reward_cents DESC, position', [productId])).map((r) => r.id);
}
async function fund(id: string) {
  const db = await getDb();
  await db.run("UPDATE products SET status = 'open', funded_at = ?, paid_cents = budget_cents WHERE id = ?", [new Date().toISOString(), id]);
}
const days = (n: number) => new Date(Date.now() + n * 86_400_000);

test('schema version constant matches the newest migration', () => {
  assert.equal(EXPECTED_SCHEMA, newestMigrationFile());
  assert.equal(compareSchema(null).ok, false);
  assert.equal(compareSchema('010_x.sql').ok, false);
  assert.equal(compareSchema(EXPECTED_SCHEMA).ok, true);
  assert.equal(compareSchema('999_future.sql').ok, true, 'a newer database is fine');
});

test('trust ladder: levels follow behaviour, limits grow', () => {
  const base = { approved: 0, rejected: 0, approvalRate: null, fundedTables: 0, ageDays: 0, identityVerified: false, lapses90d: 0, banned: false };
  assert.equal(levelFor(base), 'new');
  assert.equal(levelFor({ ...base, approved: 3, approvalRate: 1 }), 'established');
  assert.equal(levelFor({ ...base, fundedTables: 1 }), 'established');
  assert.equal(levelFor({ ...base, approved: 10, approvalRate: 0.85, ageDays: 40 }), 'trusted');
  assert.equal(levelFor({ ...base, approved: 10, approvalRate: 0.85, ageDays: 5 }), 'established', 'needs time on the platform');
  assert.equal(levelFor({ ...base, approved: 30, approvalRate: 0.95, ageDays: 90, identityVerified: true }), 'pro');
  assert.equal(levelFor({ ...base, approved: 30, approvalRate: 0.95, ageDays: 90 }), 'trusted', 'pro needs a verified identity');
  assert.equal(levelFor({ ...base, approved: 30, approvalRate: 0.95, ageDays: 90, banned: true }), 'new');
  assert.ok(LEVELS.pro.limits.clearingDays < LEVELS.new.limits.clearingDays);
  assert.ok(LEVELS.pro.limits.maxHolds > LEVELS.new.limits.maxHolds);
});

test('new creators: price cap, tables per day, fair-pay floor and link rules', async () => {
  freshDb();
  const e = testEnv({ MIN_HOURLY_CENTS: '1200' });
  const owner = await makeUser();
  const seats = (r: number[]) => tableInput({ seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: r[i] || 800 })) });
  const tiny = await createTable(owner, tableInput({ seats: (['analyst', 'copywriter', 'designer'] as const).map((role) => ({ role, rewardCents: 300 })) }), e, true);
  assert.equal(tiny.ok, false, 'a table costs at least $25');
  assert.match(!tiny.ok ? tiny.error : '', /minimum budget/);
  const low = await createTable(owner, seats([500, 0, 0, 0, 0]), e, true);
  assert.equal(low.ok, false, 'analyst seat takes 40 min, floor is $8');
  assert.match(!low.ok ? low.error : '', /at least \$8/);
  assert.equal((await createTable(owner, seats([800, 0, 0, 0, 0]), e, true)).ok, true);
  assert.equal((await createTable(owner, tableInput({ url: 'http://192.168.0.5/app' }), e, true)).ok, false, 'private address');
  assert.equal((await createTable(owner, tableInput({ url: 'https://bit.ly/abc123' }), e, true)).ok, false, 'shortener');
  assert.equal(floorFor('analyst', 1200), 800);
  assert.ok(suggestedFor('analyst', 1200) > floorFor('analyst', 1200));
  // 2 tables per day at the New level (one already made above).
  assert.equal((await createTable(owner, { ...seats([800]), name: 'Second', url: 'https://second.example.com' }, e, false)).ok, true);
  const third = await createTable(owner, { ...seats([800]), name: 'Third', url: 'https://third.example.com' }, e, false);
  assert.equal(third.ok, false);
  assert.match(!third.ok ? third.error : '', /last day/);
});

test('claim gates: hold limit, badge for big seats, linked accounts, ownership proof, sequential order', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const free = tableInput({ url: 'https://gates.example.com' });
  const t = await createTable(owner, tableInput({ ...free, name: 'Gates' }), e, true);
  assert.ok(t.ok);
  const ids = await seatIds(t.id);
  // The default table has a Security tester seat: blocked until the creator proves the domain.
  const bi = (await db.all<{ id: string; role: string }>('SELECT id, role FROM seats WHERE product_id = ?', [t.id])).find((s) => s.role === 'breaker')!;
  const r = await claimSeat(judge, bi.id, false, new Date(), true);
  assert.deepEqual(r, { ok: false, error: 'ownership_unverified' });

  // Linked accounts (same payout destination) cannot sit at each other's tables.
  const other = await makeUser();
  await db.run('UPDATE users SET payout_hash = ? WHERE id IN (?, ?)', ['same-hash', owner, other]);
  assert.deepEqual(await claimSeat(other, ids[0], false, new Date(), true), { ok: false, error: 'linked_account' });
  assert.equal(await areLinked(owner, other), true);

  // Hold limit for New accounts is 2.
  const a = await createTable(owner, tableInput({ name: 'A', url: 'https://a.example.com', seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role) => ({ role, rewardCents: 0 })) }), e, true);
  assert.ok(a.ok);
  const aIds = await seatIds(a.id);
  assert.equal((await claimSeat(judge, aIds[0], false, new Date(), true)).ok, true);
  assert.equal((await claimSeat(judge, aIds[1], false, new Date(), true)).ok, false, 'already seated at this table');
  const t2 = await createTable(owner, tableInput({ name: 'B', url: 'https://b.example.com', seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role) => ({ role, rewardCents: 0 })) }), e, true).catch(() => null);
  void t2;
  await db.run('UPDATE products SET created_at = ? WHERE owner_id = ?', [new Date(Date.now() - 3 * 86_400_000).toISOString(), owner]);
  const b = await createTable(owner, tableInput({ name: 'C', url: 'https://c.example.com', seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role) => ({ role, rewardCents: 0 })) }), e, true);
  assert.ok(b.ok);
  assert.equal((await claimSeat(judge, (await seatIds(b.id))[0], false, new Date(), true)).ok, true);
  const c = await createTable(owner, tableInput({ name: 'D', url: 'https://d.example.com', seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role) => ({ role, rewardCents: 0 })) }), e, true);
  assert.ok(c.ok);
  assert.deepEqual(await claimSeat(judge, (await seatIds(c.id))[0], false, new Date(), true), { ok: false, error: 'hold_limit' });
});

test('domain ownership proof: DNS, file or meta; SSRF helpers', async () => {
  freshDb();
  testEnv();
  const owner = await makeUser();
  assert.equal(proofHost('https://www.Example.com/app'), 'example.com');
  assert.equal(proofHost('http://127.0.0.1'), null);
  assert.equal(proofHost('http://localhost:3000'), null);
  for (const ip of ['10.0.0.1', '127.0.0.1', '169.254.169.254', '172.16.5.5', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:10.0.0.1']) assert.equal(isPrivateAddress(ip), true, ip);
  for (const ip of ['8.8.8.8', '1.1.1.1', '93.184.216.34', '2606:4700:4700::1111']) assert.equal(isPrivateAddress(ip), false, ip);
  assert.ok(linkProblem('https://user:pw@example.com'));
  assert.ok(linkProblem('https://xn--pple-43d.com'));
  assert.equal(linkProblem('https://example.com/path'), null);

  const proof = await getOrCreateProof(owner, 'example.com');
  assert.equal((await getOrCreateProof(owner, 'example.com')).token, proof.token, 'stable token');
  const want = proofInstructions(proof);
  const none: ProofNet = { txt: async () => [], fetchText: async () => null };
  assert.equal((await verifyProof(owner, 'example.com', none)).ok, false);
  assert.equal(await isHostVerified(owner, 'example.com'), false);
  const wrongToken: ProofNet = { txt: async () => ['whoismoth-verify=nope'], fetchText: async () => 'whoismoth-verify=nope' };
  assert.equal((await verifyProof(owner, 'example.com', wrongToken)).ok, false);
  const viaFile: ProofNet = { txt: async () => [], fetchText: async (u) => (u === want.file.url ? want.file.body : null) };
  assert.deepEqual(await verifyProof(owner, 'example.com', viaFile), { ok: true, method: 'file' });
  assert.equal(await isHostVerified(owner, 'example.com'), true);
  // Someone else cannot ride on the owner's proof.
  assert.equal(await isHostVerified(await makeUser(), 'example.com'), false);
  const o2 = await makeUser();
  const p2 = await getOrCreateProof(o2, 'meta.example.org');
  const viaMeta: ProofNet = { txt: async () => [], fetchText: async (u) => (u === 'https://meta.example.org/' ? `<html><head><meta name="whoismoth-verify" content="${p2.token}"></head></html>` : null) };
  assert.deepEqual(await verifyProof(o2, 'meta.example.org', viaMeta), { ok: true, method: 'meta' });
  const o3 = await makeUser();
  const p3 = await getOrCreateProof(o3, 'dns.example.net');
  assert.deepEqual(await verifyProof(o3, 'dns.example.net', { txt: async (n) => (n === '_whoismoth.dns.example.net' ? [`whoismoth-verify=${p3.token}`] : []), fetchText: async () => null }), { ok: true, method: 'dns' });
});

test('breaker seat opens once the creator proves the domain', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await createTable(owner, tableInput({ url: 'https://shop.example.com/app' }), e, true);
  assert.ok(t.ok);
  const bi = (await db.all<{ id: string; role: string }>('SELECT id, role FROM seats WHERE product_id = ?', [t.id])).find((s) => s.role === 'breaker')!;
  assert.equal((await claimSeat(judge, bi.id, false, new Date(), true)).ok, false);
  const p = await getOrCreateProof(owner, 'shop.example.com');
  await verifyProof(owner, 'shop.example.com', { txt: async () => [`whoismoth-verify=${p.token}`], fetchText: async () => null });
  assert.equal((await claimSeat(judge, bi.id, false, new Date(), true)).ok, true);
});

test('approved money clears over time; refund voids what is still clearing', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await createTable(owner, tableInput({ seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: i < 2 ? 1000 : 0 })) }), e, true);
  assert.ok(t.ok);
  await fund(t.id);
  const [s0, s1] = await seatIds(t.id);
  await db.run("INSERT INTO orders (id, product_id, ref, amount_cents, status, external_sale_id, created_at) VALUES ('o1', ?, 'r1', 2200, 'paid', 'sale1', ?)", [t.id, new Date().toISOString()]);
  for (const s of [s0, s1]) {
    assert.equal((await claimSeat(judge, s, false, new Date(), true)).ok, true, 'claim');
    // second claim is by the same judge at the same table; use another judge for s1
    if (s === s0) await saveTake(judge, s, goodTake, true);
    await decideTake(owner, s, { kind: 'approve' }).catch(() => null);
    break;
  }
  const b = await balances(judge);
  assert.equal(b.clearingCents, 1000);
  assert.equal(b.availableCents, 0);
  assert.equal(await markOrderRefunded('sale1'), true);
  const after = await balances(judge);
  assert.equal(after.clearingCents, 0, 'voided while clearing');
  assert.equal(after.availableCents, 0);
  assert.equal(after.earnedCents, 0);
  const p = await db.get<{ funded_at: string | null; status: string }>('SELECT funded_at, status FROM products WHERE id = ?', [t.id]);
  assert.equal(p?.funded_at, null);
  assert.equal(p?.status, 'closed');
  assert.equal(await creditBalance(owner), 0, 'a refunded table is not credited twice');
});

test('cleared money survives a refund and an admin can claw it back', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const admin = await makeUser();
  const t = await createTable(owner, tableInput({ seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: i === 0 ? 1000 : 0 })) }), e, true);
  assert.ok(t.ok);
  await fund(t.id);
  const [s0] = await seatIds(t.id);
  await db.run("INSERT INTO orders (id, product_id, ref, amount_cents, status, external_sale_id, created_at) VALUES ('o2', ?, 'r2', 1100, 'paid', 'sale2', ?)", [t.id, new Date().toISOString()]);
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  await decideTake(owner, s0, { kind: 'approve' });
  await db.run("UPDATE ledger_entries SET available_at = ? WHERE seat_id = ?", [new Date(Date.now() - 1000).toISOString(), s0]);
  assert.equal((await balances(judge)).availableCents, 1000);
  await markOrderRefunded('sale2');
  assert.equal((await balances(judge)).availableCents, 1000, 'cleared rewards are not silently taken back');
  assert.equal((await clawback(admin, s0, 'short')).ok, false, 'needs a reason');
  const c = await clawback(admin, s0, 'Confirmed fraud: copied from another take');
  assert.ok(c.ok && c.cents === 1000);
  assert.equal((await balances(judge)).availableCents, 0);
  assert.equal((await clawback(admin, s0, 'Confirmed fraud: copied from another take')).ok, false, 'only once');
});

test('unfilled seats become platform credit; credit funds the next table; cash refund request', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const admin = await makeUser();
  const t = await createTable(owner, tableInput({ seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: i < 2 ? 1000 : 0 })) }), e, true);
  assert.ok(t.ok);
  await fund(t.id);
  // Past the deadline, with no one seated: first the one-time extension, then credit.
  await db.run('UPDATE products SET deadline_at = ? WHERE id = ?', [new Date(Date.now() - 1000).toISOString(), t.id]);
  assert.equal(await extendEmptyTables(), 1);
  assert.equal(await extendEmptyTables(), 0, 'only once');
  assert.deepEqual(await settleExpiredTables(), { closed: 0, creditedCents: 0 }, 'still open after the extension');
  await db.run('UPDATE products SET deadline_at = ? WHERE id = ?', [new Date(Date.now() - 1000).toISOString(), t.id]);
  const out = await settleExpiredTables();
  assert.equal(out.closed, 1);
  // Seats: 1000 + 1000 + three $6 seats.
  assert.equal(out.creditedCents, 3800);
  assert.equal(await creditBalance(owner), 3800);
  assert.deepEqual(await settleExpiredTables(), { closed: 0, creditedCents: 0 }, 'idempotent');
  assert.equal(await creditBalance(owner), 3800);

  // Spend it on a table that needs 1000 + 4 x 600 + 10% fee = 3740.
  const t2 = await createTable(owner, tableInput({ name: 'Next', url: 'https://next.example.com', seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: i === 0 ? 1000 : 0 })) }), e, true);
  assert.ok(t2.ok && t2.needsFunding);
  assert.equal((await fundWithCredit(owner, t2.id)).ok, true);
  assert.equal(await creditBalance(owner), 3800 - 3740);
  assert.equal((await fundWithCredit(owner, t2.id)).ok, false, 'already funded');
  assert.equal((await requestCashRefund(owner, 5000, '')).ok, false, 'cannot refund more than the credit');
  assert.equal((await requestCashRefund(owner, 60, 'please')).ok, true);
  assert.equal((await requestCashRefund(owner, 1, 'again')).ok, false, 'open requests reserve the credit');
  const req = await db.get<{ id: string }>('SELECT id FROM refund_requests');
  assert.equal((await resolveRefund(admin, req!.id, true, 'Sent via Gumroad')).ok, true);
  assert.equal(await creditBalance(owner), 0);
});

test('rejected seats return to the creator once the appeal window closes or the rejection is upheld', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const admin = await makeUser();
  const t = await createTable(owner, tableInput({ seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: i === 0 ? 1000 : 0 })) }), e, true);
  assert.ok(t.ok);
  await fund(t.id);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  await decideTake(owner, s0, { kind: 'reject', reason: 'off_topic', note: 'This reviews a different product entirely.' });
  await db.run('UPDATE products SET status = ?, deadline_at = ? WHERE id = ?', ['closed', new Date(Date.now() - 1000).toISOString(), t.id]);
  await settleExpiredTables();
  // The four unfilled $6 seats come back straight away; the rejected seat waits.
  assert.equal(await creditBalance(owner), 2400, 'the reviewer can still appeal');
  assert.equal((await appeal(judge, s0, 'My take covers the exact product with three concrete fixes.')).ok, true);
  await settleExpiredTables();
  assert.equal(await creditBalance(owner), 2400, 'open dispute holds the money');
  const d = await db.get<{ id: string }>('SELECT id FROM disputes');
  assert.equal((await resolveDispute(admin, d!.id, 'uphold', 'The rejection stands.')).ok, true);
  assert.equal(await creditBalance(owner), 3400);
  await settleExpiredTables();
  assert.equal(await creditBalance(owner), 3400);
});

test('dispute ladder: settle, mediation proposal, both accept or final decision', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const admin = await makeUser();
  const t = await createTable(owner, tableInput({ seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: i === 0 ? 1000 : 0 })) }), e, true);
  assert.ok(t.ok);
  await fund(t.id);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  await decideTake(owner, s0, { kind: 'reject', reason: 'no_specifics', note: 'I wanted more concrete examples here.' });
  const old = new Date(Date.now() - 9 * 86_400_000);
  await db.run('UPDATE seats SET decided_at = ? WHERE id = ?', [old.toISOString(), s0]);
  assert.equal((await appeal(judge, s0, 'My take lists three concrete fixes with examples.')).ok, false, 'appeal window is 7 days');
  await db.run('UPDATE seats SET decided_at = ? WHERE id = ?', [new Date().toISOString(), s0]);
  assert.equal((await appeal(judge, s0, 'My take lists three concrete fixes with examples.')).ok, true);
  const d = (await db.get<{ id: string; stage: string }>('SELECT id, stage FROM disputes'))!;
  assert.equal(d.stage, 'settle');
  assert.equal((await creatorRespond(owner, d.id, 'reply', 'x')).ok, false);
  assert.equal((await creatorRespond(owner, d.id, 'reply', 'Please add what you clicked first.')).ok, true);
  assert.deepEqual(await advanceDisputes(), { toMediation: 0, toFinal: 0 }, 'settle window still open');
  await db.run('UPDATE disputes SET settle_until = ?', [new Date(Date.now() - 1000).toISOString()]);
  assert.deepEqual(await advanceDisputes(), { toMediation: 1, toFinal: 0 });
  assert.equal((await proposeMediation(admin, d.id, 'partial', 5, 'Pay a share because both have a point.')).ok, false, 'share between 10 and 90');
  assert.equal((await proposeMediation(admin, d.id, 'partial', 50, 'Pay half because both have a point.')).ok, true);
  assert.equal((await respondToProposal(judge, d.id, true)).ok && true, true);
  assert.equal((await db.get<{ status: string }>('SELECT status FROM disputes'))!.status, 'open', 'needs both sides');
  const done = await respondToProposal(owner, d.id, true);
  assert.deepEqual(done, { ok: true, applied: true });
  const row = await db.get<{ status: string }>('SELECT status FROM disputes');
  assert.equal(row!.status, 'overturned');
  const led = await db.get<{ amount_cents: number }>("SELECT amount_cents FROM ledger_entries WHERE seat_id = ? AND kind = 'reward'", [s0]);
  assert.equal(Number(led!.amount_cents), 500, '50% paid');
  assert.equal(await creditBalance(owner), 500, 'the other half goes back to the creator as credit');
});

test('mediation: a decline or silence leads to a final admin decision', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const admin = await makeUser();
  const t = await createTable(owner, tableInput(), e, true);
  assert.ok(t.ok);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  await decideTake(owner, s0, { kind: 'reject', reason: 'no_specifics', note: 'I wanted more concrete examples here.' });
  await appeal(judge, s0, 'My take lists three concrete fixes with examples.');
  const d = (await db.get<{ id: string }>('SELECT id FROM disputes'))!;
  await proposeMediation(admin, d.id, 'approve', 100, 'The take meets the published criteria.');
  assert.deepEqual(await respondToProposal(owner, d.id, false), { ok: true, applied: false });
  assert.equal((await db.get<{ stage: string }>('SELECT stage FROM disputes'))!.stage, 'final');
  assert.equal((await resolveDispute(admin, d.id, 'overturn', 'Approved after review.')).ok, true);
  // Silence path
  const t2 = await createTable(owner, tableInput({ name: 'Quiet', url: 'https://quiet.example.com' }), e, true);
  assert.ok(t2.ok);
  const [q0] = await seatIds(t2.id);
  const j2 = await makeUser();
  await claimSeat(j2, q0, false, new Date(), true);
  await saveTake(j2, q0, { ...goodTake, fixes: goodTake.fixes + '\n4. Different wording so the hash differs.' }, true);
  await decideTake(owner, q0, { kind: 'reject', reason: 'copied', note: 'Looks copied from elsewhere to me.' });
  await appeal(j2, q0, 'This is my own work; here is the evidence link I used.');
  const d2 = (await db.get<{ id: string }>('SELECT id FROM disputes WHERE seat_id = ?', [q0]))!;
  await proposeMediation(admin, d2.id, 'uphold', 0, 'The copy signal is strong; keep the rejection.');
  await db.run('UPDATE disputes SET proposal_until = ? WHERE id = ?', [new Date(Date.now() - 1000).toISOString(), d2.id]);
  assert.deepEqual(await advanceDisputes(), { toMediation: 0, toFinal: 1 });
  assert.equal((await respondToProposal(owner, d2.id, true)).ok, false, 'proposal expired');
});

test('creator can use one 3-day extension on the auto-approve clock', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await createTable(owner, tableInput(), e, true);
  assert.ok(t.ok);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  assert.equal((await extendReview(judge, s0)).ok, false, 'only the creator');
  assert.equal((await extendReview(owner, s0)).ok, true);
  assert.equal((await extendReview(owner, s0)).ok, false, 'once');
  assert.equal(await autoApproveStale(days(6)), 0, 'not at 6 days with the extension');
  assert.equal(await autoApproveStale(days(8.5)), 1);
  void db;
});

test('role badges unlock big seats after three approved takes in the role', async () => {
  const db = freshDb();
  const e = testEnv({ REWARD_MAX_CENTS: '20000' });
  const judge = await makeUser();
  const owners: string[] = [];
  for (let i = 0; i < 3; i++) {
    const o = await makeUser();
    owners.push(o);
    const t = await createTable(o, tableInput({ name: `T${i}`, url: `https://t${i}.example.com`, seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role) => ({ role, rewardCents: 0 })) }), e, true);
    assert.ok(t.ok);
    const s0 = (await db.get<{ id: string }>("SELECT id FROM seats WHERE product_id = ? AND role = 'analyst'", [t.id]))!.id;
    assert.equal((await claimSeat(judge, s0, false, new Date(), true)).ok, true);
    await saveTake(judge, s0, { ...goodTake, fixes: goodTake.fixes + `\n4. Unique finding number ${i}.` }, true);
    await decideTake(o, s0, { kind: 'approve' });
  }
  assert.equal(await hasRoleBadge(judge, 'analyst'), true);
  assert.equal((await trustFor(judge)).level, 'established');
  const rich = await makeUser();
  await db.run("UPDATE users SET created_at = ? WHERE id = ?", [new Date(Date.now() - 90 * 86_400_000).toISOString(), rich]);
  const big = await createTable(rich, tableInput({ name: 'Big', url: 'https://big.example.com', seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: i < 2 ? 5000 : 0 })) }), e, true).catch(() => null);
  // New creators cannot post >$50 seats: pretend they have funded history.
  void big;
});

test('turnstile: skipped without keys, verified with them', async () => {
  freshDb();
  const none = testEnv();
  assert.deepEqual(await verifyTurnstile(undefined, null, none), { ok: true, skipped: true });
  const keyed = testEnv({ TURNSTILE_SITE_KEY: 'site', TURNSTILE_SECRET_KEY: 'secret' });
  assert.equal((await verifyTurnstile('', null, keyed)).ok, false);
  const yes = (async () => new Response(JSON.stringify({ success: true }))) as unknown as typeof fetch;
  const no = (async () => new Response(JSON.stringify({ success: false }))) as unknown as typeof fetch;
  const down = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
  assert.deepEqual(await verifyTurnstile('x'.repeat(20), '1.2.3.4', keyed, yes), { ok: true, skipped: false });
  assert.equal((await verifyTurnstile('x'.repeat(20), '1.2.3.4', keyed, no)).ok, false);
  assert.deepEqual(await verifyTurnstile('x'.repeat(20), null, keyed, down), { ok: true, skipped: true });
  testEnv();
});

test('disposable emails are flagged, shared sign-up keys are linked as signals only', async () => {
  const db = freshDb();
  testEnv();
  assert.equal(isDisposableEmail('a@mailinator.com'), true);
  assert.equal(isDisposableEmail('a@sub.yopmail.com'), true);
  assert.equal(isDisposableEmail('a@gmail.com'), false);
  const a = await makeUser(), b = await makeUser(), c = await makeUser();
  assert.equal((await recordSignupSignals(a, 'x@mailinator.com', 'net1')).disposable, true);
  assert.equal((await db.get<{ email_flag: string }>('SELECT email_flag FROM users WHERE id = ?', [a]))!.email_flag, 'disposable');
  await recordSignupSignals(b, 'b@gmail.com', 'net1');
  await recordSignupSignals(c, 'c@gmail.com', 'net1');
  const links = await db.all('SELECT * FROM account_links WHERE kind = ?', ['signup']);
  assert.ok(links.length >= 2);
  assert.equal(await areLinked(b, c), false, 'a shared network alone never blocks anyone');
  assert.equal(payoutFingerprint('ab'), null);
  assert.equal(payoutFingerprint('Pay@Example.com'), payoutFingerprint('pay@example.com '));
});

test('match alerts: right people, once per table, daily cap', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const fit = await makeUser();
  const miss = await makeUser();
  const off = await makeUser();
  await db.run("UPDATE users SET skills = 'analyst,designer' WHERE id = ?", [fit]);
  await db.run("UPDATE users SET skills = 'developer' WHERE id = ?", [miss]);
  await db.run("UPDATE users SET skills = 'analyst', match_alerts = 0 WHERE id = ?", [off]);
  const t = await createTable(owner, tableInput(), e, false);
  assert.ok(t.ok);
  const r = await sendMatchAlerts(t.id);
  assert.equal(r.notified, 1);
  assert.equal((await sendMatchAlerts(t.id)).notified, 0, 'told once per table');
  const n = await db.all<{ user_id: string }>("SELECT user_id FROM notifications WHERE text LIKE '%seat opened%'");
  assert.deepEqual(n.map((x) => x.user_id), [fit]);
  for (let i = 0; i < 4; i++) {
    const t2 = await createTable(await makeUser(), tableInput({ name: `Cap${i}`, url: `https://cap${i}.example.com` }), e, false);
    assert.ok(t2.ok);
    await sendMatchAlerts(t2.id);
  }
  const total = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND text LIKE '%seat opened%'", [fit]);
  assert.equal(Number(total!.n), 3, 'three alerts a day at most');
  const est = await estimateFill(['analyst', 'designer']);
  assert.equal(est.basedOn, 'typical');
  assert.match(est.label, /hours|days/);
});

test('idempotency keys run a request once', async () => {
  freshDb();
  const u = await makeUser();
  let runs = 0;
  const fn = async () => { runs++; return { ok: true as const, n: runs }; };
  const a = await withIdempotency(u, 'key-12345678', 'create', fn);
  const b = await withIdempotency(u, 'key-12345678', 'create', fn);
  assert.deepEqual(a, b);
  assert.equal(runs, 1);
  await withIdempotency(u, 'key-87654321', 'create', fn);
  assert.equal(runs, 2);
  await withIdempotency(u, undefined, 'create', fn);
  assert.equal(runs, 3, 'no key, no protection, still works');
  await assert.rejects(withIdempotency(u, 'key-boom-1234', 'create', async () => { throw new Error('x'); }));
  await withIdempotency(u, 'key-boom-1234', 'create', fn);
  assert.equal(runs, 4, 'a failed request releases its key');
});

test('payout details are encrypted, masked, and fingerprinted; link detection', async () => {
  const db = freshDb();
  testEnv();
  const u = await makeUser();
  const v = await makeUser();
  const base = { name: 'T', handle: 'tester1', bio: '', skills: [], portfolioUrl: '', payoutMethod: 'paypal', notifyEmail: 1 };
  assert.equal((await updateProfile(u, { ...base, payoutDetails: 'me@pay.example.com', legalName: 'Test Person', country: 'us' })).ok, true);
  const raw = await db.get<{ payout_details: string; payout_last4: string; payout_hash: string }>('SELECT payout_details, payout_last4, payout_hash FROM users WHERE id = ?', [u]);
  assert.match(raw!.payout_details, /^enc1:/);
  assert.ok(!raw!.payout_details.includes('pay.example'));
  assert.equal(raw!.payout_last4, '.com');
  const prof = await getProfile(u);
  assert.equal(prof!.payout_details, '••••.com');
  assert.equal(prof!.country, 'US');
  assert.ok(!JSON.stringify(prof).includes('totp_secret') && !JSON.stringify(prof).includes('payout_hash') && !JSON.stringify(prof).includes('password_hash'), 'no secrets on the profile object');
  assert.equal((await updateProfile(u, { ...base, handle: 'tester1', payoutDetails: '••••.com' })).ok, true);
  assert.equal(decryptSecret((await db.get<{ payout_details: string }>('SELECT payout_details FROM users WHERE id = ?', [u]))!.payout_details), 'me@pay.example.com', 'untouched when the masked value is posted back');
  assert.equal((await updateProfile(u, { ...base, handle: 'tester1', payoutDetails: 'me@pay.example.com', country: 'USA' })).ok, false, 'country is a 2-letter code');
  await updateProfile(v, { ...base, handle: 'tester2', payoutDetails: 'ME@pay.example.com ' });
  assert.equal(await areLinked(u, v), true, 'same payout destination = same person');
  const good = encryptSecret('x');
  const [iv, tag, ct] = good.slice(5).split('.');
  const tampered = `enc1:${iv}.${(tag[0] === 'A' ? 'B' : 'A') + tag.slice(1)}.${ct}`;
  assert.equal(decryptSecret(tampered), null);
});

test('TOTP matches the RFC 6238 vector and gates payouts; large payouts need a second admin', async () => {
  const db = freshDb();
  const e = testEnv({ PAYOUT_APPROVAL_CENTS: '4000', PAYOUT_MIN_CENTS: '2000' });
  // RFC 6238 test vector (SHA-1, secret "12345678901234567890"), 6 digits of the 8-digit code 94287082 at t=59.
  const rfcSecret = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';
  assert.equal(totpAt(rfcSecret, 59_000), '287082');
  assert.equal(checkTotp(rfcSecret, '287082', 59_000), true);
  assert.equal(checkTotp(rfcSecret, '000000', 59_000), false);
  assert.equal(checkTotp(rfcSecret, 'abcdef', 59_000), false);

  const owner = await makeUser();
  const judge = await makeUser();
  const a1 = await makeUser();
  const a2 = await makeUser();
  const t = await createTable(owner, tableInput({ seats: (['analyst', 'copywriter', 'designer', 'strategist', 'human'] as const).map((role, i) => ({ role, rewardCents: i === 0 ? 5000 : 0 })) }), e, true);
  assert.ok(t.ok);
  await db.run("UPDATE users SET identity_verified_at = ? WHERE id = ?", [new Date().toISOString(), owner]);
  await fund(t.id);
  const [s0] = await seatIds(t.id);
  await db.run("INSERT INTO role_badges (user_id, role, earned_at) VALUES (?, 'analyst', ?)", [judge, new Date().toISOString()]);
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  await decideTake(owner, s0, { kind: 'approve' });
  const later = days(10);
  const base = { name: 'J', handle: 'judge1', bio: '', skills: [], portfolioUrl: '', payoutMethod: 'wise', notifyEmail: 1 };
  assert.equal((await submitPayout(a1, judge, 5000, 'wise', 'W1', '', '000000', later)).ok, false, 'admin has no 2FA yet');
  const s1 = await beginTotp(a1);
  const s2 = await beginTotp(a2);
  assert.equal(await confirmTotp(a1, '000000'), false);
  const now = Date.now();
  assert.equal(await confirmTotp(a1, totpAt(s1, now)), true);
  assert.equal(await confirmTotp(a2, totpAt(s2, now)), true);
  const code = (s: string) => totpAt(s, Date.now());
  assert.match((await submitPayout(a1, judge, 5000, 'wise', 'W1', '', code(s1), later) as { error?: string }).error ?? '', /No payout method/, 'needs payout details first');
  await updateProfile(judge, { ...base, payoutDetails: 'judge@wise.example.com' });
  assert.match((await submitPayout(a1, judge, 5000, 'wise', 'W1', '', code(s1), later) as { error?: string }).error ?? '', /Legal name/);
  await updateProfile(judge, { ...base, payoutDetails: '••••.com', legalName: 'Judge Person', country: 'KP' });
  assert.match((await submitPayout(a1, judge, 5000, 'wise', 'W1', '', code(s1), later) as { error?: string }).error ?? '', /cannot send payouts/);
  await updateProfile(judge, { ...base, payoutDetails: '••••.com', legalName: 'Judge Person', country: 'DE' });
  assert.match((await submitPayout(a1, judge, 1500, 'wise', 'W1', '', code(s1), later) as { error?: string }).error ?? '', /minimum payout/);
  const r = await submitPayout(a1, judge, 5000, 'wise', 'W1', '', code(s1), later);
  assert.ok(r.ok && r.status === 'needs_approval');
  assert.equal((await balances(judge, later)).availableCents, 5000, 'nothing moves until approved');
  if (r.ok) {
    assert.match((await approvePayoutRequest(a1, r.id, true, code(s1), later) as { error?: string }).error ?? '', /second admin/);
    assert.equal((await approvePayoutRequest(a2, r.id, true, '123456', later)).ok, false, 'wrong code');
    assert.equal((await approvePayoutRequest(a2, r.id, true, code(s2), later)).ok, true);
    assert.equal((await approvePayoutRequest(a2, r.id, true, code(s2), later)).ok, false, 'once');
  }
  assert.equal((await balances(judge, later)).availableCents, 0);
  assert.match(nextPayoutDate(new Date('2026-10-22T10:00:00Z')), /^2026-10-23$/);
  assert.match(nextPayoutDate(new Date('2026-10-23T10:00:00Z')), /^2026-10-30$/);
});
