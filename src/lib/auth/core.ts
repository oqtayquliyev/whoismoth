// Passwordless email sign-in for administrators.
//
// * A one-time link proves control of the email address (verified identity).
// * Tokens and session IDs are 256-bit random values; only their SHA-256
//   hashes are stored. Raw values exist only in the email / the cookie.
// * Authorization is separate from authentication: every admin request
//   re-checks the signed-in email against ADMIN_EMAILS on the server.
import { getDb, nowIso, transaction } from '../db.ts';
import { randomId, sha256 } from '../crypto.ts';

export const LOGIN_TOKEN_TTL_MS = 15 * 60_000;
export const SESSION_TTL_MS = 12 * 60 * 60_000;
const EMAIL_PATTERN = /^[^\s@<>()[\]\\,;:"]{1,64}@[a-z0-9.-]{1,253}\.[a-z]{2,24}$/;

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
export function createLoginToken(email: string, now = new Date()): string {
  const token = randomId(32);
  getDb()
    .prepare('INSERT INTO login_tokens (token_hash, email, created_at, expires_at) VALUES (?, ?, ?, ?)')
    .run(sha256(token), email, nowIso(now), nowIso(new Date(now.getTime() + LOGIN_TOKEN_TTL_MS)));
  return token;
}

export interface SessionUser {
  id: string;
  email: string;
}

/** Consumes a login token exactly once and opens a session. Returns the raw session token. */
export function consumeLoginToken(token: unknown, now = new Date()): { sessionToken: string; user: SessionUser } | null {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{30,64}$/.test(token)) return null;
  const db = getDb();
  return transaction(db, () => {
    const row = db
      .prepare('SELECT email, expires_at, used_at FROM login_tokens WHERE token_hash = ?')
      .get(sha256(token)) as { email: string; expires_at: string; used_at: string | null } | undefined;
    if (!row || row.used_at || row.expires_at <= nowIso(now)) return null;
    db.prepare('UPDATE login_tokens SET used_at = ? WHERE token_hash = ?').run(nowIso(now), sha256(token));

    let user = db.prepare('SELECT id, email FROM users WHERE email = ?').get(row.email) as SessionUser | undefined;
    if (!user) {
      user = { id: randomId(), email: row.email };
      db.prepare(
        `INSERT INTO users (id, auth_provider, auth_provider_id, email, email_verified_at, created_at)
         VALUES (?, 'email_magic_link', ?, ?, ?, ?)`,
      ).run(user.id, row.email, row.email, nowIso(now), nowIso(now));
    } else {
      db.prepare('UPDATE users SET email_verified_at = ? WHERE id = ?').run(nowIso(now), user.id);
    }

    const sessionToken = randomId(32);
    db.prepare('INSERT INTO sessions (id_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)').run(
      sha256(sessionToken),
      user.id,
      nowIso(now),
      nowIso(new Date(now.getTime() + SESSION_TTL_MS)),
    );
    return { sessionToken, user: { id: user.id, email: user.email } };
  });
}

export function getSessionUser(sessionToken: string | null | undefined, now = new Date()): SessionUser | null {
  if (!sessionToken || !/^[A-Za-z0-9_-]{30,64}$/.test(sessionToken)) return null;
  const row = getDb()
    .prepare(
      `SELECT u.id, u.email FROM sessions s JOIN users u ON u.id = s.user_id
       WHERE s.id_hash = ? AND s.expires_at > ? AND u.email_verified_at IS NOT NULL`,
    )
    .get(sha256(sessionToken), nowIso(now)) as SessionUser | undefined;
  return row ?? null;
}

export function destroySession(sessionToken: string | null | undefined): void {
  if (!sessionToken) return;
  getDb().prepare('DELETE FROM sessions WHERE id_hash = ?').run(sha256(sessionToken));
}

export type AdminCheck = { ok: true; user: SessionUser } | { ok: false; status: 401 | 403 };

/** The single server-side gate for every admin page and admin API. */
export function checkAdmin(sessionToken: string | null | undefined, allowlist: string[], now = new Date()): AdminCheck {
  const user = getSessionUser(sessionToken, now);
  if (!user) return { ok: false, status: 401 };
  if (!isAllowlisted(user.email, allowlist)) return { ok: false, status: 403 };
  return { ok: true, user };
}

export function purgeExpiredAuth(now = new Date()): void {
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(nowIso(now));
  db.prepare('DELETE FROM login_tokens WHERE expires_at <= ?').run(nowIso(new Date(now.getTime() - 86_400_000)));
}
