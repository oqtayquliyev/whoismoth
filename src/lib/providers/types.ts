// Data acquisition layer. Providers turn some legitimate source into
// ObservationInput rows; the scoring engine never knows where data came from.
// See docs/DATA_SOURCES.md for the status of each potential source.
import type { ObservationInput, SourceType } from '../scoring/engine.ts';

export interface ProviderStatus {
  id: string;
  name: string;
  supported: boolean; // implemented in this codebase
  authorized: boolean; // permitted by the data source's terms for this use
  available: boolean; // technically usable right now with current configuration
  notes: string;
}

export interface ObservationBatchInput {
  observedAt?: unknown;
  sourceType?: unknown;
  entries?: unknown;
}

export type ProviderResult =
  | { ok: true; observations: Omit<ObservationInput, 'batchId'>[] }
  | { ok: false; errors: string[] };

export interface DataProvider {
  status(): ProviderStatus;
  /** Convert one user-submitted batch into validated observations. */
  parseBatch(input: ObservationBatchInput, now: Date): ProviderResult;
}

export const SOURCE_TYPES: SourceType[] = ['profile_suggestions', 'explore', 'search_suggestions', 'other'];

export const SOURCE_LABELS: Record<SourceType, string> = {
  profile_suggestions: 'Suggested accounts on the profile',
  explore: 'Explore or feed suggestions',
  search_suggestions: 'Search suggestions',
  other: 'Other place I could see',
};
