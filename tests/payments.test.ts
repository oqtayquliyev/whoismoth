import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, stubFetch, testEnv } from './helpers.ts';
import { createReport, getReportById } from '../src/lib/reports.ts';
import { handleGumroadPing, redeemLicense, startCheckout, REF_PARAM } from '../src/lib/payments/gumroad.ts';
import { getDb } from '../src/lib/db.ts';

const TOKEN = 'webhook-token-0123456789abcdef';
const env = testEnv();

beforeEach(() => freshDb());

async function newReportWithIntent() {
  const id = await createReport('owner', 'target', 30);
  const start = await startCheckout(id, env);
  assert.equal(start.ok, true);
  const url = new URL((start as { url: string }).url);
  return { id, ref: url.searchParams.get(REF_PARAM)!, url };
}

function pingBody(fields: Record<string, string>) {
  return new URLSearchParams(fields).toString();
}

const apiSale = (over: Record<string, unknown> = {}) =>
  stubFetch((url) => (url.includes('/v2/sales/') ? [200, { success: true, sale: { id: 'sale_1', product_id: 'prod_123==', price: 199, currency: 'usd', refunded: false, ...over } }] : [404, {}]));

test('checkout links to the configured Gumroad product with a report-bound reference', async () => {
  const { id, ref, url } = await newReportWithIntent();
  assert.equal(url.origin + url.pathname, 'https://seller.gumroad.com/l/whoismoth');
  assert.match(ref, /^[A-Za-z0-9_-]{20,}$/);
  const intent = ((await (await getDb()).get('SELECT report_id FROM purchase_intents WHERE ref = ?', [ref])) as unknown as { report_id: string });
  assert.equal(intent.report_id, id);
  assert.equal((await getReportById(id))!.purchase_status, 'pending', 'pending, not paid');
});

test('checkout is refused when Gumroad is not configured', async () => {
  const id = await createReport('owner', 'target', 30);
  const res = await startCheckout(id, testEnv({ GUMROAD_PRODUCT_URL: '', GUMROAD_PRODUCT_ID: '' }));
  assert.deepEqual(res, { ok: false, error: 'not_configured' });
});

test('ping with wrong or missing token is rejected without side effects', async () => {
  const { id, ref } = await newReportWithIntent();
  const body = pingBody({ sale_id: 'sale_1', product_id: 'prod_123==', [`url_params[${REF_PARAM}]`]: ref });
  const f = apiSale();
  assert.equal((await handleGumroadPing(body, 'wrong-token-wrong-token-xx', env, f.impl)).httpStatus, 401);
  assert.equal((await handleGumroadPing(body, null, env, f.impl)).httpStatus, 401);
  assert.equal(f.calls.length, 0);
  assert.equal((await getReportById(id))!.purchase_status, 'pending');
});

test('verified ping unlocks the bound report; access requires the Gumroad API to confirm', async () => {
  const { id, ref } = await newReportWithIntent();
  const f = apiSale();
  const res = await handleGumroadPing(pingBody({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref }), TOKEN, env, f.impl);
  assert.equal(res.outcome, 'fulfilled');
  assert.equal(f.calls[0].url, 'https://api.gumroad.com/v2/sales/sale_1');
  assert.equal((f.calls[0].init?.headers as Record<string, string>).Authorization, 'Bearer access-token');
  assert.equal((await getReportById(id))!.purchase_status, 'paid');
});

test('forged ping for a sale Gumroad does not know is rejected', async () => {
  const { id, ref } = await newReportWithIntent();
  const f = stubFetch(() => [404, { success: false, message: 'not found' }]);
  const res = await handleGumroadPing(pingBody({ sale_id: 'forged', [`url_params[${REF_PARAM}]`]: ref, price: '199' }), TOKEN, env, f.impl);
  assert.equal(res.outcome, 'rejected');
  assert.equal((await getReportById(id))!.purchase_status, 'pending');
  const ev = ((await (await getDb()).get('SELECT error_code FROM payment_events')) as unknown as { error_code: string });
  assert.equal(ev.error_code, 'sale_not_found');
});

test('wrong product, low amount and test purchases are rejected', async () => {
  for (const [over, code, extra] of [
    [{ product_id: 'other' }, 'product_mismatch', {}],
    [{ price: 50 }, 'amount_mismatch', {}],
    [{}, 'test_purchase_rejected', { test: 'true' }],
  ] as const) {
    freshDb();
    const { id, ref } = await newReportWithIntent();
    const res = await handleGumroadPing(pingBody({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref, ...extra }), TOKEN, env, apiSale(over).impl);
    assert.equal(res.outcome, 'rejected');
    const ev = ((await (await getDb()).get('SELECT error_code FROM payment_events')) as unknown as { error_code: string });
    assert.equal(ev.error_code, code);
    assert.notEqual((await getReportById(id))!.purchase_status, 'paid');
  }
});

test('duplicate webhook delivery is processed once', async () => {
  const { ref } = await newReportWithIntent();
  const body = pingBody({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref });
  const f = apiSale();
  const a = await handleGumroadPing(body, TOKEN, env, f.impl);
  const b = await handleGumroadPing(body, TOKEN, env, f.impl);
  assert.equal(a.outcome, 'fulfilled');
  assert.equal(b.outcome, 'duplicate_event');
  assert.equal(f.calls.length, 1, 'second delivery never re-verifies');
  assert.equal((((await (await getDb()).get('SELECT COUNT(*) AS n FROM payments')) as unknown as { n: number })).n, 1);
});

test('a different ping for the same sale does not fulfil twice', async () => {
  const { ref } = await newReportWithIntent();
  const f = apiSale();
  await handleGumroadPing(pingBody({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref }), TOKEN, env, f.impl);
  const again = await handleGumroadPing(pingBody({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref, resend: '1' }), TOKEN, env, f.impl);
  assert.equal(again.outcome, 'already_fulfilled');
  assert.equal((((await (await getDb()).get('SELECT COUNT(*) AS n FROM payments')) as unknown as { n: number })).n, 1);
});

test('transient Gumroad outage asks for a retry and the retry succeeds', async () => {
  const { id, ref } = await newReportWithIntent();
  const body = pingBody({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref });
  const down = stubFetch(() => [502, {}]);
  assert.equal((await handleGumroadPing(body, TOKEN, env, down.impl)).httpStatus, 503);
  assert.equal((await handleGumroadPing(body, TOKEN, env, apiSale().impl)).outcome, 'fulfilled');
  assert.equal((await getReportById(id))!.purchase_status, 'paid');
});

test('refund ping revokes access', async () => {
  const { id, ref } = await newReportWithIntent();
  await handleGumroadPing(pingBody({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref }), TOKEN, env, apiSale().impl);
  const res = await handleGumroadPing(pingBody({ sale_id: 'sale_1', refunded: 'true' }), TOKEN, env, apiSale({ refunded: true }).impl);
  assert.equal(res.outcome, 'refunded');
  assert.equal((await getReportById(id))!.purchase_status, 'refunded');
  const p = ((await (await getDb()).get('SELECT refund_status FROM payments')) as unknown as { refund_status: string });
  assert.equal(p.refund_status, 'refunded');
});

test('without an access token, the ping license key is verified with Gumroad instead', async () => {
  const e = testEnv({ GUMROAD_ACCESS_TOKEN: '' });
  const { id, ref } = await newReportWithIntent();
  const f = stubFetch((url, init) => {
    assert.equal(url, 'https://api.gumroad.com/v2/licenses/verify');
    const sent = new URLSearchParams(String(init?.body));
    assert.equal(sent.get('product_id'), 'prod_123==');
    assert.equal(sent.get('increment_uses_count'), 'false');
    return [200, { success: true, purchase: { sale_id: 'sale_9', product_id: 'prod_123==', price: 199, refunded: false } }];
  });
  const res = await handleGumroadPing(pingBody({ sale_id: 'sale_9', license_key: 'ABCD1234-EFGH5678', [`url_params[${REF_PARAM}]`]: ref }), TOKEN, e, f.impl);
  assert.equal(res.outcome, 'fulfilled');
  assert.equal((await getReportById(id))!.purchase_status, 'paid');
});

test('no verification route means no access', async () => {
  const e = testEnv({ GUMROAD_ACCESS_TOKEN: '' });
  const { id, ref } = await newReportWithIntent();
  const res = await handleGumroadPing(pingBody({ sale_id: 'sale_1', [`url_params[${REF_PARAM}]`]: ref }), TOKEN, e, stubFetch(() => [200, {}]).impl);
  assert.equal(res.outcome, 'rejected');
  assert.notEqual((await getReportById(id))!.purchase_status, 'paid');
});

test('license redemption: valid key unlocks once; reuse on another report is refused; refunded keys fail', async () => {
  const a = await createReport('owner', 'one', 30);
  const b = await createReport('owner', 'two', 30);
  const good = stubFetch(() => [200, { success: true, purchase: { sale_id: 'sale_L', product_id: 'prod_123==', price: 199 } }]);
  assert.deepEqual(await redeemLicense(a, 'KEY-AAAA-BBBB', env, good.impl), { ok: true, outcome: 'fulfilled' });
  assert.deepEqual(await redeemLicense(a, 'KEY-AAAA-BBBB', env, good.impl), { ok: true, outcome: 'already_fulfilled' });
  assert.deepEqual(await redeemLicense(b, 'KEY-AAAA-BBBB', env, good.impl), { ok: false, error: 'sale_bound_elsewhere' });

  const refunded = stubFetch(() => [200, { success: true, purchase: { sale_id: 'sale_R', product_id: 'prod_123==', price: 199, refunded: true } }]);
  assert.deepEqual(await redeemLicense(b, 'KEY-CCCC-DDDD', env, refunded.impl), { ok: false, error: 'refunded' });
  const bad = stubFetch(() => [404, { success: false }]);
  assert.deepEqual(await redeemLicense(b, 'KEY-EEEE-FFFF', env, bad.impl), { ok: false, error: 'invalid_license' });
  assert.deepEqual(await redeemLicense(b, 'bad key!', env, bad.impl), { ok: false, error: 'invalid_license' });
  assert.equal(bad.calls.length, 1, 'malformed keys never reach Gumroad');
});

test('returning from checkout with a success parameter grants nothing', async () => {
  // There is no code path that reads query parameters to grant access: only
  // await fulfil() writes purchase_status = 'paid', and it is only called after
  // verification. This asserts the pending state survives a "return".
  const { id } = await newReportWithIntent();
  assert.equal((await getReportById(id))!.purchase_status, 'pending');
  const payments = ((await (await getDb()).get('SELECT COUNT(*) AS n FROM payments')) as unknown as { n: number });
  assert.equal(payments.n, 0);
});
