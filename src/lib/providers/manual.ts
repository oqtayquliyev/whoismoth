// User-assisted capture provider. The person opens the profile in Instagram on
// their own device, signed in to their own account, and records the suggested
// accounts they can see (typed, or pasted and then reviewed). WhoIsMoth never
// receives Instagram credentials, cookies or tokens, and never contacts Instagram.
import { normalizeUsername } from '../username.ts';
import type { SourceType } from '../scoring/engine.ts';
import { SOURCE_TYPES, type CaptureMethod, type ProviderResult, type ProviderStatus, type SnapshotEntry, type ValidSnapshot } from './types.ts';

export const MAX_ENTRIES_PER_CAPTURE = 60;
const MAX_AGE_DAYS = 120;

export const manualStatus: ProviderStatus = {
  id: 'manual',
  name: 'User-recorded captures',
  supported: true,
  authorized: true,
  available: true,
  notes: 'The user records the suggested accounts they personally see on Instagram. Stored with source "user_recorded".',
};

function optInt(v: unknown, label: string, line: number, errors: string[], max = 2_000_000_000): number | null {
  if (v === undefined || v === null || v === '') return null;
  const n = Number(v);
  if (!Number.isInteger(n) || n < 0 || n > max) {
    errors.push(`Account ${line}: ${label} must be a whole number.`);
    return null;
  }
  return n;
}

function optText(v: unknown, max: number): string | null {
  if (typeof v !== 'string') return null;
  const t = v.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, max);
  return t || null;
}

export function parseSnapshotInput(input: unknown, now: Date): ProviderResult<ValidSnapshot> {
  const errors: string[] = [];
  const b = (input ?? {}) as Record<string, unknown>;

  const sourceType = (b.sourceType ?? 'profile_suggestions') as SourceType;
  if (!SOURCE_TYPES.includes(sourceType)) errors.push('Choose where you saw these accounts.');
  const method = (b.method ?? 'manual_entry') as CaptureMethod;
  if (method !== 'manual_entry' && method !== 'pasted_text') errors.push('Unknown capture method.');

  let capturedAt = now;
  if (b.capturedAt !== undefined && b.capturedAt !== null && b.capturedAt !== '') {
    const t = typeof b.capturedAt === 'string' ? Date.parse(b.capturedAt) : NaN;
    if (Number.isNaN(t)) errors.push('The capture time is not a valid date.');
    else if (t > now.getTime() + 5 * 60_000) errors.push('The capture time cannot be in the future.');
    else if (t < now.getTime() - MAX_AGE_DAYS * 86_400_000) errors.push(`Captures older than ${MAX_AGE_DAYS} days are not accepted.`);
    else capturedAt = new Date(t);
  }

  if (!Array.isArray(b.entries) || b.entries.length === 0) {
    errors.push('Add at least one suggested account.');
    return { ok: false, errors };
  }
  if (b.entries.length > MAX_ENTRIES_PER_CAPTURE) {
    errors.push(`A capture can hold at most ${MAX_ENTRIES_PER_CAPTURE} accounts.`);
    return { ok: false, errors };
  }

  const seen = new Set<string>();
  const entries: SnapshotEntry[] = [];
  let duplicates = 0;
  b.entries.forEach((raw, i) => {
    const e = (raw ?? {}) as Record<string, unknown>;
    const u = normalizeUsername(e.username);
    if (!u.ok) {
      errors.push(`Account ${i + 1}: ${u.error}`);
      return;
    }
    if (seen.has(u.username)) {
      duplicates += 1;
      return;
    }
    seen.add(u.username);
    entries.push({
      username: u.username,
      position: entries.length + 1,
      displayName: optText(e.displayName, 80),
      followerCount: optInt(e.followerCount, 'followers', i + 1, errors),
      followingCount: optInt(e.followingCount, 'following', i + 1, errors, 100_000),
      postCount: optInt(e.postCount, 'posts', i + 1, errors, 10_000_000),
    });
  });
  if (errors.length) return { ok: false, errors };

  const qualityNotes: string[] = [];
  if (duplicates) qualityNotes.push(`${duplicates} repeated ${duplicates === 1 ? 'username was' : 'usernames were'} removed; the first position was kept.`);
  if (method === 'pasted_text') qualityNotes.push('Usernames were extracted from pasted text and reviewed before saving.');
  if (entries.length < 3) qualityNotes.push('Fewer than 3 accounts recorded in this capture.');
  return { ok: true, value: { capturedAt: capturedAt.toISOString(), sourceType, method, entries, qualityNotes } };
}

export interface TargetProfileInput {
  displayName: string | null;
  bio: string | null;
  followerCount: number | null;
  followingCount: number | null;
  postCount: number | null;
  isVerified: boolean | null;
  isPrivate: boolean | null;
}

export function parseTargetProfileInput(input: unknown): ProviderResult<TargetProfileInput> {
  const b = (input ?? {}) as Record<string, unknown>;
  const errors: string[] = [];
  const bool = (v: unknown) => (v === true || v === 'true' ? true : v === false || v === 'false' ? false : null);
  const value: TargetProfileInput = {
    displayName: optText(b.displayName, 80),
    bio: optText(b.bio, 300),
    followerCount: optInt(b.followerCount, 'followers', 1, errors),
    followingCount: optInt(b.followingCount, 'following', 1, errors, 100_000),
    postCount: optInt(b.postCount, 'posts', 1, errors, 10_000_000),
    isVerified: bool(b.isVerified),
    isPrivate: bool(b.isPrivate),
  };
  return errors.length ? { ok: false, errors: errors.map((e) => e.replace('Account 1: ', '')) } : { ok: true, value };
}
