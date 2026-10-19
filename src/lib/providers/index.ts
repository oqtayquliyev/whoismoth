import { manualStatus } from './manual.ts';
import type { ProviderStatus } from './types.ts';

// Sources that were evaluated and deliberately NOT implemented, listed so the
// admin dashboard and docs show their status honestly.
const NOT_IMPLEMENTED: ProviderStatus[] = [
  {
    id: 'instagram_graph_api',
    name: 'Instagram API (Meta)',
    supported: false,
    authorized: false,
    available: false,
    notes: 'Only exposes accounts that authorize your app (business/creator accounts you manage). It has no endpoint for another user’s suggested accounts, following list or private profile details.',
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

export function providerStatuses(): ProviderStatus[] {
  return [manualStatus, ...NOT_IMPLEMENTED];
}
