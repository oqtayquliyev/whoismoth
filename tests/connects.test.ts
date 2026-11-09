import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser } from './helpers.ts';
import { connectsFor, cycleFor, monthStart, nextReset, MONTHLY_CONNECTS } from '../src/lib/connects.ts';

test('connects: month window and a fresh professional has the full monthly allowance', async () => {
  freshDb();
  testEnv();
  const now = new Date('2026-11-09T10:00:00.000Z');
  assert.equal(monthStart(now), '2026-11-01T00:00:00.000Z');
  assert.equal(nextReset(now), '2026-12-01T00:00:00.000Z');
  // Cycles run from the sign-up day: registered on the 20th, so on 9 Nov the cycle is 20 Oct → 20 Nov.
  assert.deepEqual(cycleFor('2026-03-20T08:00:00.000Z', now), { start: '2026-10-20T00:00:00.000Z', end: '2026-11-20T00:00:00.000Z' });
  // Signed up on the 31st: shorter months use their last day.
  assert.equal(cycleFor('2026-01-31T08:00:00.000Z', new Date('2026-03-05T00:00:00.000Z')).start, '2026-02-28T00:00:00.000Z');
  const id = await makeUser('Connect Tester');
  const c = await connectsFor(id, now);
  assert.equal(c.total, MONTHLY_CONNECTS);
  assert.equal(c.used, 0);
  assert.equal(c.left, 60);
});
