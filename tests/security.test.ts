import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb } from './helpers.ts';
import { hitRateLimit } from '../src/lib/ratelimit.ts';
import { audit } from '../src/lib/audit.ts';
import { keyedHash } from '../src/lib/crypto.ts';

test('rate limiter blocks after the limit within a window', async () => {
  freshDb();
  const now = 1_700_000_000_000;
  for (let i = 0; i < 3; i++) assert.equal((await hitRateLimit('k', 3, 60, now)).allowed, true);
  assert.equal((await hitRateLimit('k', 3, 60, now)).allowed, false);
  assert.equal((await hitRateLimit('k', 3, 60, now + 61_000)).allowed, true);
});

test('audit log drops secret-looking keys', async () => {
  const db = freshDb();
  await audit('x', null, { userId: 'u1', password: 'p', sessionToken: 't', apiSecret: 's' });
  const row = await db.get<{ metadata_json: string }>('SELECT metadata_json FROM audit_events');
  assert.deepEqual(JSON.parse(row!.metadata_json), { userId: 'u1' });
});

test('keyed hash is stable and not the input', () => {
  assert.equal(keyedHash('1.2.3.4'), keyedHash('1.2.3.4'));
  assert.notEqual(keyedHash('1.2.3.4'), '1.2.3.4');
});
