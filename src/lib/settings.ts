// Admin-editable settings stored in the `settings` table, with validated defaults.
import { getDb, nowIso } from './db.ts';

export interface ScoringWeights {
  frequency: number;
  persistence: number;
  position: number;
  emergence: number;
}

export interface Settings {
  celebrityFollowerThreshold: number; // accounts at or above this public follower count are excluded
  minAppearances: number; // a candidate must appear in at least this many observation sets
  maxResults: number;
  weights: ScoringWeights;
  confidenceSessions: number; // observation sets needed before confidence can be "higher"
  priceDisplay: string;
  analysesPerHour: number;
  loginRequestsPerHour: number;
  retentionDays: number;
}

export const DEFAULT_SETTINGS: Settings = {
  celebrityFollowerThreshold: 100_000,
  minAppearances: 2,
  maxResults: 12,
  weights: { frequency: 0.45, persistence: 0.2, position: 0.15, emergence: 0.2 },
  confidenceSessions: 4,
  priceDisplay: '$1.99',
  analysesPerHour: 10,
  loginRequestsPerHour: 5,
  retentionDays: 30,
};

type Validation = { ok: true; value: Settings } | { ok: false; errors: string[] };

function intIn(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
}
function numIn(v: unknown, min: number, max: number): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
}

export function validateSettings(input: unknown): Validation {
  const errors: string[] = [];
  const s = (input ?? {}) as Partial<Settings>;
  const w = (s.weights ?? {}) as Partial<ScoringWeights>;

  if (!intIn(s.celebrityFollowerThreshold, 1_000, 1_000_000_000)) errors.push('Celebrity threshold must be a whole number from 1,000 up.');
  if (!intIn(s.minAppearances, 1, 50)) errors.push('Minimum appearances must be between 1 and 50.');
  if (!intIn(s.maxResults, 3, 50)) errors.push('Maximum results must be between 3 and 50.');
  if (!intIn(s.confidenceSessions, 2, 50)) errors.push('Observation sets for confidence must be between 2 and 50.');
  if (!intIn(s.analysesPerHour, 1, 1000)) errors.push('Analyses per hour must be between 1 and 1000.');
  if (!intIn(s.loginRequestsPerHour, 1, 100)) errors.push('Sign-in requests per hour must be between 1 and 100.');
  if (!intIn(s.retentionDays, 1, 365)) errors.push('Retention must be between 1 and 365 days.');
  if (typeof s.priceDisplay !== 'string' || !/^[^<>]{1,16}$/.test(s.priceDisplay)) errors.push('Price display must be 1–16 characters.');
  for (const key of ['frequency', 'persistence', 'position', 'emergence'] as const) {
    if (!numIn(w[key], 0, 1)) errors.push(`Weight "${key}" must be between 0 and 1.`);
  }
  if (!errors.length) {
    const total = w.frequency! + w.persistence! + w.position! + w.emergence!;
    if (total <= 0) errors.push('At least one scoring weight must be above zero.');
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      celebrityFollowerThreshold: s.celebrityFollowerThreshold!,
      minAppearances: s.minAppearances!,
      maxResults: s.maxResults!,
      confidenceSessions: s.confidenceSessions!,
      analysesPerHour: s.analysesPerHour!,
      loginRequestsPerHour: s.loginRequestsPerHour!,
      retentionDays: s.retentionDays!,
      priceDisplay: s.priceDisplay!,
      weights: { frequency: w.frequency!, persistence: w.persistence!, position: w.position!, emergence: w.emergence! },
    },
  };
}

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const row = await db.get<{ value_json: string }>("SELECT value_json FROM settings WHERE key = 'app'");
  if (!row) return DEFAULT_SETTINGS;
  try {
    const merged = { ...DEFAULT_SETTINGS, ...JSON.parse(row.value_json) };
    merged.weights = { ...DEFAULT_SETTINGS.weights, ...(merged.weights ?? {}) };
    const v = validateSettings(merged);
    return v.ok ? v.value : DEFAULT_SETTINGS;
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveSettings(value: Settings, adminUserId: string): Promise<void> {
  const db = await getDb();
  await db.run(
    `INSERT INTO settings (key, value_json, updated_at, updated_by) VALUES ('app', ?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at, updated_by = excluded.updated_by`,
    [JSON.stringify(value), nowIso(), adminUserId],
  );
}
