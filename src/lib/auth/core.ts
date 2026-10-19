// Passwordless email sign-in for administrators.
//
// * A one-time link proves control of the email address (verified identity).
// * Tokens and session IDs are 256-bit random values; only their SHA-256
//   hashes are stored. Raw values exist only in the email / the cookie.
// * Authorization is separate from authentication: every admin request
//   re-checks the signed-in email against ADMIN_EMAILS on the server.
import { getDb, nowIso } from '../db.ts';
import { randomId, sha256 } from '../crypto.ts';

export const LOGIN_TOKEN_TTL_MS = 15 * 60_000;
export const SESSION_TTL_MS = 12 * 60 * 60_000;
const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,24}$/;
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{30,64}$/;

export function normalizeEmail(input: unknown): string | null {
  if (typeof input !== 'string') return null;
  const e = input.trim().toLowerCase();
  if (e.length > 254 || !EMAIL_PATTERN.test(e)) return null;
  return e;
}

export function isAllowlisted(email: string | null | undefined, allowlist: string[]): boolean {
  if (!email) return false;
  return allowlist.includes(email.trim().toLowerCase());
}

/** Creates a single-use login token. Returns the raw token for the email link. */
export async function createLoginToken(email: string, now = new Date()): Promise<string> {
  const token = randomId(32);
  const db = await getDb();
  await db.run('INSERT INTO login_tokens (token_hash, email, created_at, expires_at) VALUES (?, ?, ?, ?)', [
    sha256(token),
    email,
    nowIso(now),
    nowIso(new Date(now.getTime() + LOGIN_TOKEN_TTL_MS)),
  ]);
  return token;
}

export interface SessionUser {
  id: string;
  email: string;
}

/** Consumes a login token exactly once and opens a session. Returns the raw session token. */
export async function consumeLoginToken(token: unknown, now = new Date()): Promise<{ sessionToken: string; user: SessionUser } | null> {
  if (typeof token !== 'string' || !TOKEN_PATTERN.test(token)) return null;
  return (await getDb()).tx(async (db) => {
    // Atomic claim: only one request can flip used_at from NULL.
    const claimed = await db.get<{ email: string }>(
      'UPDATE login_tokens SET used_at = ? WHERE token_hash = ? AND used_at IS NULL AND expires_at > ? RETURNING email',
      [nowIso(now), sha256(token), nowIso(now)],
    );
    if (!claimed) return null;

    let user = await db.get<SessionUser>('SELECT id, email FROM users WHERE email = ?', [claimed.email]);
    if (!user) {
      user = { id: randomId(), email: claimed.email };
      await db.run(
        `INSERT INTO users (id, auth_provider, auth_provider_id, email, email_verified_at, created_at)
         VALUES (?, 'email_magic_link', ?, ?, ?, ?)`,
        [user.id, claimed.email, claimed.email, nowIso(now), nowIso(now)],
      );
    } else {
      await db.run('UPDATE users SET email_verified_at = ? WHERE id = ?', [nowIso(now), user.id]);
    }

    const sessionToken = randomId(32);
    await db.run('INSERT INTO sessions (id_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)', [
      sha256(sessionToken),
      user.id,
      nowIso(now),
      nowIso(new Date(now.getTime() + SESSION_TTL_MS)),
    ]);
    return { sessionToken, user: { id: user.id, email: user.email } };
  });
}

export async function getSessionUser(sessionToken: string | null | undefined, now = new Date()): Promise<SessionUser | null> {
  if (!sessionToken || !TOKEN_PATTERN.test(sessionToken)) return null;
  const db = await getDb();
  const row = await db.get<SessionUser>(
    `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.id_hash = ? AND s.expires_at > ? AND u.email_verified_at IS NOT NULL`,
    [sha256(sessionToken), nowIso(now)],
  );
  return row ?? null;
}

export async function destroySession(sessionToken: string | null | undefined): Promise<void> {
  if (!sessionToken) return;
  const db = await getDb();
  await db.run('DELETE FROM sessions WHERE id_hash = ?', [sha256(sessionToken)]);
}

export type AdminCheck = { ok: true; user: SessionUser } | { ok: false; status: 401 | 403 };

/** The single server-side gate for every admin page and admin API. */
export async function checkAdmin(sessionToken: string | null | undefined, allowlist: string[], now = new Date()): Promise<AdminCheck> {
  const user = await getSessionUser(sessionToken, now);
  if (!user) return { ok: false, status: 401 };
  if (!isAllowlisted(user.email, allowlist)) return { ok: false, status: 403 };
  return { ok: true, user };
}

export async function purgeExpiredAuth(now = new Date()): Promise<void> {
  const db = await getDb();
  await db.run('DELETE FROM sessions WHERE expires_at <= ?', [nowIso(now)]);
  await db.run('DELETE FROM login_tokens WHERE expires_at <= ?', [nowIso(new Date(now.getTime() - 86_400_000))]);
}
