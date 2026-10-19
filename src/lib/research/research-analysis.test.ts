import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeRecommendations, type RecommendationObservation } from '../src/lib/research/analysis.ts';

const synthetic: RecommendationObservation[] = [
  { id: 'a1', targetUsername: 'Target', viewerId: 'v1', surface: 'profile_suggestions', observedAt: '2026-01-01T10:00:00Z', provenance: 'synthetic', accounts: [{ username: 'alpha', position: 1, followerCount: 100 }, { username: 'beta', position: 2, followerCount: 1000 }] },
  { id: 'a2', targetUsername: 'target', viewerId: 'v1', surface: 'profile_suggestions', observedAt: '2026-01-02T10:00:00Z', provenance: 'synthetic', accounts: [{ username: 'alpha', position: 2, followerCount: 100 }, { username: 'gamma', position: 1, followerCount: 10000 }] },
  { id: 'b1', targetUsername: 'target', viewerId: 'v2', surface: 'profile_suggestions', observedAt: '2026-01-01T10:01:00Z', provenance: 'synthetic', accounts: [{ username: 'beta', position: 1, followerCount: 1000 }] },
];

test('summarizes recurrence, temporal overlap, rank movement, and viewer differences', () => {
  const out = analyzeRecommendations(synthetic);
  assert.equal(out.provenance, 'synthetic');
  assert.equal(out.observationCount, 3);
  assert.equal(out.pairwiseOverlap.find((x) => x.observationA === 'a1' && x.observationB === 'a2')?.jaccard, 1 / 3);
  assert.equal(out.viewerDifferences.find((x) => x.viewerA === 'v1' && x.viewerB === 'v2')?.shared, 1);
  assert.equal(out.accounts.find((x) => x.username === 'alpha')?.appearances, 2);
  assert.equal(out.rankingChanges.find((x) => x.username === 'alpha')?.change, 1);
  assert.ok(out.caveats.some((x) => x.includes('not evidence of profile visits')));
});

test('refuses to pool synthetic and lawfully observed records', () => {
  assert.throws(() => analyzeRecommendations([...synthetic, { ...synthetic[0], id: 'real', provenance: 'lawfully_observed' }]), /analyzed separately/);
});

test('requires timestamp, target, viewer, surface, and valid positions', () => {
  assert.throws(() => analyzeRecommendations([{ ...synthetic[0], observedAt: 'not-time' }]), /timestamp/);
  assert.throws(() => analyzeRecommendations([{ ...synthetic[0], accounts: [{ username: 'x', position: 0 }] }]), /Invalid account entry/);
});
