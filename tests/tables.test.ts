import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser, makeTable, tableInput, goodTake, createTable } from './helpers.ts';
import { createTable as createTableRaw } from '../src/lib/tables.ts';
import { savePricing } from '../src/lib/settings.ts';

async function saveRules(over: { maxSeats?: number }) {
  const r = await savePricing('admin', { tiers: [], customUrl: '', customProductId: '', depositAboveDollars: 250, depositPercent: 20, maxSeats: over.maxSeats ?? 5, adminTestPurchases: true });
  assert.ok(r.ok);
}
import {claimSeat, leaveSeat, seatsFor, spinCandidates, toggleUpvote, listTables, effectiveStatus, HOLD_MS} from '../src/lib/tables.ts';
import { saveTake, decideTake, passBottle, appeal, resolveDispute, autoApproveStale, reputation, balances, recordPayout, markPayoutFailed, ledgerFor } from '../src/lib/takes.ts';
import { buildReport } from '../src/lib/report.ts';
import { takesForProduct } from '../src/lib/takes.ts';
import { getProduct } from '../src/lib/tables.ts';

async function seatIds(productId: string) {
  return (await seatsFor([productId])).get(productId)!.map((s) => s.id);
}

test('every table is paid and waits for funding; 3 to 5 seats', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const paid = await createTableRaw(owner, tableInput({}, [1000, 1000, 1000, 1000, 1000]), e);
  assert.ok(paid.ok && paid.needsFunding);
  const p = (await getProduct(paid.id))!;
  assert.equal(p.status, 'awaiting_funding');
  assert.equal(p.reward_pool_cents, 5000);
  assert.equal(p.fee_cents, 500, '10% service fee on top');
  assert.equal(p.budget_cents, 5500);
  assert.equal((await seatIds(paid.id)).length, 5);
  const three = await createTableRaw(owner, tableInput({ name: 'Three', url: 'three.example.com', testScope: '', seats: (['analyst', 'designer', 'human'] as const).map((role) => ({ role, rewardCents: 1500 })) }), e);
  assert.ok(three.ok);
  assert.notEqual((await getProduct(three.id))!.slug, p.slug, 'unique slugs');
  assert.equal((await seatIds(three.id)).length, 3);

  const viewer = await makeUser();
  const [s0] = await seatIds(paid.id);
  assert.deepEqual(await claimSeat(viewer, s0, false, new Date(), true), { ok: false, error: 'not_open' }, 'unfunded seats cannot be claimed');
});

test('table validation', async () => {
  freshDb();
  const e = testEnv();
  // A fresh owner per table: New accounts may open two tables a day.
  const ok = async (over: object, rewards = [1000, 1000, 1000, 1000, 1000]) => (await createTableRaw(await makeUser(), tableInput(over, rewards), e)).ok;
  assert.equal(await ok({ name: '' }), false);
  assert.equal(await ok({ url: 'not a url' }), false);
  assert.equal(await ok({ seats: [{ role: 'designer', rewardCents: 3000 }, { role: 'analyst', rewardCents: 3000 }] }), false, 'at least three seats');
  assert.equal(await ok({ seats: Array(41).fill({ role: 'human', rewardCents: 1000 }) }), false, 'at most forty seats by default');
  assert.equal(await ok({ seats: Array(5).fill({ role: 'wizard', rewardCents: 1000 }) }), false);
  assert.equal(await ok({}, [0, 1000, 1000, 1000, 1000]), false, 'no free seats');
  assert.equal(await ok({}, [100, 1000, 1000, 1000, 1000]), false, 'below minimum reward');
  assert.equal(await ok({ seats: Array(3).fill({ role: 'human', rewardCents: 500 }) }), false, 'below the $25 minimum budget');
  assert.equal(await ok({ testScope: '' }), true, 'a breaker seat without a scope gets the safe default (only the project link)');
  assert.equal(await ok({ seats: Array(5).fill({ role: 'human', rewardCents: 1000 }) }), true, 'duplicate roles allowed');
  // An explicit budget includes the fee, and the seats must add up to the team's share.
  assert.equal(await ok({ budgetCents: 4500, seats: Array(3).fill({ role: 'human', rewardCents: 1500 }) }), true, 'the seats add up to the budget');
  assert.equal(await ok({ budgetCents: 5000, seats: Array(3).fill({ role: 'human', rewardCents: 1000 }) }), false, 'split does not match the budget');
  assert.equal(await ok({ budgetCents: 2000, seats: Array(3).fill({ role: 'human', rewardCents: 600 }) }), false, 'budget below $25');
  // The admin can allow more than five seats.
  await saveRules({ maxSeats: 7 });
  assert.equal(await ok({ seats: Array(7).fill({ role: 'human', rewardCents: 1000 }) }), true, 'seven seats once the admin allows it');
  assert.equal(await ok({ seats: Array(8).fill({ role: 'human', rewardCents: 1000 }) }), false);
});

test('seat claiming: no self-review, one seat per person, no double booking', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const a = await makeUser();
  const b = await makeUser();
  const t = await makeTable(owner, e);
  const [s0, s1] = await seatIds(t.id);
  assert.deepEqual(await claimSeat(owner, s0, false, new Date(), true), { ok: false, error: 'own_table' });
  assert.equal((await claimSeat(a, s0, true, new Date(), true)).ok, true);
  assert.deepEqual(await claimSeat(b, s0, false, new Date(), true), { ok: false, error: 'seat_taken' });
  assert.deepEqual(await claimSeat(a, s1, false, new Date(), true), { ok: false, error: 'already_seated' });
  // Concurrent claims on one seat: exactly one wins.
  const c = await makeUser();
  const d = await makeUser();
  const results = await Promise.all([claimSeat(c, s1, false, new Date(), true), claimSeat(d, s1, false, new Date(), true)]);
  assert.equal(results.filter((r) => r.ok).length, 1);
  assert.equal(await leaveSeat(a, s0), true);
  assert.equal((await claimSeat(b, s0, false, new Date(), true)).ok, true);
});

test('lapsed holds reopen the seat and drop the old draft', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const a = await makeUser();
  const b = await makeUser();
  const t = await makeTable(owner, e);
  const [s0] = await seatIds(t.id);
  await claimSeat(a, s0, false, new Date(), true);
  await saveTake(a, s0, { ...goodTake, coi: '' }, false);
  const later = new Date(Date.now() + HOLD_MS + 1000);
  const seat = (await seatsFor([t.id], later)).get(t.id)![0];
  assert.equal(seat.status, 'open');
  assert.equal(effectiveStatus({ status: 'taken', hold_expires_at: new Date(Date.now() - 1).toISOString() }), 'open');
  assert.equal((await claimSeat(b, s0, false, later, true)).ok, true);
  assert.equal(await db.get('SELECT 1 AS x FROM takes WHERE seat_id = ?', [s0]), undefined);
});

test('full review flow on a funded table: submit, revise, approve, bottle, ledger, payout', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await makeTable(owner, e, [1000, 0, 0, 0, 0]);
  await db.run("UPDATE products SET status = 'open', funded_at = ?, paid_cents = budget_cents WHERE id = ?", [new Date().toISOString(), t.id]);
  const [s0] = await seatIds(t.id);
  assert.equal((await claimSeat(judge, s0, true, new Date(), true)).ok, true);

  assert.equal((await saveTake(judge, s0, { ...goodTake, coi: '' }, true)).ok, false, 'conflict-of-interest confirmation required');
  assert.equal((await saveTake(judge, s0, { ...goodTake, fixes: 'meh' }, true)).ok, false, 'needs specific fixes');
  assert.equal((await saveTake(owner, s0, goodTake, true)).ok, false, 'not your seat');
  const sub = await saveTake(judge, s0, goodTake, true);
  assert.ok(sub.ok && sub.submitted);
  assert.equal((await saveTake(judge, s0, goodTake, false)).ok, false, 'locked once submitted');

  assert.equal((await balances(judge)).pendingCents, 1000);
  assert.equal((await decideTake(judge, s0, { kind: 'approve' })).ok, false, 'only the owner decides');
  assert.equal((await decideTake(owner, s0, { kind: 'revision', note: 'short' })).ok, false);
  assert.equal((await decideTake(owner, s0, { kind: 'revision', note: 'Please add screenshots of the sign-up issue.' })).ok, true);
  assert.equal((await saveTake(judge, s0, goodTake, true)).ok, true);
  assert.equal((await decideTake(owner, s0, { kind: 'approve' })).ok, true);
  assert.equal((await decideTake(owner, s0, { kind: 'approve' })).ok, false, 'no double approval');

  const later = new Date(Date.now() + 8 * 86_400_000);
  let b = await balances(judge);
  assert.deepEqual({ ...b, nextClearsAt: null }, { pendingCents: 0, clearingCents: 1000, availableCents: 0, earnedCents: 1000, paidCents: 0, nextClearsAt: null }, 'approved money is in clearing first');
  assert.ok(b.nextClearsAt, 'shows when it clears');
  b = await balances(judge, later);
  assert.deepEqual({ ...b, nextClearsAt: null }, { pendingCents: 0, clearingCents: 0, availableCents: 1000, earnedCents: 1000, paidCents: 0, nextClearsAt: null }, 'payable after the clearing window');

  assert.equal((await passBottle(owner, s0)).ok, true);
  assert.equal((await passBottle(owner, s0)).ok, false, 'one bottle per table');
  const rep = await reputation(judge);
  assert.equal(rep.xp, 10 + 5 + 25, 'approved + spin bonus + bottle');
  assert.equal(rep.byRole[0].role, 'analyst');

  const admin = await makeUser();
  assert.equal((await recordPayout(admin, judge, 2000, 'paypal', 'TX1', '', later)).ok, false, 'cannot pay more than balance');
  assert.equal((await recordPayout(admin, judge, 1000, 'paypal', 'TX0', '')).ok, false, 'cannot pay money that is still clearing');
  const po = await recordPayout(admin, judge, 1000, 'paypal', 'TX1', '', later);
  assert.ok(po.ok);
  b = await balances(judge, later);
  assert.equal(b.availableCents, 0);
  assert.equal(b.paidCents, 1000);
  if (po.ok) assert.equal(await markPayoutFailed(admin, po.id), true);
  b = await balances(judge, later);
  assert.equal(b.availableCents, 1000, 'failed payout returns to balance');
  assert.equal((await ledgerFor(judge)).length, 3, 'reward, payout, payout_return');
});

test('rejection needs a published reason; appeal overturned by admin pays out', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const admin = await makeUser();
  const t = await makeTable(owner, e, [500, 0, 0, 0, 0]);
  await db.run("UPDATE products SET status = 'open', funded_at = ?, paid_cents = budget_cents WHERE id = ?", [new Date().toISOString(), t.id]);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  assert.equal((await decideTake(owner, s0, { kind: 'reject', reason: 'too_negative' as never, note: 'I do not like the criticism here' })).ok, false);
  assert.equal((await decideTake(owner, s0, { kind: 'reject', reason: 'off_topic', note: 'This reviews a different app entirely.' })).ok, true);
  assert.equal((await appeal(judge, s0, 'too short')).ok, false);
  assert.equal((await appeal(judge, s0, 'My take covers the exact product with three concrete fixes.')).ok, true);
  assert.equal((await appeal(judge, s0, 'My take covers the exact product with three concrete fixes.')).ok, false, 'one appeal');
  const d = await db.get<{ id: string }>('SELECT id FROM disputes');
  assert.equal((await resolveDispute(admin, d!.id, 'overturn', 'Take is on topic.')).ok, true);
  assert.equal((await balances(judge, new Date(Date.now() + 8 * 86_400_000))).availableCents, 500);
  assert.equal((await resolveDispute(admin, d!.id, 'overturn', 'again')).ok, false);
});

test('stale submissions auto-approve after 5 days', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await makeTable(owner, e);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, false, new Date(), true);
  await saveTake(judge, s0, goodTake, true);
  assert.equal(await autoApproveStale(), 0);
  assert.equal(await autoApproveStale(new Date(Date.now() + 8 * 86_400_000)), 1);
  assert.equal((await seatsFor([t.id])).get(t.id)![0].status, 'approved');
});

test('duplicate and low-effort takes are flagged', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const j1 = await makeUser();
  const j2 = await makeUser();
  const t = await makeTable(owner, e);
  const [s0, s1, s2] = await seatIds(t.id);
  await claimSeat(j1, s0, false, new Date(), true);
  await claimSeat(j2, s1, false, new Date(), true);
  assert.deepEqual((await saveTake(j1, s0, goodTake, true) as { flags: string[] }).flags, []);
  assert.deepEqual((await saveTake(j2, s1, goodTake, true) as { flags: string[] }).flags, ['duplicate']);
  const j3 = await makeUser();
  await claimSeat(j3, s2, false, new Date(), true);
  const lazy = await saveTake(j3, s2, { ...goodTake, works: '', suggestion: '', fixes: 'The signup button does not work on Safari at all.' }, true);
  assert.ok(lazy.ok && lazy.flags.includes('low_effort'));
});

test('spin only offers open seats at tables you can join', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await makeTable(owner, e);
  assert.equal((await spinCandidates(owner, null)).length, 0, 'never your own table');
  assert.equal((await spinCandidates(judge, null)).length, 4, 'the Security tester seat stays hidden until the creator proves they own the domain');
  assert.equal((await spinCandidates(judge, 'designer')).length, 1);
  const [s0] = await seatIds(t.id);
  await claimSeat(judge, s0, true, new Date(), true);
  assert.equal((await spinCandidates(judge, null)).length, 0, 'already seated at this table');
  assert.equal((await spinCandidates(null, null)).length, 3);
});

test('upvotes toggle and rank the list', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const v = await makeUser();
  const a = await makeTable(owner, e);
  const b = await makeTable(owner, e);
  assert.deepEqual(await toggleUpvote(b.id, v), { upvoted: true, count: 1 });
  assert.equal((await listTables())[0].product.id, b.id);
  assert.deepEqual(await toggleUpvote(b.id, v), { upvoted: false, count: 0 });
  assert.ok(a.id);
});

test('report merges takes, top fixes and conflicts', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const t = await makeTable(owner, e);
  const ids = await seatIds(t.id);
  const scores = ['9', '3'];
  for (let i = 0; i < 2; i++) {
    const j = await makeUser();
    await claimSeat(j, ids[i], false, new Date(), true);
    await saveTake(j, ids[i], { ...goodTake, score: scores[i], fixes: `1. Seat ${i} first point, specific and actionable.\n2. Shared point: the pricing page is confusing.\n3. Seat ${i} third point with detail.` }, true);
  }
  await decideTake(owner, ids[0], { kind: 'approve' });
  const p = (await getProduct(t.id))!;
  const r = buildReport(p, (await seatsFor([t.id])).get(t.id)!, await takesForProduct(t.id));
  assert.equal(r.sections.length, 2);
  assert.equal(r.sections.filter((s) => s.pending).length, 1);
  assert.equal(r.averageScore, 6);
  assert.equal(r.agreement, 'split');
  assert.ok(r.conflict);
  assert.equal(r.topFixes.length, 5, 'six points minus one duplicate');
  assert.equal(r.topFixes[0].role, 'analyst');
  assert.equal(r.topFixes[1].role, 'copywriter');
  assert.equal(r.topFixes.filter((f) => f.text.startsWith('Shared point')).length, 1, 'duplicates merged');
});

test('seats are stored in working order, plan first and final user review last', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const r = await createTable(owner, tableInput({ seats: ['human', 'tester', 'designer', 'analyst', 'copywriter'].map((role) => ({ role: role as never, rewardCents: 0 })) }), e, true);
  if (!r.ok) throw new Error(r.error);
  const seats = await seatsFor([r.id]);
  assert.deepEqual(seats.get(r.id)!.map((s) => s.role), ['analyst', 'copywriter', 'designer', 'tester', 'human']);
});
