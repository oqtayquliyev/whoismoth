import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, makeUser } from './helpers.ts';
import { connectsFor, monthStart, nextReset, MONTHLY_CONNECTS } from '../src/lib/connects.ts';

test('connects: month window and a fresh professional has the full monthly allowance', async () => {
  freshDb();
  testEnv();
  const now = new Date('2026-11-09T10:00:00.000Z');
  assert.equal(monthStart(now), '2026-11-01T00:00:00.000Z');
  assert.equal(nextReset(now), '2026-12-01T00:00:00.000Z');
  const id = await makeUser('Connect Tester');
  const c = await connectsFor(id, now);
  assert.equal(c.total, MONTHLY_CONNECTS);
  assert.equal(c.used, 0);
  assert.equal(c.left, 60);
});
