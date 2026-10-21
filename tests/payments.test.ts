import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser, makeTable, stubFetch } from './helpers.ts';
import { startFunding, handleGumroadPing, REF_PARAM } from '../src/lib/payments.ts';
import { getProduct } from '../src/lib/tables.ts';
import { confirmSaleManually } from '../src/lib/admin.ts';

const TOKEN = 'webhook-token-0123456789abcdef';

function sale(over: Record<string, unknown> = {}) {
  return { success: true, sale: { id: 'sale_1', product_id: 'prod_123==', price: 5500, refunded: false, test: false, ...over } };
}

async function setup() {
  freshDb();
  const e = testEnv();
  const owner = await makeUser();
  const t = await makeTable(owner, e, [1000, 1000, 1000, 1000, 1000]);
  const start = await startFunding(t.id, owner, e);
  assert.ok(start.ok);
  const ref = new URL(start.ok ? start.url : '').searchParams.get(REF_PARAM)!;
  return { e, owner, t, ref, start };
}

const ping = (ref: string, extra: Record<string, string> = {}) => new URLSearchParams({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref, ...extra }).toString();

test('checkout amount is reward pool plus fee, bound to a random ref; only the owner can start it', async () => {
  const { e, t, start } = await setup();
  assert.ok(start.ok && start.amountCents === 5500);
  const url = new URL(start.ok ? start.url : '');
  assert.equal(url.searchParams.get('price'), '55.00');
  const other = await makeUser();
  assert.deepEqual(await startFunding(t.id, other, e), { ok: false, error: 'not_owner' });
});

test('a verified ping funds the table exactly once', async () => {
  const { e, t, ref } = await setup();
  const f = stubFetch(() => [200, sale()]);
  const r = await handleGumroadPing(ping(ref), TOKEN, e, f.impl);
  assert.deepEqual(r, { httpStatus: 200, outcome: 'funded' });
  assert.match(f.calls[0].url, /\/v2\/sales\/sale_1$/);
  const p = (await getProduct(t.id))!;
  assert.equal(p.status, 'open');
  assert.ok(p.funded_at);
  assert.equal((await handleGumroadPing(ping(ref), TOKEN, e, f.impl)).outcome, 'duplicate_event');
});

test('bad token, forged, foreign, underpaid and test sales are refused', async () => {
  const { e, t, ref } = await setup();
  assert.equal((await handleGumroadPing(ping(ref), 'wrong-token-wrong-token-xx', e, stubFetch(() => [200, sale()]).impl)).httpStatus, 401);
  assert.equal((await handleGumroadPing(ping(ref, { a: '1' }), TOKEN, e, stubFetch(() => [404, { success: false }]).impl)).outcome, 'rejected');
  assert.equal((await handleGumroadPing(ping(ref, { a: '2' }), TOKEN, e, stubFetch(() => [200, sale({ product_id: 'other' })]).impl)).outcome, 'rejected');
  assert.equal((await handleGumroadPing(ping(ref, { a: '3' }), TOKEN, e, stubFetch(() => [200, sale({ price: 100 })]).impl)).outcome, 'underpaid');
  assert.equal((await handleGumroadPing(ping(ref, { a: '4' }), TOKEN, e, stubFetch(() => [200, sale({ test: true })]).impl)).outcome, 'rejected');
  assert.equal((await getProduct(t.id))!.status, 'awaiting_funding');
});

test('Gumroad outage asks for a retry and the retry is processed', async () => {
  const { e, ref } = await setup();
  assert.deepEqual(await handleGumroadPing(ping(ref), TOKEN, e, stubFetch(() => [502, {}]).impl), { httpStatus: 503, outcome: 'retry' });
  assert.equal((await handleGumroadPing(ping(ref), TOKEN, e, stubFetch(() => [200, sale()]).impl)).outcome, 'funded');
});

test('one sale cannot fund two tables; refunds close the table', async () => {
  const { e, owner, t, ref } = await setup();
  await handleGumroadPing(ping(ref), TOKEN, e, stubFetch(() => [200, sale()]).impl);
  const t2 = await makeTable(owner, e, [1000, 1000, 1000, 1000, 1000]);
  const s2 = await startFunding(t2.id, owner, e);
  const ref2 = new URL(s2.ok ? s2.url : '').searchParams.get(REF_PARAM)!;
  assert.equal((await handleGumroadPing(ping(ref2, { again: '1' }), TOKEN, e, stubFetch(() => [200, sale()]).impl)).outcome, 'sale_bound_elsewhere');
  assert.equal((await handleGumroadPing(ping(ref, { refunded: 'true' }), TOKEN, e, stubFetch(() => [200, sale({ refunded: true })]).impl)).outcome, 'refunded');
  assert.equal((await getProduct(t.id))!.status, 'closed');
});

test('admin can confirm a sale whose ping went missing', async () => {
  const { e, t, ref } = await setup();
  const r = await confirmSaleManually('admin', ref, 'sale_1', e, stubFetch(() => [200, sale()]).impl);
  assert.equal(r.ok, true);
  assert.equal((await getProduct(t.id))!.status, 'open');
});

test('returning from checkout alone grants nothing', async () => {
  const { t } = await setup();
  assert.equal((await getProduct(t.id))!.status, 'awaiting_funding');
});
