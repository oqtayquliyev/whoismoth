import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv } from './helpers.ts';
import { checkAdmin, consumeLoginToken, createLoginToken, destroySession, getSessionUser, isAllowlisted, normalizeEmail, LOGIN_TOKEN_TTL_MS, SESSION_TTL_MS } from '../src/lib/auth/core.ts';
import { getDb } from '../src/lib/db.ts';
import { readEnv, EnvError, authConfigured } from '../src/lib/env.ts';

const ADMIN = 'oqtayquliyev4@gmail.com';
const allow = [ADMIN];
beforeEach(() => freshDb());

test('email normalization and allowlist matching', async () => {
  assert.equal(normalizeEmail('  OqtayQuliyev4@Gmail.com '), ADMIN);
  assert.equal(normalizeEmail('not-an-email'), null);
  assert.equal(normalizeEmail('a@b'), null);
  assert.equal(isAllowlisted(ADMIN, allow), true);
  assert.equal(isAllowlisted('someone@else.com', allow), false);
  assert.equal(isAllowlisted(null, allow), false);
});

test('login token is single use and opens a verified session', async () => {
  const token = await createLoginToken(ADMIN);
  const first = await consumeLoginToken(token);
  assert.ok(first);
  assert.equal(await consumeLoginToken(token), null, 'replay refused');
  assert.equal((await getSessionUser(first!.sessionToken))?.email, ADMIN);
  // Only hashes are stored.
  const stored = ((await (await getDb()).get('SELECT token_hash FROM login_tokens')) as unknown as { token_hash: string });
  assert.notEqual(stored.token_hash, token);
  const sess = ((await (await getDb()).get('SELECT id_hash FROM sessions')) as unknown as { id_hash: string });
  assert.notEqual(sess.id_hash, first!.sessionToken);
});

test('expired login tokens and sessions are rejected', async () => {
  const t0 = new Date('2026-10-01T00:00:00Z');
  const token = await createLoginToken(ADMIN, t0);
  assert.equal(await consumeLoginToken(token, new Date(t0.getTime() + LOGIN_TOKEN_TTL_MS + 1)), null);
  const ok = (await consumeLoginToken(await createLoginToken(ADMIN, t0), t0))!;
  assert.equal(await getSessionUser(ok.sessionToken, new Date(t0.getTime() + SESSION_TTL_MS + 1)), null);
});

test('admin gate: no session → 401, verified non-admin → 403, admin → ok', async () => {
  assert.deepEqual(await checkAdmin(null, allow), { ok: false, status: 401 });
  assert.deepEqual(await checkAdmin('forged-session-token-forged-session-token', allow), { ok: false, status: 401 });

  const outsider = (await consumeLoginToken(await createLoginToken('someone@else.com')))!;
  assert.deepEqual(await checkAdmin(outsider.sessionToken, allow), { ok: false, status: 403 });

  const admin = (await consumeLoginToken(await createLoginToken(ADMIN)))!;
  const res = await checkAdmin(admin.sessionToken, allow);
  assert.equal(res.ok, true);

  // Removing the email from the allowlist revokes access on the next request.
  assert.deepEqual(await checkAdmin(admin.sessionToken, []), { ok: false, status: 403 });

  await destroySession(admin.sessionToken);
  assert.deepEqual(await checkAdmin(admin.sessionToken, allow), { ok: false, status: 401 });
});

test('environment validation', async () => {
  assert.throws(() => readEnv({ NODE_ENV: 'test', APP_SECRET: 'short' } as NodeJS.ProcessEnv), EnvError);
  assert.throws(
    () => readEnv({ NODE_ENV: 'production', APP_URL: 'https://x.com', APP_SECRET: 'x'.repeat(40), AUTH_DEV_PRINT_LINKS: 'true' } as NodeJS.ProcessEnv),
    EnvError,
    'dev login links are refused in production',
  );
  assert.throws(() => readEnv({ NODE_ENV: 'production', APP_URL: 'http://x.com', APP_SECRET: 'x'.repeat(40) } as NodeJS.ProcessEnv), EnvError);
  // Without an email provider, auth is not configured, so /admin shows the setup screen.
  assert.equal(authConfigured(testEnv()), false);
  assert.equal(authConfigured(testEnv({ RESEND_API_KEY: 're_x', EMAIL_FROM: 'WhoIsMoth <a@b.co>' })), true);
});
