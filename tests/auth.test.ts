import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv } from './helpers.ts';
import { checkAdmin, consumeLoginToken, createLoginToken, destroySession, getSessionUser, isAllowlisted, normalizeEmail, LOGIN_TOKEN_TTL_MS, SESSION_TTL_MS } from '../src/lib/auth/core.ts';
import { getDb } from '../src/lib/db.ts';
import { readEnv, EnvError, authConfigured } from '../src/lib/env.ts';

const ADMIN = 'oqtayquliyev4@gmail.com';
const allow = [ADMIN];
beforeEach(() => freshDb());

test('email normalization and allowlist matching', () => {
  assert.equal(normalizeEmail('  OqtayQuliyev4@Gmail.com '), ADMIN);
  assert.equal(normalizeEmail('not-an-email'), null);
  assert.equal(normalizeEmail('a@b'), null);
  assert.equal(isAllowlisted(ADMIN, allow), true);
  assert.equal(isAllowlisted('someone@else.com', allow), false);
  assert.equal(isAllowlisted(null, allow), false);
});

test('login token is single use and opens a verified session', () => {
  const token = createLoginToken(ADMIN);
  const first = consumeLoginToken(token);
  assert.ok(first);
  assert.equal(consumeLoginToken(token), null, 'replay refused');
  assert.equal(getSessionUser(first!.sessionToken)?.email, ADMIN);
  // Only hashes are stored.
  const stored = getDb().prepare('SELECT token_hash FROM login_tokens').get() as { token_hash: string };
  assert.notEqual(stored.token_hash, token);
  const sess = getDb().prepare('SELECT id_hash FROM sessions').get() as { id_hash: string };
  assert.notEqual(sess.id_hash, first!.sessionToken);
});

test('expired login tokens and sessions are rejected', () => {
  const t0 = new Date('2026-10-01T00:00:00Z');
  const token = createLoginToken(ADMIN, t0);
  assert.equal(consumeLoginToken(token, new Date(t0.getTime() + LOGIN_TOKEN_TTL_MS + 1)), null);
  const ok = consumeLoginToken(createLoginToken(ADMIN, t0), t0)!;
  assert.equal(getSessionUser(ok.sessionToken, new Date(t0.getTime() + SESSION_TTL_MS + 1)), null);
});

test('admin gate: no session → 401, verified non-admin → 403, admin → ok', () => {
  assert.deepEqual(checkAdmin(null, allow), { ok: false, status: 401 });
  assert.deepEqual(checkAdmin('forged-session-token-forged-session-token', allow), { ok: false, status: 401 });

  const outsider = consumeLoginToken(createLoginToken('someone@else.com'))!;
  assert.deepEqual(checkAdmin(outsider.sessionToken, allow), { ok: false, status: 403 });

  const admin = consumeLoginToken(createLoginToken(ADMIN))!;
  const res = checkAdmin(admin.sessionToken, allow);
  assert.equal(res.ok, true);

  // Removing the email from the allowlist revokes access on the next request.
  assert.deepEqual(checkAdmin(admin.sessionToken, []), { ok: false, status: 403 });

  destroySession(admin.sessionToken);
  assert.deepEqual(checkAdmin(admin.sessionToken, allow), { ok: false, status: 401 });
});

test('environment validation', () => {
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
