// Suggestion-retrieval provider interface.
//
// This is the clean seam for the ONE piece the product's core feature needs:
// a target profile's actual personalized "Suggested for you" recommendation row.
// A legitimate automatic provider would implement `SuggestionProvider` and be
// registered here; the rest of the app (scoring, DB, UI) would not change.
//
// As of the feasibility spike (docs/FEASIBILITY.md, docs/POC_REPORT.md), NO
// authorized automatic provider exists:
//   * No Meta/Instagram API returns the recommendation row.
//   * Every commercial vendor that returns it obtains it by scraping Instagram's
//     logged-in endpoints, which violates Instagram's Terms of Use and is out of
//     scope for this product.
// So the only registered, working route is the user-operated capture flow, and
// `automaticSuggestionProvider()` is intentionally null. The core "enter a
// username → fetch real suggestions automatically" feature is therefore BLOCKED
// on an external dependency that does not currently exist.
import type { AppEnv } from '../env.ts';

export interface RetrievedSuggestion {
  username: string;
  position: number;
}

export type SuggestionResult =
  | { ok: true; source: string; suggestions: RetrievedSuggestion[] }
  | { ok: false; reason: 'no_authorized_source'; dependency: string };

export interface SuggestionProvider {
  id: string;
  /** Retrieve the target profile's personalized suggestion row. */
  retrieve(username: string, e: AppEnv): Promise<SuggestionResult>;
}

/**
 * Returns an automatic suggestion provider when one is both authorized and
 * configured. Always null today: see the file header. When a legitimate source
 * becomes available, construct and return it here — nothing else changes.
 */
export function automaticSuggestionProvider(_e: AppEnv): SuggestionProvider | null {
  return null;
}

/** The dependency blocking automatic suggestion retrieval, surfaced to admin/status. */
export const SUGGESTION_BLOCKER =
  'An authorized source for a profile’s personalized “Suggested for you” recommendation row. ' +
  'Instagram exposes none, and the only vendors that return it scrape Instagram in violation of its Terms. ' +
  'Until such a source exists, suggestions are collected through the user-operated capture flow.';
