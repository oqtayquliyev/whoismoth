import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser, makeTable, goodTake, createTable } from './helpers.ts';
import {claimSeat, seatsFor, leaveSeat} from '../src/lib/tables.ts';
import { saveTake, decideTake } from '../src/lib/takes.ts';
import {
  askFollowup,
  answerFollowup,
  receiptFor,
  listSignals,
  reviewSignal,
  contributionStats,
  contributionChecks,
  checkSummary,
  protocolError,
  parseTerms,
  wantsFollowup,
  FAST_SUBMIT_MS,
} from '../src/lib/protocol.ts';
import { tableInput } from './helpers.ts';

async function seats(productId: string) {
  return (await seatsFor([productId])).get(productId)!;
}

test('a seat cannot be taken without accepting the terms, and the terms are frozen on acceptance', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await makeTable(owner, e);
  const s0 = (await seats(t.id))[0];
  assert.deepEqual(await claimSeat(judge, s0.id, false), { ok: false, error: 'terms_required' });
  assert.equal((await claimSeat(judge, s0.id, false, new Date(), true)).ok, true);
  const row = await db.get<{ terms_snapshot: string; terms_accepted_at: string }>('SELECT terms_snapshot, terms_accepted_at FROM seats WHERE id = ?', [s0.id]);
  const terms = parseTerms(row!.terms_snapshot)!;
  assert.equal(terms.mode, 'human_led', 'recommended default');
  assert.ok(row!.terms_accepted_at);
  // Editing the seat later does not change what the reviewer accepted.
  await db.run("UPDATE seats SET mode = 'collab' WHERE id = ?", [s0.id]);
  assert.equal(parseTerms((await db.get<{ terms_snapshot: string }>('SELECT terms_snapshot FROM seats WHERE id = ?', [s0.id]))!.terms_snapshot)!.mode, 'human_led');
  const r = await receiptFor(s0.id);
  assert.deepEqual(r!.events.map((x) => x.kind), ['claimed', 'terms_accepted']);
});

test('table creation validates mode, evidence and criteria per seat', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const base = tableInput();
  const bad = await createTable(owner, { ...base, seats: base.seats.map((s, i) => (i === 0 ? { ...s, mode: 'robot' } : s)) }, e, true);
  assert.equal(bad.ok, false);
  const longCriteria = await createTable(owner, { ...base, seats: base.seats.map((s, i) => (i === 0 ? { ...s, criteria: 'x'.repeat(601) } : s)) }, e, true);
  assert.equal(longCriteria.ok, false);
  const ok = await createTable(owner, { ...base, seats: base.seats.map((s, i) => (i === 0 ? { ...s, mode: 'human_only', evidence: 'link', criteria: 'Answer the main question in three findings.' } : s)) }, e, true);
  assert.equal(ok.ok, true);
});

test('mode rules: human-only forbids AI, human-led forbids collaboration, collab requires an explanation', () => {
  const input = { observations: 'x'.repeat(120), aiUse: 'none' as const, aiNote: '', evidenceUrl: 'https://a.example/x' };
  assert.equal(protocolError({ mode: 'human_only', evidence_req: 'none' }, input), null);
  assert.match(protocolError({ mode: 'human_only', evidence_req: 'none' }, { ...input, aiUse: 'editing' })!, /human-only/);
  assert.equal(protocolError({ mode: 'human_led', evidence_req: 'none' }, { ...input, aiUse: 'editing' }), null);
  assert.match(protocolError({ mode: 'human_led', evidence_req: 'none' }, { ...input, aiUse: 'collab' })!, /human-led/);
  assert.match(protocolError({ mode: 'collab', evidence_req: 'none' }, { ...input, aiUse: 'none' })!, /collaboration/);
  assert.match(protocolError({ mode: 'collab', evidence_req: 'none' }, { ...input, aiUse: 'collab', aiNote: 'short' })!, /AI contributed/);
  assert.equal(protocolError({ mode: 'collab', evidence_req: 'none' }, { ...input, aiUse: 'collab', aiNote: 'The model drafted; I tested each claim by hand.', observations: '' }), null, 'no observations needed in collab mode');
  assert.match(protocolError({ mode: 'human_led', evidence_req: 'none' }, { ...input, observations: 'too short' })!, /observations/);
  assert.match(protocolError({ mode: 'human_led', evidence_req: 'link' }, { ...input, evidenceUrl: '' })!, /evidence link/);
  assert.match(protocolError({ mode: 'human_led', evidence_req: 'steps' }, { ...input, observations: 'x'.repeat(50) })!, /step-by-step/);
});

test('submission is blocked by the seat rules and records the events and checks that actually ran', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await makeTable(owner, e);
  const s0 = (await seats(t.id))[0];
  const claimedAt = new Date(Date.now() - 10 * 60_000);
  await claimSeat(judge, s0.id, false, claimedAt, true);
  assert.equal((await saveTake(judge, s0.id, { ...goodTake, observations: '' }, true)).ok, false, 'observations first');
  assert.equal((await saveTake(judge, s0.id, { ...goodTake, aiUse: 'collab', aiNote: 'The AI wrote most of this analysis for me.' }, true)).ok, false, 'human-led forbids collaboration');
  assert.equal((await saveTake(judge, s0.id, goodTake, false)).ok, true);
  assert.equal((await saveTake(judge, s0.id, goodTake, true)).ok, true);

  const r = (await receiptFor(s0.id))!;
  const kinds = r.events.map((x) => x.kind);
  assert.ok(kinds.includes('draft_saved') && kinds.includes('submitted'));
  assert.ok(kinds.includes('check:duplicate_content') && kinds.includes('check:unrelated_to_product'));
  assert.equal(await db.get('SELECT 1 AS x FROM integrity_signals WHERE seat_id = ?', [s0.id]), undefined, 'a normal take opens no signal');
  // One submission in four gets an automatic follow-up (depends on the random seat id), so judge the other checks.
  const sum = checkSummary(r.checks.filter((c) => c.key !== 'followup'));
  assert.equal(sum.met, sum.total, 'every applicable contribution check is met');
  assert.equal(r.checks.find((c) => c.key === 'followup')!.state, r.followup ? 'pending' : 'n/a');
});

test('automated checks open signals for a moderator, never an automatic rejection', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const a = await makeUser();
  const b = await makeUser();
  const admin = await makeUser();
  const t = await makeTable(owner, e);
  const [s0, s1] = await seats(t.id);
  const now = new Date();
  await claimSeat(a, s0.id, false, now, true);
  await claimSeat(b, s1.id, false, now, true);
  // Same findings in two accounts, submitted seconds after claiming.
  assert.ok((await saveTake(a, s0.id, goodTake, true, new Date(now.getTime() + 30_000))).ok);
  assert.ok((await saveTake(b, s1.id, goodTake, true, new Date(now.getTime() + 40_000))).ok);

  const open = await listSignals('open');
  const kinds = open.map((s) => `${s.seat_id === s0.id ? 'a' : 'b'}:${s.kind}`);
  assert.ok(kinds.includes('b:duplicate_content'), 'second submission matches the first');
  assert.ok(kinds.includes('a:fast_submission') && kinds.includes('b:fast_submission'));
  assert.ok(FAST_SUBMIT_MS > 40_000);
  assert.equal((await db.get<{ status: string }>('SELECT status FROM seats WHERE id = ?', [s1.id]))!.status, 'submitted', 'seat still waits for the creator');

  const sig = open.find((s) => s.seat_id === s1.id && s.kind === 'duplicate_content')!;
  assert.equal((await reviewSignal(admin, sig.id, 'dismiss', 'short')).ok, false, 'a reason is required');
  assert.equal((await reviewSignal(admin, sig.id, 'confirm', 'Identical text across two accounts owned by one person.')).ok, true);
  assert.equal((await reviewSignal(admin, sig.id, 'dismiss', 'Already decided earlier today.')).ok, false, 'decided once');
  assert.equal((await contributionStats(b)).confirmedViolations, 1);
  assert.equal((await contributionStats(a)).confirmedViolations, 0);
  const rb = (await receiptFor(s1.id))!;
  assert.equal(rb.checks.find((c) => c.key === 'integrity')!.state, 'unmet');
  assert.ok(rb.events.some((x) => x.kind === 'signal_confirmed'));
});

test('follow-up questions are grounded in the submission and answered by the reviewer', async () => {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const stranger = await makeUser();
  const t = await makeTable(owner, e);
  const s0 = (await seats(t.id))[0];
  await claimSeat(judge, s0.id, false, new Date(Date.now() - 20 * 60_000), true);
  assert.equal((await askFollowup(owner, s0.id, 'Why did you choose the phone number field?')).ok, false, 'only after submission');
  await saveTake(judge, s0.id, goodTake, true);
  assert.equal((await askFollowup(stranger, s0.id, 'Why did you choose the phone number field?')).ok, false, 'only the creator');
  assert.equal((await askFollowup(owner, s0.id, 'short')).ok, false);
  const before = (await receiptFor(s0.id))!.followup;
  if (before) {
    assert.equal(before.source, 'system');
    assert.match(before.question, /resurfacing feature is only visible/, 'quotes the first finding');
    assert.equal((await askFollowup(owner, s0.id, 'Why did you pick this particular screen?')).ok, false, 'one question per take');
  } else {
    assert.equal((await askFollowup(owner, s0.id, 'Why did you pick this particular screen to test?')).ok, true);
  }
  assert.equal((await answerFollowup(owner, s0.id, 'I clicked the sign-up button first, then I stopped at the phone number.')).ok, false, 'only the reviewer');
  assert.equal((await answerFollowup(judge, s0.id, 'too short')).ok, false);
  assert.equal((await answerFollowup(judge, s0.id, 'I expected a short form; the phone field made me stop because it had no explanation.')).ok, true);
  assert.equal((await answerFollowup(judge, s0.id, 'Trying to answer a second time with enough words.')).ok, false);
  const r = (await receiptFor(s0.id))!;
  assert.equal(r.checks.find((c) => c.key === 'followup')!.state, 'met');
  assert.ok(r.events.some((x) => x.kind === 'followup_answered'));
});

test('about one in four seats is chosen for an automatic follow-up, deterministically', () => {
  let hits = 0;
  for (let i = 0; i < 2000; i++) if (wantsFollowup(`seat-${i}`)) hits++;
  assert.ok(hits > 380 && hits < 620, `got ${hits} of 2000`);
  assert.equal(wantsFollowup('seat-7'), wantsFollowup('seat-7'));
});

test('approval records the quality rubric separately from contribution, and the receipt reports the lifecycle', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await makeTable(owner, e, [1000, 0, 0, 0, 0]);
  await db.run("UPDATE products SET status = 'open', funded_at = ?, paid_cents = budget_cents WHERE id = ?", [new Date().toISOString(), t.id]);
  const s0 = (await seats(t.id))[0];
  await claimSeat(judge, s0.id, false, new Date(Date.now() - 15 * 60_000), true);
  await saveTake(judge, s0.id, goodTake, true);
  let r = (await receiptFor(s0.id))!;
  assert.equal(r.payment.label, 'Pending approval');
  assert.equal((await decideTake(owner, s0.id, { kind: 'revision', note: 'Add the device and browser you used to test.' })).ok, true);
  await saveTake(judge, s0.id, goodTake, true);
  assert.equal((await decideTake(owner, s0.id, { kind: 'approve', ratings: { relevance: 5, specific: 4, actionable: 4, evidence: 3 } })).ok, true);
  r = (await receiptFor(s0.id))!;
  assert.equal(r.revisions, 1);
  assert.equal(r.payment.label, 'Payable');
  assert.deepEqual(r.events.map((x) => x.kind).filter((k) => ['revision_requested', 'approved'].includes(k)), ['revision_requested', 'approved']);
  const stats = await contributionStats(judge);
  assert.equal(stats.rated, 1);
  assert.equal(stats.avg.specific, 4);
});

test('a seat that changes hands starts with a clean record', async () => {
  const db = freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const a = await makeUser();
  const b = await makeUser();
  const t = await makeTable(owner, e);
  const s0 = (await seats(t.id))[0];
  await claimSeat(a, s0.id, false, new Date(), true);
  await saveTake(a, s0.id, goodTake, false);
  assert.equal(await leaveSeat(a, s0.id), true);
  assert.equal((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM contribution_events WHERE seat_id = ?', [s0.id]))!.n, 0);
  await claimSeat(b, s0.id, false, new Date(), true);
  assert.deepEqual((await receiptFor(s0.id))!.events.map((x) => x.kind), ['claimed', 'terms_accepted']);
});

test('pending checks are not shown as passed before submission', async () => {
  const checks = contributionChecks({ mode: 'human_led', evidence_req: 'both', terms_accepted_at: '2026-10-22T10:00:00.000Z', submitted_at: null }, null, null, []);
  assert.equal(checks.find((c) => c.key === 'terms')!.state, 'met');
  for (const k of ['observations', 'evidence', 'ai', 'integrity']) assert.equal(checks.find((c) => c.key === k)!.state, 'pending', k);
});
