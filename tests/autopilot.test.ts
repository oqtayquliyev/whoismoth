import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  planActions,
  matchScore,
  pickBatch,
  credibilityGain,
  credibilityAt,
  credibilityLevel,
  consensus,
  verdictFor,
  marketplacePulse,
  type Snapshot,
  type TableSnap,
  type ReviewerProfile,
  type Finding,
} from '../src/lib/autopilot.ts';

const NOW = new Date('2026-10-28T12:00:00Z');
const ago = (h: number) => new Date(NOW.getTime() - h * 3600_000).toISOString();
const ahead = (h: number) => new Date(NOW.getTime() + h * 3600_000).toISOString();

function table(over: Partial<TableSnap> = {}): TableSnap {
  return { id: 'p1', ownerId: 'u0', status: 'open', lastActivityAt: ago(1), autoRaise: false, raisedPercent: 0, seats: [], ...over };
}

test('holds: remind near expiry, release after expiry', () => {
  const s: Snapshot = {
    fixes: [],
    tables: [
      table({
        seats: [
          { id: 's1', productId: 'p1', role: 'designer', status: 'taken', priceCents: 900, openedAt: ago(40), holdExpiresAt: ahead(6), offerBatches: 1 },
          { id: 's2', productId: 'p1', role: 'tester', status: 'taken', priceCents: 900, openedAt: ago(60), holdExpiresAt: ago(1), offerBatches: 1 },
          { id: 's3', productId: 'p1', role: 'analyst', status: 'taken', priceCents: 900, openedAt: ago(2), holdExpiresAt: ahead(40), offerBatches: 1 },
        ],
      }),
    ],
  };
  const kinds = planActions(s, NOW).map((a) => `${a.kind}:${a.seatId}`);
  assert.ok(kinds.includes('remind_claimer:s1'));
  assert.ok(kinds.includes('release_hold:s2'));
  assert.ok(!kinds.some((k) => k.endsWith(':s3')));
});

test('open seats get offer batches every 2h, capped, with stable keys', () => {
  const seat = { id: 's1', productId: 'p1', role: 'designer', status: 'open' as const, priceCents: 900, openedAt: ago(5), offerBatches: 1 };
  const a = planActions({ fixes: [], tables: [table({ seats: [seat] })] }, NOW);
  const offer = a.find((x) => x.kind === 'offer_next_batch');
  assert.equal(offer?.data?.batch, 3); // 5h open -> batch 3 due
  assert.equal(offer?.key, 'offer:s1:3');
  // same input, same keys (idempotent ticks)
  assert.deepEqual(planActions({ fixes: [], tables: [table({ seats: [seat] })] }, NOW).map((x) => x.key), a.map((x) => x.key));
  const capped = planActions({ fixes: [], tables: [table({ seats: [{ ...seat, openedAt: ago(100), offerBatches: 5 }] })] }, NOW);
  assert.ok(!capped.some((x) => x.kind === 'offer_next_batch'));
});

test('price raise only when the creator allowed it and within the cap', () => {
  const seat = { id: 's1', productId: 'p1', role: 'designer', status: 'open' as const, priceCents: 900, openedAt: ago(13), offerBatches: 7 };
  assert.ok(!planActions({ fixes: [], tables: [table({ seats: [seat] })] }, NOW).some((x) => x.kind === 'raise_price'));
  const ok = planActions({ fixes: [], tables: [table({ autoRaise: true, raisedPercent: 10, seats: [seat] })] }, NOW).find((x) => x.kind === 'raise_price');
  assert.equal(ok?.data?.toPercent, 20);
  assert.ok(!planActions({ fixes: [], tables: [table({ autoRaise: true, raisedPercent: 30, seats: [seat] })] }, NOW).some((x) => x.kind === 'raise_price'));
});

test('silent consent only for clean, agreeing takes; others nudge the creator once a day', () => {
  const s: Snapshot = {
    fixes: [],
    tables: [
      table({
        seats: [
          { id: 'a', productId: 'p1', role: 'designer', status: 'submitted', priceCents: 900, openedAt: ago(90), submittedAt: ago(50), offerBatches: 1, checksClean: true, agreesWithAnotherSeat: true },
          { id: 'b', productId: 'p1', role: 'tester', status: 'submitted', priceCents: 900, openedAt: ago(90), submittedAt: ago(50), offerBatches: 1, checksClean: true, agreesWithAnotherSeat: false },
        ],
      }),
    ],
  };
  const a = planActions(s, NOW);
  assert.deepEqual(a.filter((x) => x.kind === 'silent_approve').map((x) => x.seatId), ['a']);
  const nudge = a.find((x) => x.kind === 'nudge_creator');
  assert.equal(nudge?.seatId, 'b');
  assert.equal(nudge?.key, 'nudge:p1:2026-10-28');
});

test('stuck tables escalate; fixes get shipped and outcome check-ins', () => {
  const a = planActions(
    {
      tables: [table({ lastActivityAt: ago(80) })],
      fixes: [
        { id: 'f1', productId: 'p1', acceptedAt: ago(8 * 24), hasOutcome: false },
        { id: 'f2', productId: 'p1', acceptedAt: ago(60 * 24), shippedAt: ago(31 * 24), hasOutcome: false },
        { id: 'f3', productId: 'p1', acceptedAt: ago(60 * 24), shippedAt: ago(31 * 24), hasOutcome: true },
      ],
    },
    NOW,
  );
  assert.ok(a.some((x) => x.kind === 'escalate'));
  assert.ok(a.some((x) => x.kind === 'ask_shipped' && x.fixId === 'f1'));
  assert.ok(a.some((x) => x.kind === 'ask_outcome' && x.fixId === 'f2'));
  assert.ok(!a.some((x) => x.fixId === 'f3'));
});

test('closed tables are left alone', () => {
  assert.equal(planActions({ fixes: [], tables: [table({ status: 'closed', lastActivityAt: ago(500) })] }, NOW).length, 0);
});

const reviewer = (over: Partial<ReviewerProfile> = {}): ReviewerProfile => ({
  id: 'r1',
  credibility: { designer: 25 },
  categoryApproval: { SaaS: 0.9 },
  floorCents: 800,
  utcOffset: 4,
  holds: 0,
  maxHolds: 3,
  priorTablesWithOwner: 0,
  ...over,
});

test('matching: ineligible scores 0, stronger reviewers rank first, already-offered skipped', () => {
  const seat = { role: 'designer', category: 'SaaS', priceCents: 900 };
  assert.equal(matchScore(reviewer({ floorCents: 2000 }), seat, NOW), 0);
  assert.equal(matchScore(reviewer({ holds: 3 }), seat, NOW), 0);
  const strong = matchScore(reviewer(), seat, NOW);
  const weak = matchScore(reviewer({ credibility: {}, categoryApproval: {} }), seat, NOW);
  assert.ok(strong > weak && strong <= 100);
  const batch = pickBatch([reviewer({ id: 'weak', credibility: {} }), reviewer({ id: 'strong' }), reviewer({ id: 'seen' })], seat, new Set(['seen']), 3, NOW);
  assert.deepEqual(batch.map((b) => b.id), ['strong', 'weak']);
});

test('credibility: agreement and confirmed outcomes raise points; creator reports are capped; decay halves at 180 days', () => {
  assert.equal(credibilityGain(0, null), 0.6);
  assert.equal(credibilityGain(1, null), 1.4);
  assert.equal(credibilityGain(1, 0.2, 'retest'), 2.1);
  assert.equal(credibilityGain(1, 5, 'creator'), 2.1); // capped at 1.5x
  assert.equal(credibilityGain(1, 5, 'analytics'), 2.8); // capped at 2x
  const old = new Date(NOW.getTime() - 180 * 86400_000).toISOString();
  assert.equal(credibilityAt([{ points: 10, at: old }], NOW), 5);
  assert.equal(credibilityLevel(2.9), 'Larva');
  assert.equal(credibilityLevel(25), 'Lamplighter');
});

test('consensus: replicated issues outrank single opinions; one vote per seat per code', () => {
  const f = (seatId: string, code: string, lvl: 1 | 2 = 1, effort: 'S' | 'M' | 'L' = 'M'): Finding => ({ seatId, code, text: `${seatId} on ${code}`, evidenceLevel: lvl, effort, credibility: 0 });
  const ranked = consensus([f('a', 'pricing.hidden'), f('b', 'pricing.hidden'), f('b', 'pricing.hidden'), f('c', 'copy.headline.vague', 2, 'S'), f('d', 'a11y.contrast')]);
  assert.equal(ranked[0].code, 'pricing.hidden');
  assert.equal(ranked[0].seats, 2);
  assert.equal(ranked[0].evidenceLevel, 3);
  assert.equal(ranked.find((r) => r.code === 'a11y.contrast')?.evidenceLevel, 1);
});

test('verdict: high agreeing scores ship, a replicated blocker with low scores means rethink', () => {
  assert.equal(verdictFor([], [8, 8, 9, 8, 8]).verdict, 'ship');
  const blocker = [{ code: 'func.signup.broken', seats: 3, priority: 9, evidenceLevel: 3, effort: 'M' as const, examples: [] }];
  assert.equal(verdictFor(blocker, [5, 4, 5, 6, 5]).verdict, 'rethink');
  assert.equal(verdictFor([], [6, 7, 6]).verdict, 'fix');
  const { confidence } = verdictFor([], [1, 10]);
  assert.ok(confidence >= 30 && confidence <= 95);
});

test('pulse flags liquidity and backlog problems, and says all clear otherwise', () => {
  const calm = marketplacePulse({ seatsOpened24h: 10, seatsClaimed24h: 9, claimMinutes7d: [5, 10, 20], takesSubmitted24h: 4, takesDecided24h: 4, disputesOpen: 0, escalations: 0, revenueCents7d: 1000, revenueCentsPrev7d: 900 });
  assert.equal(calm.flags.length, 0);
  assert.equal(calm.p50ClaimMinutes, 10);
  const bad = marketplacePulse({ seatsOpened24h: 10, seatsClaimed24h: 2, claimMinutes7d: [2000, 3000], takesSubmitted24h: 10, takesDecided24h: 1, disputesOpen: 6, escalations: 2, revenueCents7d: 500, revenueCentsPrev7d: 1000 });
  assert.equal(bad.flags.length, 6);
});
