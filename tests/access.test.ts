import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb } from './helpers.ts';
import { addObservationBatch, analyzeReport, buildReportView, createReport, getOwnedReport, deleteReport } from '../src/lib/reports.ts';
import { DEFAULT_SETTINGS } from '../src/lib/settings.ts';
import { fulfil, markRefund } from '../src/lib/payments/gumroad.ts';
import { purgeExpired } from '../src/lib/retention.ts';
import { getDb } from '../src/lib/db.ts';

const OWNER = 'owner-hash';
const OTHER = 'intruder-hash';
const names = ['alpha', 'bravo', 'charlie', 'delta', 'echo', 'foxtrot'];

async function seededReport() {
  const id = await createReport(OWNER, 'target.user', 30);
  for (let d = 0; d < 3; d++) {
    await addObservationBatch(
      id,
      names.slice(0, 6 - d).map((u, i) => ({ username: u, position: i + 1, followerCount: 500, observedAt: new Date(Date.UTC(2026, 9, 1 + d)).toISOString(), sourceType: 'profile_suggestions' as const })),
    );
  }
  assert.equal((await analyzeReport(id, DEFAULT_SETTINGS)).ok, true);
  return id;
}

function sale(saleId: string) {
  return { saleId, productId: 'prod_123==', priceCents: 199, currency: 'usd', refunded: false, disputed: false, test: false, method: 'sales_api' as const };
}

beforeEach(() => freshDb());

test('other visitors cannot read a report (no IDOR); unknown IDs look the same', async () => {
  const id = await seededReport();
  assert.ok(await getOwnedReport(id, OWNER));
  assert.equal(await getOwnedReport(id, OTHER), null);
  assert.equal(await getOwnedReport(id, null), null);
  assert.equal(await getOwnedReport('nonexistent-id-123', OWNER), null);
  assert.equal(await getOwnedReport("x' OR '1'='1", OWNER), null);
});

test('free view: rank 1 and ranks 4+ carry no identifying data; ranks 2–3 are real', async () => {
  const id = await seededReport();
  const view = await buildReportView((await getOwnedReport(id, OWNER))!);
  assert.equal(view.unlocked, false);
  assert.equal(view.totalResults, 5); // foxtrot appears once → excluded by minAppearances
  for (const r of view.results) {
    if (r.rank === 2 || r.rank === 3) {
      assert.equal(r.locked, false);
      assert.ok('username' in r && r.username);
    } else {
      assert.equal(r.locked, true);
      assert.deepEqual(Object.keys(r).sort(), ['illustration', 'locked', 'rank']);
    }
  }
  assert.equal(view.lockedCount, 3);
  // The serialized payload must not contain any locked username anywhere.
  const json = JSON.stringify(view);
  const locked = ((await (await getDb()).all('SELECT candidate_username FROM report_results WHERE report_id = ? AND rank NOT IN (2,3)', [id])) as unknown as { candidate_username: string }[]);
  for (const { candidate_username } of locked) assert.equal(json.includes(`"${candidate_username}"`), false, candidate_username);
  // Raw observations are withheld once analysed and unpaid.
  assert.equal(view.observationsWithheld, true);
  assert.ok(view.batches.every((b) => b.entries === null));
});

test('before analysis the owner sees their own recorded entries', async () => {
  const id = await createReport(OWNER, 'target.user', 30);
  await addObservationBatch(id, [{ username: 'alpha', position: 1, followerCount: null, observedAt: new Date().toISOString(), sourceType: 'explore' }]);
  const view = await buildReportView((await getOwnedReport(id, OWNER))!);
  assert.equal(view.observationsWithheld, false);
  assert.equal(view.batches[0].entries![0].username, 'alpha');
  assert.equal(view.results.length, 0);
});

test('verified payment unlocks every result; refund re-locks', async () => {
  const id = await seededReport();
  assert.equal(await fulfil(id, sale('sale_1')), 'fulfilled');
  let view = await buildReportView((await getOwnedReport(id, OWNER))!);
  assert.equal(view.unlocked, true);
  assert.ok(view.results.every((r) => !r.locked));
  assert.equal(view.observationsWithheld, false);

  await markRefund('sale_1', 'refunded');
  view = await buildReportView((await getOwnedReport(id, OWNER))!);
  assert.equal(view.purchaseStatus, 'refunded');
  assert.equal(view.unlocked, false);
  assert.ok(view.results.find((r) => r.rank === 1)!.locked);
});

test('a sale unlocks one report only (replay to another report is refused)', async () => {
  const a = await seededReport();
  const b = await seededReport();
  assert.equal(await fulfil(a, sale('sale_x')), 'fulfilled');
  assert.equal(await fulfil(a, sale('sale_x')), 'already_fulfilled');
  assert.equal(await fulfil(b, sale('sale_x')), 'sale_bound_elsewhere');
  assert.equal((await buildReportView((await getOwnedReport(b, OWNER))!)).unlocked, false);
});

test('owner deletion and retention purge remove reports with their observations and results', async () => {
  const id = await seededReport();
  assert.equal(await deleteReport(id), true);
  const left = ((await (await getDb()).get('SELECT (SELECT COUNT(*) FROM observations) AS o, (SELECT COUNT(*) FROM report_results) AS r')) as unknown as { o: number; r: number });
  assert.deepEqual({ ...left }, { o: 0, r: 0 });

  const old = await createReport(OWNER, 'old.user', 1, new Date(Date.now() - 3 * 86_400_000));
  assert.equal(await getOwnedReport(old, OWNER), null, 'expired reports are not readable even before purge');
  assert.equal((await purgeExpired()).reports, 1);
});
