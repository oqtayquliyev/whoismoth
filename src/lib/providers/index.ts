import { manualStatus } from './manual.ts';
import { businessDiscoveryStatus } from './businessDiscovery.ts';
import { env, type AppEnv } from '../env.ts';
import type { ProviderStatus } from './types.ts';

// Sources that were evaluated and deliberately NOT implemented, listed so the
// admin dashboard and docs show their status honestly.
const NOT_IMPLEMENTED: ProviderStatus[] = [
  {
    id: 'instagram_suggestions',
    name: 'Automatic suggested-accounts retrieval',
    supported: false,
    authorized: false,
    available: false,
    notes: 'No Instagram API returns a profile’s personalized “Suggested for you” list. The only ways to obtain it automatically are scraping or logged-in session reuse, which are prohibited. See docs/FEASIBILITY.md. Suggestions are user-captured.',
  },
  {
    id: 'scraping',
    name: 'Scraping or reusing a logged-in Instagram session',
    supported: false,
    authorized: false,
    available: false,
    notes: 'Prohibited by Instagram’s Terms of Use, requires handling credentials or cookies, and for private profiles would bypass the owner’s privacy settings. Will not be implemented.',
  },
];

export function providerStatuses(e: AppEnv = env()): ProviderStatus[] {
  return [manualStatus, businessDiscoveryStatus(e), ...NOT_IMPLEMENTED];
}
