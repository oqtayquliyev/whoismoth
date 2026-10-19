import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb } from './helpers.ts';
import { hitRateLimit } from '../src/lib/ratelimit.ts';
import { audit } from '../src/lib/audit.ts';
import { getDb } from '../src/lib/db.ts';
import { keyedHash } from '../src/lib/crypto.ts';

beforeEach(() => freshDb());

test('rate limiter allows up to the limit per window, then refuses', async () => {
  const t = Date.UTC(2026, 9, 1, 10, 0, 5);
  for (let i = 0; i < 3; i++) assert.equal((await hitRateLimit('k', 3, 3600, t)).allowed, true);
  const blocked = await hitRateLimit('k', 3, 3600, t);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfterSeconds > 0);
  assert.equal((await hitRateLimit('other', 3, 3600, t)).allowed, true, 'buckets are independent');
  assert.equal((await hitRateLimit('k', 3, 3600, t + 3600_000)).allowed, true, 'new window resets');
});

test('audit metadata drops secret-looking keys', async () => {
  await audit('settings.update', 'admin-1', { field: 'maxResults', sessionToken: 'abc', licenseKey: 'x', webhook_secret: 'y' });
  const row = ((await (await getDb()).get('SELECT metadata_json FROM admin_audit_events')) as unknown as { metadata_json: string });
  assert.deepEqual(JSON.parse(row.metadata_json), { field: 'maxResults' });
});

test('keyed hashes are stable and do not reveal input', async () => {
  assert.equal(keyedHash('203.0.113.7'), keyedHash('203.0.113.7'));
  assert.equal(keyedHash('203.0.113.7').includes('203'), false);
});
