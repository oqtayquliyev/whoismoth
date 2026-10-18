// User-assisted observation provider: the user records accounts they could
// see themselves (for example the "Suggested for you" row on a public profile)
// while signed in to their own Instagram account. WhoIsMoth never receives
// Instagram credentials, cookies or tokens.
import { normalizeUsername } from '../username.ts';
import type { SourceType } from '../scoring/engine.ts';
import { SOURCE_TYPES, type DataProvider, type ObservationBatchInput, type ProviderResult } from './types.ts';

export const MAX_ENTRIES_PER_BATCH = 60;
const MAX_AGE_DAYS = 120;

export const manualProvider: DataProvider = {
  status: () => ({
    id: 'manual',
    name: 'User-recorded observations',
    supported: true,
    authorized: true,
    available: true,
    notes: 'The user types in accounts they personally observed. Provenance is stored as user_recorded.',
  }),

  parseBatch(input: ObservationBatchInput, now: Date): ProviderResult {
    const errors: string[] = [];

    const sourceType = (input.sourceType ?? 'profile_suggestions') as SourceType;
    if (!SOURCE_TYPES.includes(sourceType)) errors.push('Choose where you saw these accounts.');

    let observedAt = now;
    if (input.observedAt !== undefined && input.observedAt !== null && input.observedAt !== '') {
      const t = typeof input.observedAt === 'string' ? Date.parse(input.observedAt) : NaN;
      if (Number.isNaN(t)) errors.push('The observation time is not a valid date.');
      else if (t > now.getTime() + 5 * 60_000) errors.push('The observation time cannot be in the future.');
      else if (t < now.getTime() - MAX_AGE_DAYS * 86_400_000) errors.push(`Observations older than ${MAX_AGE_DAYS} days are not accepted.`);
      else observedAt = new Date(t);
    }

    if (!Array.isArray(input.entries) || input.entries.length === 0) {
      errors.push('Add at least one account you observed.');
      return { ok: false, errors };
    }
    if (input.entries.length > MAX_ENTRIES_PER_BATCH) {
      errors.push(`Record at most ${MAX_ENTRIES_PER_BATCH} accounts per observation set.`);
      return { ok: false, errors };
    }

    const seen = new Set<string>();
    const observations: Extract<ProviderResult, { ok: true }>['observations'] = [];
    input.entries.forEach((raw, i) => {
      const entry = (raw ?? {}) as { username?: unknown; position?: unknown; followerCount?: unknown };
      const u = normalizeUsername(entry.username);
      if (!u.ok) {
        errors.push(`Line ${i + 1}: ${u.error}`);
        return;
      }
      if (seen.has(u.username)) return; // duplicates inside one set are ignored
      seen.add(u.username);

      let position: number | null = null;
      if (entry.position !== undefined && entry.position !== null && entry.position !== '') {
        const p = Number(entry.position);
        if (!Number.isInteger(p) || p < 1 || p > 500) errors.push(`Line ${i + 1}: position must be a whole number from 1 to 500.`);
        else position = p;
      }

      let followerCount: number | null = null;
      if (entry.followerCount !== undefined && entry.followerCount !== null && entry.followerCount !== '') {
        const f = Number(entry.followerCount);
        if (!Number.isInteger(f) || f < 0 || f > 2_000_000_000) errors.push(`Line ${i + 1}: follower count must be a whole number.`);
        else followerCount = f;
      }

      observations.push({ username: u.username, position, followerCount, observedAt: observedAt.toISOString(), sourceType });
    });

    if (errors.length) return { ok: false, errors };
    return { ok: true, observations };
  },
};
