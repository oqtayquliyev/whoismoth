import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser, tableInput, goodTake, stubFetch } from './helpers.ts';
import { createTable, claimSeat, getProduct, seatsFor } from '../src/lib/tables.ts';
import { saveTake, decideTake, balances } from '../src/lib/takes.ts';
import { startFunding, handleGumroadPing, simulatePayment, REF_PARAM } from '../src/lib/payments.ts';
import { savePricing, getPricing } from '../src/lib/settings.ts';
import { adjustSplit, cancelAndRefund, creditBalance } from '../src/lib/settlement.ts';
import { depositFor, evenSplit, splitBudget, checkoutFor, coveredRewards, DEFAULT_RULES } from '../src/lib/budget.ts';
import { getDb } from '../src/lib/db.ts';

const TOKEN = 'webhook-token-0123456789abcdef';
const TIERS = [
  { dollars: '25', url: 'https://seller.gumroad.com/l/table-25', productId: 'tier25' },
  { dollars: '50', url: 'https://seller.gumroad.com/l/table-50', productId: 'tier50' },
  { dollars: '100', url: 'https://seller.gumroad.com/l/table-100', productId: 'tier100' },
  { dollars: '500', url: 'https://seller.gumroad.com/l/table-500', productId: 'tier500' },
];

async function rules() {
  const r = await savePricing('admin', { tiers: TIERS, customUrl: 'https://seller.gumroad.com/l/table-custom', customProductId: 'custom1', depositAboveDollars: 250, depositPercent: 20, maxSeats: 5, adminTestPurchases: true });
  assert.ok(r.ok, !r.ok ? r.error : '');
}

const seats = (n: number, cents: number) => Array.from({ length: n }, (_, i) => ({ role: (['analyst', 'copywriter', 'designer', 'human', 'user'] as const)[i], rewardCents: cents }));

test('budget maths: fee inside the budget, even split, deposit, coverage, checkout product', () => {
  assert.deepEqual(splitBudget(5000, 10), { feeCents: 500, poolCents: 4500 });
  assert.deepEqual(evenSplit(4500, 3), [1500, 1500, 1500]);
  assert.deepEqual(evenSplit(4500, 4), [1200, 1100, 1100, 1100]);
  assert.equal(evenSplit(4550, 3).reduce((a, b) => a + b, 0), 4550);
  const r = { ...DEFAULT_RULES, tiers: [{ cents: 10000, url: 'https://x.gumroad.com/l/a', productId: 'a' }], custom: { url: 'https://x.gumroad.com/l/c', productId: 'c' } };
  assert.equal(depositFor(20000, r), 0, 'small budgets are paid in full');
  assert.equal(depositFor(50000, r), 10000, 'big budgets: a deposit near 20%, on a fixed tier when one is close');
  assert.equal(depositFor(100000, { ...r, tiers: [] }), 20000);
  assert.equal(coveredRewards(10000, 50000, 45000), 9000);
  assert.deepEqual(checkoutFor(10000, r), { url: 'https://x.gumroad.com/l/a', productId: 'a', fixed: true });
  assert.equal(checkoutFor(12300, r)?.fixed, false, 'other amounts go to the custom product');
  assert.equal(checkoutFor(1000, r), null, 'nothing under $25');
});

test('pricing settings are validated', async () => {
  freshDb();
  testEnv();
  assert.equal((await savePricing('a', { tiers: [{ dollars: '10', url: 'https://s.gumroad.com/l/x', productId: 'p1x1' }], customUrl: '', customProductId: '', depositAboveDollars: 0, depositPercent: 20, maxSeats: 5, adminTestPurchases: false })).ok, false, 'tiers start at $25');
  assert.equal((await savePricing('a', { tiers: [{ dollars: '30', url: 'https://evil.example.com/x', productId: 'p1x1' }], customUrl: '', customProductId: '', depositAboveDollars: 0, depositPercent: 20, maxSeats: 5, adminTestPurchases: false })).ok, false, 'Gumroad links only');
  assert.equal((await savePricing('a', { tiers: [], customUrl: '', customProductId: '', depositAboveDollars: 0, depositPercent: 20, maxSeats: 20, adminTestPurchases: false })).ok, false, 'seat limit capped');
  await rules();
  const p = await getPricing();
  assert.equal(p.tiers.length, 4);
  assert.equal(p.custom?.productId, 'custom1');
});

test('a fixed tier opens the table through its own Gumroad product', async () => {
  freshDb();
  const e = testEnv();
  await rules();
  const owner = await makeUser();
  const t = await createTable(owner, tableInput({ budgetCents: 5000, testScope: '', seats: seats(3, 1500) }), e);
  assert.ok(t.ok);
  const s = await startFunding(t.id, owner, e);
  assert.ok(s.ok && s.fixed && s.kind === 'full' && s.amountCents === 5000);
  const url = new URL(s.ok ? s.url : '');
  assert.equal(url.pathname, '/l/table-50');
  assert.equal(url.searchParams.get('price'), null, 'fixed products need no amount');
  const ref = url.searchParams.get(REF_PARAM)!;
  const sale = { success: true, sale: { id: 'sale_t50', product_id: 'tier50', price: 5000, refunded: false, test: false } };
  const r = await handleGumroadPing(new URLSearchParams({ sale_id: 'sale_t50', [`url_params[${REF_PARAM}]`]: ref }).toString(), TOKEN, e, stubFetch(() => [200, sale]).impl);
  assert.equal(r.outcome, 'funded');
  const p = (await getProduct(t.id))!;
  assert.equal(p.status, 'open');
  assert.equal(p.paid_cents, 5000);
});

test('big budget: deposit opens the table, approvals wait for the balance, the balance releases them', async () => {
  freshDb();
  const e = testEnv();
  await rules();
  const owner = await makeUser();
  const judge = await makeUser();
  // $500 budget: $450 for five seats of $90, deposit $100 (a fixed tier near 20%).
  const t = await createTable(owner, tableInput({ budgetCents: 50000, seats: seats(5, 9000), testScope: '' }), e);
  assert.ok(t.ok);
  const p0 = (await getProduct(t.id))!;
  assert.equal(p0.deposit_cents, 10000);
  const dep = await startFunding(t.id, owner, e);
  assert.ok(dep.ok && dep.kind === 'deposit' && dep.amountCents === 10000 && dep.fixed);
  const ref = new URL(dep.ok ? dep.url : '').searchParams.get(REF_PARAM)!;
  const sale = (id: string, product: string, price: number) => ({ success: true, sale: { id, product_id: product, price, refunded: false, test: false } });
  assert.equal((await handleGumroadPing(new URLSearchParams({ sale_id: 'dep1', [`url_params[${REF_PARAM}]`]: ref }).toString(), TOKEN, e, stubFetch(() => [200, sale('dep1', 'tier100', 10000)]).impl)).outcome, 'funded');
  assert.equal((await getProduct(t.id))!.status, 'open');

  // Deposit covers $90 of rewards (10000 x 45000 / 50000): the first approval is credited, the second waits.
  const ids = ((await seatsFor([t.id])).get(t.id) ?? []).map((s) => s.id);
  const judge2 = await makeUser();
  // Seats above $50 need a role badge; give both reviewers one.
  const db0 = await getDb();
  for (const [j, role] of [[judge, 'analyst'], [judge2, 'copywriter']]) await db0.run('INSERT INTO role_badges (user_id, role, earned_at) VALUES (?, ?, ?)', [j, role, new Date().toISOString()]);
  for (const [j, s] of [[judge, ids[0]], [judge2, ids[1]]] as const) {
    assert.equal((await claimSeat(j, s, false, new Date(), true)).ok, true);
    assert.equal((await saveTake(j, s, { ...goodTake, fixes: `${goodTake.fixes}\n4. Unique ${s}` }, true)).ok, true);
    assert.equal((await decideTake(owner, s, { kind: 'approve' })).ok, true);
  }
  assert.equal((await balances(judge)).clearingCents, 9000);
  assert.equal((await balances(judge2)).clearingCents, 0, 'waits for the balance');
  const db = await getDb();
  assert.equal((await db.get<{ reward_pending: number }>('SELECT reward_pending FROM seats WHERE id = ?', [ids[1]]))!.reward_pending, 9000);

  // The balance: $400 through the custom product.
  const bal = await startFunding(t.id, owner, e);
  assert.ok(bal.ok && bal.kind === 'balance' && bal.amountCents === 40000 && !bal.fixed);
  const ref2 = new URL(bal.ok ? bal.url : '').searchParams.get(REF_PARAM)!;
  assert.equal((await handleGumroadPing(new URLSearchParams({ sale_id: 'bal1', [`url_params[${REF_PARAM}]`]: ref2 }).toString(), TOKEN, e, stubFetch(() => [200, sale('bal1', 'custom1', 40000)]).impl)).outcome, 'funded');
  assert.equal((await balances(judge2)).clearingCents, 9000, 'released once the balance is paid');
  assert.equal((await getProduct(t.id))!.paid_cents, 50000);
  const none = await startFunding(t.id, owner, e);
  assert.deepEqual(none, { ok: false, error: 'nothing_due' });
});

test('admin test payments: simulated only on own or sandbox tables; Gumroad test purchases accepted on admin orders', async () => {
  const db = freshDb();
  const e = testEnv({ ADMIN_EMAILS: 'admin@example.com' });
  await rules();
  const admin = await makeUser();
  const client = await makeUser();
  const real = await createTable(client, tableInput({ budgetCents: 5000, testScope: '', seats: seats(3, 1500) }), e);
  assert.ok(real.ok);
  assert.equal((await simulatePayment(admin, real.id)).ok, false, 'never on a real client table');
  const own = await createTable(admin, tableInput({ name: 'Mine', url: 'mine.example.com', budgetCents: 5000, testScope: '', seats: seats(3, 1500) }), e);
  assert.ok(own.ok);
  const sim = await simulatePayment(admin, own.id);
  assert.ok(sim.ok && sim.amountCents === 5000);
  assert.equal((await getProduct(own.id))!.status, 'open');
  const order = await db.get<{ verification_method: string; is_test: number }>("SELECT verification_method, is_test FROM orders WHERE product_id = ? AND status = 'paid'", [own.id]);
  assert.deepEqual({ ...order }, { verification_method: 'admin_simulated', is_test: 1 });

  // A Gumroad test purchase (the seller buying their own product) funds an order an admin started, and only that.
  const lab = await createTable(admin, tableInput({ name: 'Lab', url: 'lab.example.com', budgetCents: 10000, testScope: '', seats: seats(3, 3000) }), e);
  assert.ok(lab.ok);
  const s = await startFunding(lab.id, admin, e, new Date(), { isAdmin: true });
  const ref = new URL(s.ok ? s.url : '').searchParams.get(REF_PARAM)!;
  const testSale = { success: true, sale: { id: 'tst1', product_id: 'tier100', price: 10000, refunded: false, test: true } };
  assert.equal((await handleGumroadPing(new URLSearchParams({ sale_id: 'tst1', test: 'true', [`url_params[${REF_PARAM}]`]: ref }).toString(), TOKEN, e, stubFetch(() => [200, testSale]).impl)).outcome, 'funded');
  const c = await createTable(client, tableInput({ name: 'Client 2', url: 'c2.example.com', budgetCents: 10000, testScope: '', seats: seats(3, 3000) }), e);
  assert.ok(c.ok);
  const s2 = await startFunding(c.id, client, e);
  const ref2 = new URL(s2.ok ? s2.url : '').searchParams.get(REF_PARAM)!;
  const testSale2 = { success: true, sale: { id: 'tst2', product_id: 'tier100', price: 10000, refunded: false, test: true } };
  assert.equal((await handleGumroadPing(new URLSearchParams({ sale_id: 'tst2', test: 'true', [`url_params[${REF_PARAM}]`]: ref2 }).toString(), TOKEN, e, stubFetch(() => [200, testSale2]).impl)).outcome, 'rejected');
});

test('the client re-splits and raises the budget; committed seats can only go up', async () => {
  freshDb();
  const e = testEnv();
  await rules();
  const owner = await makeUser();
  const judge = await makeUser();
  const t = await createTable(owner, tableInput({ budgetCents: 10000, testScope: '', seats: seats(3, 3000) }), e);
  assert.ok(t.ok);
  await simulatePaymentAsOwner(t.id);
  const ids = ((await seatsFor([t.id])).get(t.id) ?? []).map((s) => s.id);
  assert.equal((await claimSeat(judge, ids[0], false, new Date(), true)).ok, true);
  const min = e.rewards.minCents;
  // Same $100 budget, money moved between the open seats.
  assert.equal((await adjustSplit(owner, t.id, { budgetCents: 10000, seats: [{ seatId: ids[0], cents: 3000 }, { seatId: ids[1], cents: 4000 }, { seatId: ids[2], cents: 2000 }] }, min, 10)).ok, true);
  // Lowering the seat someone accepted is refused.
  const low = await adjustSplit(owner, t.id, { budgetCents: 10000, seats: [{ seatId: ids[0], cents: 2000 }, { seatId: ids[1], cents: 4000 }, { seatId: ids[2], cents: 3000 }] }, min, 10);
  assert.equal(low.ok, false);
  // Raising the budget to $150 adds a $50 balance.
  const up = await adjustSplit(owner, t.id, { budgetCents: 15000, seats: [{ seatId: ids[0], cents: 6000 }, { seatId: ids[1], cents: 4500 }, { seatId: ids[2], cents: 3000 }] }, min, 10);
  assert.ok(up.ok && up.dueCents === 5000);
  assert.equal((await adjustSplit(owner, t.id, { budgetCents: 15500, seats: [{ seatId: ids[0], cents: 6000 }, { seatId: ids[1], cents: 4950 }, { seatId: ids[2], cents: 3000 }] }, min, 10)).ok, true, 'a $55 balance is fine');
  const p = (await getProduct(t.id))!;
  assert.equal(p.budget_cents, 15500);
  assert.equal(p.reward_pool_cents, 13950);
});

test('nobody hired: cancel gives everything back as credit and opens a refund request', async () => {
  const db = freshDb();
  const e = testEnv();
  await rules();
  const owner = await makeUser();
  const t = await createTable(owner, tableInput({ budgetCents: 5000, testScope: '', seats: seats(3, 1500) }), e);
  assert.ok(t.ok);
  await simulatePaymentAsOwner(t.id);
  const r = await cancelAndRefund(owner, t.id);
  assert.ok(r.ok && r.refundCents === 5000);
  assert.equal(await creditBalance(owner), 5000);
  assert.equal((await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM refund_requests WHERE status = 'open'"))!.n, 1);
  assert.equal((await getProduct(t.id))!.status, 'closed');
  assert.equal((await cancelAndRefund(owner, t.id)).ok, false, 'only once');
});

async function simulatePaymentAsOwner(productId: string) {
  const db = await getDb();
  await db.run("UPDATE products SET paid_cents = budget_cents, status = 'open', funded_at = ? WHERE id = ?", [new Date().toISOString(), productId]);
}

test('admin test lab: sandbox runs the whole flow and never leaks into public lists', async () => {
  freshDb();
  const e = testEnv();
  await rules();
  const admin = await makeUser();
  const { labRunAll, labState, labStep, labReset } = await import('../src/lib/lab.ts');
  const { listTables } = await import('../src/lib/tables.ts');
  const { listPros } = await import('../src/lib/pros.ts');
  const big = await labRunAll(admin, { owner: 'sandbox', budgetCents: 50000, roles: ['analyst', 'copywriter', 'designer', 'developer', 'user'] });
  assert.ok(big.ok, big.lines.join('\n'));
  assert.match(big.lines.join('\n'), /deposit payment/);
  assert.match(big.lines.join('\n'), /balance payment/);
  const st = await labState(admin);
  assert.equal(st.tables.length, 1);
  assert.equal(st.tables[0].paid_cents, 50000);
  assert.ok(st.tables[0].seats.every((s) => s.status === 'approved' && !s.reward_pending));
  assert.equal((await listTables({ status: ['open', 'closed', 'awaiting_funding'] })).length, 0, 'sandbox tables are not listed');
  assert.equal((await listPros()).length, 0, 'sandbox pros are not in the directory');
  // Nobody hired: cancel and refund.
  const small = await labRunAll(admin, { owner: 'me', budgetCents: 5000, roles: ['analyst', 'designer', 'human'] });
  assert.ok(small.ok);
  const { labCreateTable } = await import('../src/lib/lab.ts');
  const c = await labCreateTable(admin, { owner: 'sandbox', budgetCents: 10000, roles: ['analyst', 'designer', 'human'] });
  assert.ok(c.ok);
  assert.equal((await labStep(admin, c.id, 'pay')).ok, true);
  const cancel = await labStep(admin, c.id, 'cancel');
  assert.ok(cancel.ok, cancel.message);
  assert.ok((await labReset(admin)) >= 3);
  assert.equal((await labState(admin)).users.length, 0);
  void e;
});
