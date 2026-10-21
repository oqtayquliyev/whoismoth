// Profiles and account settings.
import { getDb } from './db.ts';
import { cleanName } from './auth.ts';
import { cleanUrl } from './tables.ts';
import { isRole, type RoleKey } from './roles.ts';

export interface Profile {
  id: string;
  email: string;
  name: string;
  handle: string;
  bio: string;
  skills: RoleKey[];
  portfolio_url: string | null;
  payout_method: string | null;
  payout_details: string | null;
  notify_email: number;
  created_at: string;
  has_password: boolean;
  has_google: boolean;
}

type Raw = Omit<Profile, 'skills' | 'has_password' | 'has_google'> & { skills: string; password_hash: string | null; banned_at: string | null };

async function hydrate(r: Raw | undefined): Promise<Profile | null> {
  if (!r || r.banned_at) return null;
  const db = await getDb();
  const google = await db.get("SELECT 1 AS x FROM auth_accounts WHERE user_id = ? AND provider = 'google'", [r.id]);
  const { password_hash, banned_at: _b, skills, ...rest } = r;
  return { ...rest, skills: skills.split(',').filter(isRole), has_password: Boolean(password_hash), has_google: Boolean(google) };
}

export async function getProfile(userId: string): Promise<Profile | null> {
  const db = await getDb();
  return hydrate(await db.get<Raw>('SELECT * FROM users WHERE id = ?', [userId]));
}

export async function getProfileByHandle(handle: string): Promise<Profile | null> {
  if (typeof handle !== 'string' || !/^[a-z0-9]{2,24}$/.test(handle)) return null;
  const db = await getDb();
  return hydrate(await db.get<Raw>('SELECT * FROM users WHERE handle = ?', [handle]));
}

export interface ProfileInput {
  name: unknown;
  handle: unknown;
  bio: unknown;
  skills: unknown[];
  portfolioUrl: unknown;
  payoutMethod: unknown;
  payoutDetails: unknown;
  notifyEmail: unknown;
}

export async function updateProfile(userId: string, input: ProfileInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const name = cleanName(input.name);
  if (!name) return { ok: false, error: 'Enter your name (up to 60 characters).' };
  const handle = typeof input.handle === 'string' ? input.handle.trim().toLowerCase() : '';
  if (!/^[a-z0-9]{2,24}$/.test(handle)) return { ok: false, error: 'Handles use 2–24 lowercase letters or numbers.' };
  const bio = typeof input.bio === 'string' ? input.bio.trim().slice(0, 280) : '';
  const skills = [...new Set(input.skills.filter(isRole))].slice(0, 8);
  const portfolioRaw = typeof input.portfolioUrl === 'string' ? input.portfolioUrl.trim() : '';
  const portfolio = portfolioRaw ? cleanUrl(portfolioRaw) : null;
  if (portfolioRaw && !portfolio) return { ok: false, error: 'The portfolio link is not a valid URL.' };
  const methods = ['', 'paypal', 'wise', 'bank', 'other'];
  const payoutMethod = typeof input.payoutMethod === 'string' && methods.includes(input.payoutMethod) ? input.payoutMethod || null : null;
  const payoutDetails = typeof input.payoutDetails === 'string' ? input.payoutDetails.trim().slice(0, 300) || null : null;
  const db = await getDb();
  const clash = await db.get('SELECT 1 AS x FROM users WHERE handle = ? AND id <> ?', [handle, userId]);
  if (clash) return { ok: false, error: 'That handle is taken.' };
  await db.run(
    'UPDATE users SET name = ?, handle = ?, bio = ?, skills = ?, portfolio_url = ?, payout_method = ?, payout_details = ?, notify_email = ? WHERE id = ?',
    [name, handle, bio, skills.join(','), portfolio, payoutMethod, payoutDetails, input.notifyEmail ? 1 : 0, userId],
  );
  return { ok: true };
}

/** Seats a user holds, newest first, with product info. */
export async function seatsOf(userId: string) {
  const db = await getDb();
  return db.all<{ id: string; role: RoleKey; status: string; reward_cents: number; hold_expires_at: string | null; is_top: number; claimed_at: string | null; decided_at: string | null; product_name: string; product_slug: string; product_status: string; funded_at: string | null }>(
    `SELECT s.id, s.role, s.status, s.reward_cents, s.hold_expires_at, s.is_top, s.claimed_at, s.decided_at,
       p.name AS product_name, p.slug AS product_slug, p.status AS product_status, p.funded_at
     FROM seats s JOIN products p ON p.id = s.product_id WHERE s.judge_id = ? ORDER BY s.claimed_at DESC LIMIT 200`,
    [userId],
  );
}
