import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb } from './helpers.ts';
import { addSnapshot, buildReportView, createReport, deleteReport, finishAnalysis, getOwnedReport, removeSnapshot, reviseSnapshot, saveTargetProfile } from '../src/lib/reports.ts';
import { DEFAULT_SETTINGS } from '../src/lib/settings.ts';
import { fulfil, markRefund } from '../src/lib/payments/gumroad.ts';
import { purgeExpired } from '../src/lib/retention.ts';
import { getDb } from '../src/lib/db.ts';
import type { ValidSnapshot } from '../src/lib/providers/types.ts';

const S = DEFAULT_SETTINGS;
const OWNER = 'owner-hash';
const OTHER = 'intruder-hash';

function snap(usernames: string[], day = 1, extra: Partial<ValidSnapshot> = {}): ValidSnapshot {
  return {
    capturedAt: new Date(Date.UTC(2026, 9, day, 20)).toISOString(),
    sourceType: 'profile_suggestions',
    method: 'manual_entry',
    entries: usernames.map((u, i) => ({ username: u, position: i + 1, displayName: null, followerCount: null, followingCount: null, postCount: null })),
    qualityNotes: [],
    ...extra,
  };
}

async function seeded(finish = true) {
  const id = await createReport(OWNER, 'target.user', 30);
  const lists = [
    ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'],
    ['alpha', 'bravo', 'charlie', 'delta', 'echo'],
    ['bravo', 'alpha', 'charlie', 'delta'],
  ];
  for (const [i, l] of lists.entries()) assert.equal((await addSnapshot(id, snap(l, i + 1), { settings: S })).ok, true);
  if (finish) assert.equal((await finishAnalysis(id, S)).ok, true);
  return id;
}

const view = async (id: string) => buildReportView((await getOwnedReport(id, OWNER))!, S);
const sale = (saleId: string) => ({ saleId, productId: 'prod_123==', priceCents: 199, currency: 'usd', refunded: false, disputed: false, test: false, method: 'sales_api' as const });

beforeEach(() => freshDb());

test('reports are readable only by their owner (no IDOR)', async () => {
  const id = await seeded();
  assert.ok(await getOwnedReport(id, OWNER));
  assert.equal(await getOwnedReport(id, OTHER), null);
  assert.equal(await getOwnedReport(id, null), null);
  assert.equal(await getOwnedReport('nonexistent-id-123', OWNER), null);
  assert.equal(await getOwnedReport("x' OR '1'='1", OWNER), null);
});

test('workspace before finishing: captures, diffs and progress are shown; nothing is ranked', async () => {
  const id = await seeded(false);
  const v = await view(id);
  assert.equal(v.status, 'collecting');
  assert.equal(v.progress.captures, 3);
  assert.equal(v.progress.target, 5);
  assert.equal(v.progress.canFinish, true);
  assert.equal(v.results.length, 0);
  assert.equal(v.captures[0].entries![0].username, 'alpha');
  assert.deepEqual(v.captures[2].diff!.removed, ['echo']);
  assert.equal(v.live.recurringAccounts, 5);
});

test('finishing needs the minimum number of captures', async () => {
  const id = await createReport(OWNER, 'target.user', 30);
  await addSnapshot(id, snap(['a', 'b']), { settings: S });
  assert.deepEqual(await finishAnalysis(id, S), { ok: false, code: 'not_enough_captures', needed: 2 });
});

test('free view after finishing: locked ranks carry no identity, and no username leaks anywhere', async () => {
  const id = await seeded();
  const v = await view(id);
  assert.equal(v.unlocked, false);
  assert.equal(v.totalResults, 5); // foxtrot appeared once → below the 2-appearance minimum
  for (const r of v.results) {
    if (r.rank === 2 || r.rank === 3) assert.equal(r.locked, false);
    else assert.deepEqual(Object.keys(r).sort(), ['illustration', 'locked', 'rank']);
  }
  const json = JSON.stringify(v);
  const locked = (await (await getDb()).all<{ candidate_username: string }>('SELECT candidate_username FROM report_results WHERE report_id = ? AND rank NOT IN (2,3)', [id])).map((r) => r.candidate_username);
  for (const u of [...locked, 'foxtrot']) assert.equal(json.includes(`"${u}"`), false, `${u} leaked`);
  assert.equal(v.observationsWithheld, true);
  assert.ok(v.captures.every((c) => c.entries === null && (c.diff === null || c.diff.added === null)));
  assert.ok(v.sections!.disappeared.hidden + v.sections!.disappeared.visible.length >= 1);
});

test('verified payment unlocks everything; refund re-locks', async () => {
  const id = await seeded();
  assert.equal(await fulfil(id, sale('sale_1')), 'fulfilled');
  let v = await view(id);
  assert.equal(v.unlocked, true);
  assert.ok(v.results.every((r) => !r.locked));
  assert.ok(v.captures.every((c) => c.entries !== null));
  await markRefund('sale_1', 'refunded');
  v = await view(id);
  assert.equal(v.purchaseStatus, 'refunded');
  assert.ok(v.results.find((r) => r.rank === 1)!.locked);
});

test('a sale unlocks one report only', async () => {
  const a = await seeded();
  const b = await seeded();
  assert.equal(await fulfil(a, sale('sale_x')), 'fulfilled');
  assert.equal(await fulfil(a, sale('sale_x')), 'already_fulfilled');
  assert.equal(await fulfil(b, sale('sale_x')), 'sale_bound_elsewhere');
});

test('identical consecutive capture is refused unless confirmed; repeated client key is idempotent', async () => {
  const id = await createReport(OWNER, 'target.user', 30);
  assert.equal((await addSnapshot(id, snap(['a', 'b']), { settings: S, clientKey: 'key-00000001' })).ok, true);
  const dup = await addSnapshot(id, snap(['a', 'b'], 2), { settings: S });
  assert.deepEqual(dup, { ok: false, code: 'duplicate_snapshot', matchesCapture: 1 });
  const again = await addSnapshot(id, snap(['a', 'b'], 2), { settings: S, clientKey: 'key-00000001' });
  assert.equal(again.ok && again.replayed, true, 'double-submit returns the first save');
  const forced = await addSnapshot(id, snap(['a', 'b'], 2), { settings: S, confirmDuplicate: true });
  assert.equal(forced.ok && forced.captureNumber, 2);
  assert.equal((await view(id)).progress.captures, 2);
});

test('corrections are versioned and the ranking updates; removal is reflected too', async () => {
  const id = await seeded();
  const before = await view(id);
  const third = before.captures[2];
  const out = await reviseSnapshot(id, third.id, snap(['delta', 'charlie'], 3), S);
  assert.equal(out.ok, true);
  const rows = await (await getDb()).all<{ version: number; status: string }>('SELECT version, status FROM snapshots WHERE report_id = ? AND capture_number = 3 ORDER BY version', [id]);
  assert.deepEqual(rows.map((r) => [Number(r.version), r.status]), [[1, 'superseded'], [2, 'current']]);

  await fulfil(id, sale('sale_v'));
  const after = await view(id);
  assert.equal(after.captures[2].version, 2);
  const alpha = after.results.find((r) => !r.locked && r.username === 'alpha');
  assert.ok(alpha && !alpha.locked && alpha.appearances === 2, 'alpha now appears in 2 of 3');

  assert.equal(await removeSnapshot(id, after.captures[0].id, S), true);
  assert.equal((await view(id)).progress.captures, 2);
});

test('target profile details are stored with source and time, and missing ones stay unavailable', async () => {
  const id = await createReport(OWNER, 'target.user', 30);
  await saveTargetProfile(id, { displayName: 'T', bio: null, followerCount: 1200, followingCount: null, postCount: 40, isVerified: false, isPrivate: true });
  const t = (await view(id)).target;
  assert.equal(t.followerCount!.value, 1200);
  assert.equal(t.followerCount!.source, 'user_entered');
  assert.ok(t.followerCount!.recordedAt);
  assert.equal(t.followingCount, null);
  assert.equal(t.bio, null);
  assert.equal(t.isPrivate!.value, true);
  assert.equal(t.photo, null);
  assert.equal(t.instagramUrl, 'https://www.instagram.com/target.user/');
});

test('owner deletion and retention purge remove all report data', async () => {
  const id = await seeded();
  assert.equal(await deleteReport(id), true);
  const db = await getDb();
  for (const t of ['snapshots', 'snapshot_accounts', 'report_accounts', 'account_metadata', 'report_results', 'observation_sessions']) {
    assert.equal(Number((await db.get<{ n: number }>(`SELECT COUNT(*) AS n FROM ${t}`))!.n), 0, t);
  }
  const old = await createReport(OWNER, 'old.user', 1, new Date(Date.now() - 3 * 86_400_000));
  assert.equal(await getOwnedReport(old, OWNER), null);
  assert.equal((await purgeExpired()).reports, 1);
});
