import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diffCaptures, scoreEvidence, type AccountMeta, type CaptureInput } from '../src/lib/scoring/engine.ts';
import { DEFAULT_SETTINGS, validateSettings } from '../src/lib/settings.ts';
import { parseSnapshotInput, parseTargetProfileInput } from '../src/lib/providers/manual.ts';
import { parseCaptureText } from '../src/lib/capture/parse.ts';

const cfg = { weights: DEFAULT_SETTINGS.weights, minAppearances: 2, maxResults: 12, targetCaptures: 5, celebrityFollowerThreshold: 100_000 };
const at = (d: number) => new Date(Date.UTC(2026, 9, 1 + d, 20)).toISOString();
const cap = (number: number, usernames: string[]): CaptureInput => ({ id: `c${number}`, number, capturedAt: at(number), usernames });
const noMeta = new Map<string, AccountMeta>();

test('no captures: no results, an explanatory note, nothing invented', () => {
  const out = scoreEvidence([], noMeta, cfg);
  assert.equal(out.results.length, 0);
  assert.equal(out.uniqueAccounts, 0);
  assert.ok(out.notes.length > 0);
});

test('weights default to 40/25/20/15 and the score is labelled experimental by version', () => {
  assert.deepEqual(DEFAULT_SETTINGS.weights, { repeat: 0.4, consistency: 0.25, position: 0.2, quality: 0.15 });
  assert.match(scoreEvidence([cap(1, ['a'])], noMeta, cfg).version, /experimental/);
});

test('recurring, high-position accounts rank above occasional ones', () => {
  const caps = [cap(1, ['steady', 'often', 'rare']), cap(2, ['steady', 'often', 'x']), cap(3, ['steady', 'y', 'often']), cap(4, ['steady', 'rare', 'z']), cap(5, ['steady', 'often', 'w'])];
  const out = scoreEvidence(caps, noMeta, cfg);
  assert.equal(out.results[0].username, 'steady');
  const names = out.results.map((r) => r.username);
  assert.ok(names.indexOf('often') < names.indexOf('rare'));
  const steady = out.results[0];
  assert.equal(steady.appearances, 5);
  assert.equal(steady.appearanceRate, 1);
  assert.equal(steady.longestStreak, 5);
  assert.equal(steady.averagePosition, 1);
  assert.equal(steady.components.repeat, 100);
  out.results.forEach((r, i) => assert.equal(r.rank, i + 1));
  for (const r of out.results) assert.ok(Number.isInteger(r.score) && r.score >= 0 && r.score <= 100);
});

test('component weights renormalize when consistency is unavailable (single capture)', () => {
  const out = scoreEvidence([cap(1, ['a', 'b'])], noMeta, { ...cfg, minAppearances: 1 });
  const a = out.results[0];
  assert.equal(a.components.consistency, null);
  assert.equal(a.weightsUsed.consistency, 0);
  const sum = a.weightsUsed.repeat + a.weightsUsed.position + a.weightsUsed.quality;
  assert.ok(Math.abs(sum - 1) < 0.01, `weights sum to ${sum}`);
  assert.ok(a.missing.some((m) => /Consistency needs at least two captures/.test(m)));
  assert.equal(out.coverage, 'limited');
});

test('position trend is detected', () => {
  const caps = [cap(1, ['p', 'q', 'r', 'climber']), cap(2, ['p', 'q', 'climber', 'r']), cap(3, ['p', 'climber', 'q', 'r']), cap(4, ['climber', 'p', 'q', 'r'])];
  const out = scoreEvidence(caps, noMeta, cfg);
  assert.equal(out.results.find((r) => r.username === 'climber')!.trend, 'rising');
  assert.equal(out.results.find((r) => r.username === 'q')!.trend, 'steady', '2 → 3 over four captures is within the steady band');
  const reversed = scoreEvidence(caps.map((c, i) => ({ ...c, number: caps.length - i })), noMeta, cfg);
  assert.equal(reversed.results.find((r) => r.username === 'climber')!.trend, 'falling');
});

test('follower counts are not evidence: they change only data-quality, never repeat/consistency/position', () => {
  const caps = [cap(1, ['a', 'b']), cap(2, ['a', 'b'])];
  const bare = scoreEvidence(caps, noMeta, cfg).results.find((r) => r.username === 'b')!;
  const meta = new Map<string, AccountMeta>([['b', { displayName: 'B', followerCount: 50, followingCount: 10, postCount: 3 }]]);
  const rich = scoreEvidence(caps, meta, cfg).results.find((r) => r.username === 'b')!;
  assert.equal(rich.components.repeat, bare.components.repeat);
  assert.equal(rich.components.consistency, bare.components.consistency);
  assert.equal(rich.components.position, bare.components.position);
  assert.ok(rich.components.quality > bare.components.quality);
});

test('popular accounts are set aside by the configurable threshold', () => {
  const meta = new Map<string, AccountMeta>([['famous', { displayName: null, followerCount: 5_000_000, followingCount: null, postCount: null }]]);
  const caps = [cap(1, ['famous', 'small']), cap(2, ['famous', 'small'])];
  const out = scoreEvidence(caps, meta, cfg);
  assert.deepEqual(out.results.map((r) => r.username), ['small']);
  assert.equal(out.excluded[0].reason, 'popular_account');
  assert.equal(scoreEvidence(caps, meta, { ...cfg, celebrityFollowerThreshold: 10_000_000 }).results.length, 2);
});

test('duplicates inside one capture count once, at their first position', () => {
  const out = scoreEvidence([cap(1, ['a', 'b', 'a']), cap(2, ['b', 'a'])], noMeta, cfg);
  const a = out.results.find((r) => r.username === 'a')!;
  assert.deepEqual(a.history, [{ capture: 1, position: 1 }, { capture: 2, position: 2 }]);
});

test('capture comparison detects new, disappeared and repositioned accounts', () => {
  const diffs = diffCaptures([cap(1, ['a', 'b', 'c']), cap(2, ['b', 'a', 'd'])]);
  assert.equal(diffs[0].previous, null);
  assert.deepEqual(diffs[1].added, ['d']);
  assert.deepEqual(diffs[1].removed, ['c']);
  assert.deepEqual(diffs[1].moved.map((m) => [m.username, m.from, m.to]).sort(), [['a', 1, 2], ['b', 2, 1]]);
});

test('report sections: newly appearing, disappeared, most consistent, biggest moves', () => {
  const caps = [cap(1, ['a', 'b', 'gone', 'mover']), cap(2, ['a', 'b', 'gone', 'mover']), cap(3, ['mover', 'a', 'b', 'fresh'])];
  const s = scoreEvidence(caps, noMeta, cfg).sections;
  assert.deepEqual(s.newlyAppearing, ['fresh']);
  assert.deepEqual(s.disappeared.map((d) => d.username), ['gone']);
  assert.ok(s.mostConsistent.includes('a'));
  assert.equal(s.biggestMoves[0].username, 'mover');
  assert.equal(s.biggestMoves[0].change, 3);
});

test('deterministic regardless of input order', () => {
  const caps = [cap(1, ['m', 'n', 'o']), cap(2, ['o', 'n']), cap(3, ['n', 'm'])];
  const a = scoreEvidence(caps, noMeta, cfg).results.map((r) => [r.username, r.score]);
  const b = scoreEvidence([...caps].reverse(), noMeta, cfg).results.map((r) => [r.username, r.score]);
  assert.deepEqual(a, b);
});

test('explanations never claim a follow or relationship', () => {
  const caps = [cap(1, ['a', 'b']), cap(2, ['b', 'a']), cap(3, ['a', 'c'])];
  for (const r of scoreEvidence(caps, noMeta, cfg).results) {
    const text = [...r.why, ...r.missing].join(' ').toLowerCase();
    assert.equal(/\bfollowed\b|relationship|knows|dating|partner/.test(text), false, text);
  }
});

test('settings validation', () => {
  assert.equal(validateSettings(DEFAULT_SETTINGS).ok, true);
  assert.equal(validateSettings({ ...DEFAULT_SETTINGS, minCapturesToFinish: 9, targetCaptures: 5 }).ok, false);
  assert.equal(validateSettings({ ...DEFAULT_SETTINGS, weights: { repeat: 0, consistency: 0, position: 0, quality: 0 } }).ok, false);
});

test('snapshot input validation: order, duplicates, bad usernames, times, counts', () => {
  const now = new Date('2026-10-10T12:00:00Z');
  const ok = parseSnapshotInput({ method: 'pasted_text', entries: [{ username: '@A.b', followerCount: '900' }, { username: 'c' }, { username: 'a.b' }] }, now);
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.deepEqual(ok.value.entries.map((e) => [e.username, e.position]), [['a.b', 1], ['c', 2]]);
    assert.equal(ok.value.entries[0].followerCount, 900);
    assert.ok(ok.value.qualityNotes.some((n) => /repeated username/.test(n)));
  }
  assert.equal(parseSnapshotInput({ entries: [] }, now).ok, false);
  assert.equal(parseSnapshotInput({ entries: [{ username: 'https://instagram.com/x' }] }, now).ok, false);
  assert.equal(parseSnapshotInput({ sourceType: 'dm_inbox', entries: [{ username: 'x' }] }, now).ok, false);
  assert.equal(parseSnapshotInput({ capturedAt: '2027-01-01T00:00:00Z', entries: [{ username: 'x' }] }, now).ok, false);
  assert.equal(parseSnapshotInput({ entries: [{ username: 'x', postCount: -1 }] }, now).ok, false);
  assert.equal(parseSnapshotInput({ entries: Array.from({ length: 61 }, (_, i) => ({ username: `u${i}` })) }, now).ok, false);
});

test('target profile input: missing fields stay null, never guessed', () => {
  const r = parseTargetProfileInput({ followerCount: '1200', bio: '  hi <b>there</b> ' });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.value.followerCount, 1200);
    assert.equal(r.value.followingCount, null);
    assert.equal(r.value.isVerified, null);
    assert.equal(r.value.bio, 'hi bthere/b');
  }
  assert.equal(parseTargetProfileInput({ followerCount: 'lots' }).ok, false);
});

test('paste parser extracts ordered usernames from copied suggestion text', () => {
  const pasted = `Suggested for you\nSee all\nnight.garden\nNight Garden\nFollowed by luna_k + 2 more\nFollow\nmoth_atlas\nAtlas\nNew to Instagram\nFollow\n@orchid.lab\n12.4k\n`;
  const out = parseCaptureText(pasted);
  assert.deepEqual(out.map((e) => e.username), ['night.garden', 'moth_atlas', 'orchid.lab']);
  assert.equal(out[0].displayName, 'Night Garden');
  assert.deepEqual(parseCaptureText('a, b; c\nb').map((e) => e.username), ['a', 'b', 'c']);
  assert.deepEqual(parseCaptureText('https://instagram.com/x'), []);
  assert.equal(parseCaptureText('solo.acct\nFollow')[0].displayName, null, 'UI words are not display names');
});
