import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HERO_SCENARIOS, COUNTRY_OF } from '../src/lib/people.ts';
import { ROLE_ORDER, ROLE_KEYS, inWorkingOrder } from '../src/lib/roles.ts';

test('every role has a working-order rank, and the order runs plan to user review', () => {
  for (const r of ROLE_KEYS) assert.ok(ROLE_ORDER[r], r);
  assert.ok(ROLE_ORDER.analyst.rank < ROLE_ORDER.designer.rank);
  assert.ok(ROLE_ORDER.designer.rank < ROLE_ORDER.developer.rank);
  assert.ok(ROLE_ORDER.developer.rank < ROLE_ORDER.tester.rank, 'testing comes after building');
  assert.ok(ROLE_ORDER.tester.rank < ROLE_ORDER.user.rank, 'final user review is last');
});

test('landing scenarios list 3 to 5 seats in working order with different prices', () => {
  const totals = new Set<number>();
  for (const s of HERO_SCENARIOS) {
    assert.ok(s.seats.length >= 3 && s.seats.length <= 5);
    assert.deepEqual(inWorkingOrder(s.seats).map((x) => x.name), s.seats.map((x) => x.name), `${s.product} is in working order`);
    totals.add(s.seats.reduce((a, x) => a + x.cents, 0));
    for (const x of s.seats) assert.equal(COUNTRY_OF[x.name], x.country, `${x.name} country matches`);
  }
  assert.equal(totals.size, HERO_SCENARIOS.length, 'each scenario has its own total');
});
