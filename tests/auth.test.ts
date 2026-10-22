import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv, stubFetch } from './helpers.ts';
import {
  registerWithEmail, verifyEmail, loginWithPassword, requestPasswordReset, resetPassword, createSession, getSessionUser,
  destroySession, signInWithGoogle, exchangeGoogleCode, hashPassword, verifyPassword, googleAuthUrl, pkcePair, passwordProblem, cleanName,
} from '../src/lib/auth.ts';
import { readEnv, EnvError } from '../src/lib/env.ts';

test('passwords are salted scrypt hashes and verify correctly', () => {
  const a = hashPassword('correct horse battery');
  const b = hashPassword('correct horse battery');
  assert.notEqual(a, b);
  assert.match(a, /^scrypt\$/);
  assert.equal(verifyPassword('correct horse battery', a), true);
  assert.equal(verifyPassword('wrong', a), false);
  assert.equal(verifyPassword('x', null), false);
});

test('email registration requires verification before login', async () => {
  const db = freshDb();
  const r = await registerWithEmail({ name: 'Ada', email: 'Ada@Example.com', password: 'correct horse battery' });
  assert.ok(r.ok && r.kind === 'created');
  assert.deepEqual(await loginWithPassword('ada@example.com', 'correct horse battery'), { ok: false, error: 'unverified' });
  if (!(r.ok && r.kind === 'created')) return;
  assert.equal(await verifyEmail(r.verifyToken), r.userId);
  assert.equal(await verifyEmail(r.verifyToken), null, 'token is single-use');
  const login = await loginWithPassword('ADA@example.com', 'correct horse battery');
  assert.deepEqual(login, { ok: true, userId: r.userId });
  assert.deepEqual(await loginWithPassword('ada@example.com', 'nope nope nope'), { ok: false, error: 'invalid' });
  assert.deepEqual(await loginWithPassword('nobody@example.com', 'nope nope nope'), { ok: false, error: 'invalid' });
  const stored = await db.get<{ token_hash: string }>('SELECT token_hash FROM email_tokens');
  assert.notEqual(stored?.token_hash, r.verifyToken, 'only hashes stored');
});

test('registering an existing email does not create a duplicate', async () => {
  freshDb();
  await registerWithEmail({ name: 'A', email: 'a@example.com', password: 'correct horse battery' });
  const again = await registerWithEmail({ name: 'B', email: 'a@example.com', password: 'another password' });
  assert.ok(again.ok && again.kind === 'exists');
});

test('validation errors', async () => {
  freshDb();
  assert.equal((await registerWithEmail({ name: '', email: 'a@example.com', password: 'correct horse battery' })).ok, false);
  assert.equal((await registerWithEmail({ name: 'A', email: 'nope', password: 'correct horse battery' })).ok, false);
  assert.equal((await registerWithEmail({ name: 'A', email: 'a@example.com', password: 'short' })).ok, false);
});

test('password reset: single use, verifies email, ends sessions', async () => {
  freshDb();
  const r = await registerWithEmail({ name: 'Bo', email: 'bo@example.com', password: 'correct horse battery' });
  assert.ok(r.ok && r.kind === 'created');
  if (!(r.ok && r.kind === 'created')) return;
  await verifyEmail(r.verifyToken);
  const session = await createSession(r.userId);
  assert.ok(await getSessionUser(session));
  assert.equal(await requestPasswordReset('ghost@example.com'), null);
  const reset = await requestPasswordReset('bo@example.com');
  assert.ok(reset);
  assert.equal((await resetPassword(reset!.token, 'brand new password')).ok, true);
  assert.equal((await resetPassword(reset!.token, 'another new password')).ok, false);
  assert.equal(await getSessionUser(session), null, 'old sessions revoked');
  assert.equal((await loginWithPassword('bo@example.com', 'brand new password')).ok, true);
});

test('sessions expire and can be destroyed', async () => {
  freshDb();
  const r = await registerWithEmail({ name: 'Cy', email: 'cy@example.com', password: 'correct horse battery' });
  if (!(r.ok && r.kind === 'created')) throw new Error();
  await verifyEmail(r.verifyToken);
  const s = await createSession(r.userId);
  assert.equal((await getSessionUser(s))?.id, r.userId);
  assert.equal(await getSessionUser(s, new Date(Date.now() + 31 * 86_400_000)), null);
  await destroySession(s);
  assert.equal(await getSessionUser(s), null);
  assert.equal(await getSessionUser('not a token'), null);
});

test('Google sign-in creates, then reuses, then links by verified email', async () => {
  const db = freshDb();
  const first = await signInWithGoogle({ sub: 'g-1', email: 'g@example.com', emailVerified: true, name: 'Gee' });
  assert.ok(first.ok && first.created);
  const again = await signInWithGoogle({ sub: 'g-1', email: 'g@example.com', emailVerified: true, name: 'Gee' });
  assert.ok(again.ok && !again.created && first.ok && again.userId === first.userId);

  const reg = await registerWithEmail({ name: 'Em', email: 'em@example.com', password: 'correct horse battery' });
  assert.ok(reg.ok);
  const linked = await signInWithGoogle({ sub: 'g-2', email: 'em@example.com', emailVerified: true, name: 'Em' });
  assert.ok(linked.ok && !linked.created && reg.ok && linked.userId === reg.userId);
  const u = await db.get<{ email_verified_at: string | null }>('SELECT email_verified_at FROM users WHERE id = ?', [reg.userId]);
  assert.ok(u?.email_verified_at, 'linking via Google verifies the email');
  assert.equal(Number((await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM users'))?.n), 2);

  const unverified = await signInWithGoogle({ sub: 'g-3', email: 'em@example.com', emailVerified: false, name: 'X' });
  assert.deepEqual(unverified, { ok: false, error: 'unverified_email' });
});

test('Google code exchange validates issuer, audience and expiry', async () => {
  const e = testEnv();
  const jwt = (claims: object) => `x.${Buffer.from(JSON.stringify(claims)).toString('base64url')}.y`;
  const good = { iss: 'https://accounts.google.com', aud: e.google!.clientId, exp: Math.floor(Date.now() / 1000) + 600, sub: '123', email: 'A@b.com', email_verified: true, name: 'A' };
  const ok = await exchangeGoogleCode(e, 'code', 'verifier', stubFetch(() => [200, { id_token: jwt(good) }]).impl);
  assert.deepEqual(ok, { sub: '123', email: 'a@b.com', emailVerified: true, name: 'A' });
  assert.equal(await exchangeGoogleCode(e, 'c', 'v', stubFetch(() => [200, { id_token: jwt({ ...good, aud: 'other' }) }]).impl), null);
  assert.equal(await exchangeGoogleCode(e, 'c', 'v', stubFetch(() => [200, { id_token: jwt({ ...good, iss: 'evil' }) }]).impl), null);
  assert.equal(await exchangeGoogleCode(e, 'c', 'v', stubFetch(() => [200, { id_token: jwt({ ...good, exp: 1 }) }]).impl), null);
  assert.equal(await exchangeGoogleCode(e, 'c', 'v', stubFetch(() => [400, {}]).impl), null);
  const { challenge } = pkcePair();
  const url = new URL(googleAuthUrl(e, 'state123', challenge));
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('redirect_uri'), 'http://localhost:3000/api/auth/google/callback');
});

test('env validation refuses unsafe settings', () => {
  assert.throws(() => readEnv({ NODE_ENV: 'production', APP_URL: 'http://x.com', APP_SECRET: 'x'.repeat(40) } as unknown as NodeJS.ProcessEnv), EnvError);
  assert.throws(() => readEnv({ APP_SECRET: 'short' } as unknown as NodeJS.ProcessEnv), EnvError);
  assert.throws(() => readEnv({ APP_SECRET: 'x'.repeat(40), NODE_ENV: 'production', APP_URL: 'https://x.com', AUTH_DEV_PRINT_EMAILS: 'true' } as unknown as NodeJS.ProcessEnv), EnvError);
  assert.throws(() => readEnv({ APP_SECRET: 'x'.repeat(40), REWARD_MIN_CENTS: '50' } as unknown as NodeJS.ProcessEnv), EnvError);
});

test('password and name limits are enforced on the server', () => {
  assert.ok(passwordProblem('x'.repeat(201)));
  assert.ok(passwordProblem('short'));
  assert.equal(passwordProblem('x'.repeat(200)), null);
  assert.equal(cleanName('a'.repeat(61)), null);
});
