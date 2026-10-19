// Data acquisition layer. A provider turns a legitimate source into validated
// snapshot input; the scoring engine and UI never know where data came from.
// See docs/DATA_SOURCES.md for the status of each potential source.
import type { SourceType } from '../scoring/engine.ts';

export interface ProviderStatus {
  id: string;
  name: string;
  supported: boolean; // implemented in this codebase
  authorized: boolean; // permitted by the data source's terms for this use
  available: boolean; // technically usable right now
  notes: string;
}

export type CaptureMethod = 'manual_entry' | 'pasted_text';

export interface SnapshotEntry {
  username: string;
  position: number;
  displayName: string | null;
  followerCount: number | null;
  followingCount: number | null;
  postCount: number | null;
}

export interface ValidSnapshot {
  capturedAt: string;
  sourceType: SourceType;
  method: CaptureMethod;
  entries: SnapshotEntry[];
  qualityNotes: string[];
}

export type ProviderResult<T> = { ok: true; value: T } | { ok: false; errors: string[] };

export const SOURCE_TYPES: SourceType[] = ['profile_suggestions', 'explore', 'search_suggestions', 'other'];

export const SOURCE_LABELS: Record<SourceType, string> = {
  profile_suggestions: 'Suggested accounts on the profile',
  explore: 'Explore or feed suggestions',
  search_suggestions: 'Search suggestions',
  other: 'Other place I could see',
};
