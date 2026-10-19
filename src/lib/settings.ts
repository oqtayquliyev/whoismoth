// Admin-editable settings stored in the `settings` table, with validated defaults.
import { getDb, nowIso } from './db.ts';

export interface ScoringWeights {
  repeat: number;
  consistency: number;
  position: number;
  quality: number;
}

export interface Settings {
  celebrityFollowerThreshold: number; // accounts at or above this public follower count are excluded
  minAppearances: number; // a candidate must appear in at least this many captures
  maxResults: number;
  weights: ScoringWeights;
  targetCaptures: number; // suggested captures per session ("Capture 1 of 5")
  minCapturesToFinish: number; // "Finish analysis" unlocks at this many captures
  priceDisplay: string;
  analysesPerHour: number;
  loginRequestsPerHour: number;
  retentionDays: number;
}

export const DEFAULT_SETTINGS: Settings = {
  celebrityFollowerThreshold: 100_000,
  minAppearances: 2,
  maxResults: 12,
  weights: { repeat: 0.4, consistency: 0.25, position: 0.2, quality: 0.15 },
  targetCaptures: 5,
  minCapturesToFinish: 3,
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
  if (!intIn(s.targetCaptures, 2, 20)) errors.push('Suggested captures must be between 2 and 20.');
  if (!intIn(s.minCapturesToFinish, 1, 20)) errors.push('Captures needed to finish must be between 1 and 20.');
  else if (intIn(s.targetCaptures, 2, 20) && s.minCapturesToFinish > s.targetCaptures) errors.push('Captures needed to finish cannot exceed the suggested captures.');
  if (!intIn(s.analysesPerHour, 1, 1000)) errors.push('Analyses per hour must be between 1 and 1000.');
  if (!intIn(s.loginRequestsPerHour, 1, 100)) errors.push('Sign-in requests per hour must be between 1 and 100.');
  if (!intIn(s.retentionDays, 1, 365)) errors.push('Retention must be between 1 and 365 days.');
  if (typeof s.priceDisplay !== 'string' || !/^[^<>]{1,16}$/.test(s.priceDisplay)) errors.push('Price display must be 1–16 characters.');
  for (const key of ['repeat', 'consistency', 'position', 'quality'] as const) {
    if (!numIn(w[key], 0, 1)) errors.push(`Weight "${key}" must be between 0 and 1.`);
  }
  if (!errors.length) {
    const total = w.repeat! + w.consistency! + w.position! + w.quality!;
    if (total <= 0) errors.push('At least one scoring weight must be above zero.');
  }
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      celebrityFollowerThreshold: s.celebrityFollowerThreshold!,
      minAppearances: s.minAppearances!,
      maxResults: s.maxResults!,
      targetCaptures: s.targetCaptures!,
      minCapturesToFinish: s.minCapturesToFinish!,
      analysesPerHour: s.analysesPerHour!,
      loginRequestsPerHour: s.loginRequestsPerHour!,
      retentionDays: s.retentionDays!,
      priceDisplay: s.priceDisplay!,
      weights: { repeat: w.repeat!, consistency: w.consistency!, position: w.position!, quality: w.quality! },
    },
  };
}

export async function getSettings(): Promise<Settings> {
  const db = await getDb();
  const row = await db.get<{ value_json: string }>("SELECT value_json FROM settings WHERE key = 'app'");
  if (!row) return DEFAULT_SETTINGS;
  try {
    const merged = { ...DEFAULT_SETTINGS, ...JSON.parse(row.value_json) };
    // Weights saved by the v1 scoring model use different keys; fall back to the v2 defaults.
    const w = merged.weights ?? {};
    merged.weights = 'repeat' in w ? { ...DEFAULT_SETTINGS.weights, ...w } : DEFAULT_SETTINGS.weights;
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
