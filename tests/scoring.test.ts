import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scoreObservations, type ObservationInput } from '../src/lib/scoring/engine.ts';
import { DEFAULT_SETTINGS, validateSettings } from '../src/lib/settings.ts';
import { manualProvider } from '../src/lib/providers/manual.ts';

const cfg = DEFAULT_SETTINGS;
const day = (d: number) => new Date(Date.UTC(2026, 9, 1 + d, 20)).toISOString();

function set(batchId: string, d: number, names: (string | [string, number | null])[]): ObservationInput[] {
  return names.map((n, i) => {
    const [username, followerCount] = Array.isArray(n) ? n : [n, 1200];
    return { batchId, username, position: i + 1, followerCount, observedAt: day(d), sourceType: 'profile_suggestions' };
  });
}

test('no observations gives no results and an explanatory note', () => {
  const out = scoreObservations([], cfg);
  assert.equal(out.results.length, 0);
  assert.equal(out.sessionCount, 0);
  assert.ok(out.notes.length > 0);
});

test('consistent, high-position accounts outrank occasional ones', () => {
  const obs = [
    ...set('a', 0, ['steady', 'often', 'rare']),
    ...set('b', 2, ['steady', 'often', 'other']),
    ...set('c', 4, ['steady', 'x', 'often']),
    ...set('d', 6, ['steady', 'rare', 'y']),
  ];
  const out = scoreObservations(obs, cfg);
  assert.equal(out.results[0].username, 'steady');
  const names = out.results.map((r) => r.username);
  assert.ok(names.indexOf('often') < names.indexOf('rare'));
  // Ranks are contiguous from 1.
  out.results.forEach((r, i) => assert.equal(r.rank, i + 1));
  // Scores are integers 0..100.
  for (const r of out.results) assert.ok(Number.isInteger(r.score) && r.score >= 0 && r.score <= 100);
});

test('accounts at or above the celebrity threshold are excluded', () => {
  const obs = [
    ...set('a', 0, [['famous', 5_000_000], 'small']),
    ...set('b', 1, [['famous', 5_000_000], 'small']),
  ];
  const out = scoreObservations(obs, cfg);
  assert.deepEqual(out.results.map((r) => r.username), ['small']);
  assert.deepEqual(out.excluded, [{ username: 'famous', reason: 'popular_account' }]);
  const lowered = scoreObservations(obs, { ...cfg, celebrityFollowerThreshold: 1_000 });
  assert.equal(lowered.results.length, 0, 'threshold is configurable');
});

test('minimum appearances filters one-off accounts; small accounts are not auto-promoted', () => {
  const obs = [...set('a', 0, ['twice', ['tiny', 3]]), ...set('b', 1, ['twice']), ...set('c', 2, ['twice'])];
  const out = scoreObservations(obs, cfg);
  assert.deepEqual(out.results.map((r) => r.username), ['twice']);
  assert.ok(out.excluded.some((e) => e.username === 'tiny' && e.reason === 'too_few_appearances'));
});

test('a single observation set still ranks but is flagged low confidence', () => {
  const out = scoreObservations(set('only', 0, ['one', 'two']), cfg);
  assert.equal(out.results.length, 2);
  assert.ok(out.results.every((r) => r.explanation.confidence === 'low'));
  assert.ok(out.notes.some((n) => /one observation set/i.test(n)));
});

test('emergence: an account absent early and present later is described without claiming a follow', () => {
  const obs = [
    ...set('a', 0, ['base', 'filler']),
    ...set('b', 3, ['base', 'newcomer']),
    ...set('c', 6, ['base', 'newcomer']),
    ...set('d', 9, ['newcomer', 'base']),
  ];
  const out = scoreObservations(obs, cfg);
  const nc = out.results.find((r) => r.username === 'newcomer')!;
  assert.ok(nc.explanation.components.emergence! > 0.9);
  const text = nc.explanation.inferred.join(' ');
  assert.match(text, /not evidence of a follow/);
});

test('missing data is reported and lowers completeness', () => {
  const sparse: ObservationInput[] = ['p', 'q'].flatMap((b, i) => [
    { batchId: b, username: 'nometa', position: null, followerCount: null, observedAt: day(i), sourceType: 'explore' as const },
  ]);
  const rich = [...set('p', 0, ['meta']), ...set('q', 1, ['meta'])];
  const a = scoreObservations(sparse, cfg).results[0];
  const b = scoreObservations(rich, cfg).results[0];
  assert.ok(a.completeness < b.completeness);
  assert.ok(a.explanation.missing.some((m) => /follower count/.test(m)));
  assert.ok(a.explanation.missing.some((m) => /positions/.test(m)));
});

test('maxResults caps output and notes the cut', () => {
  const names = Array.from({ length: 10 }, (_, i) => `acct${i}`);
  const out = scoreObservations([...set('a', 0, names), ...set('b', 1, names)], { ...cfg, maxResults: 3 });
  assert.equal(out.results.length, 3);
  assert.ok(out.notes.some((n) => /result limit/.test(n)));
});

test('scoring is deterministic regardless of input order', () => {
  const obs = [...set('a', 0, ['m', 'n', 'o']), ...set('b', 1, ['o', 'n']), ...set('c', 2, ['n', 'm'])];
  const a = scoreObservations(obs, cfg).results.map((r) => [r.username, r.score]);
  const b = scoreObservations([...obs].reverse(), cfg).results.map((r) => [r.username, r.score]);
  assert.deepEqual(a, b);
});

test('settings validation rejects bad values and accepts defaults', () => {
  assert.equal(validateSettings(DEFAULT_SETTINGS).ok, true);
  assert.equal(validateSettings({ ...DEFAULT_SETTINGS, maxResults: 1 }).ok, false);
  assert.equal(validateSettings({ ...DEFAULT_SETTINGS, weights: { frequency: 0, persistence: 0, position: 0, emergence: 0 } }).ok, false);
  assert.equal(validateSettings({ ...DEFAULT_SETTINGS, priceDisplay: '<b>x</b>' }).ok, false);
});

test('manual provider validates entries, times and source types', () => {
  const now = new Date('2026-10-10T12:00:00Z');
  const ok = manualProvider.parseBatch({ sourceType: 'explore', entries: [{ username: '@A.b', position: '2', followerCount: '900' }, { username: 'a.b' }] }, now);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.observations.length, 1, 'duplicates in one set collapse');
    assert.deepEqual(ok.observations[0], { username: 'a.b', position: 2, followerCount: 900, observedAt: now.toISOString(), sourceType: 'explore' });
  }
  assert.equal(manualProvider.parseBatch({ entries: [] }, now).ok, false);
  assert.equal(manualProvider.parseBatch({ entries: [{ username: 'https://instagram.com/x' }] }, now).ok, false);
  assert.equal(manualProvider.parseBatch({ sourceType: 'dm_inbox', entries: [{ username: 'x' }] }, now).ok, false);
  assert.equal(manualProvider.parseBatch({ observedAt: '2027-01-01T00:00:00Z', entries: [{ username: 'x' }] }, now).ok, false);
  assert.equal(manualProvider.parseBatch({ entries: [{ username: 'x', followerCount: -4 }] }, now).ok, false);
});
