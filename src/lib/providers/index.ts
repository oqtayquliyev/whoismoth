import { manualProvider } from './manual.ts';
import type { DataProvider, ProviderStatus } from './types.ts';

// Sources that were evaluated and deliberately NOT implemented. Listed so the
// admin dashboard and docs can show their status honestly.
const NOT_IMPLEMENTED: ProviderStatus[] = [
  {
    id: 'instagram_graph_api',
    name: 'Instagram Graph API (Meta)',
    supported: false,
    authorized: false,
    available: false,
    notes: 'Only exposes data about accounts that authorize your app (business/creator accounts you manage). It does not expose another user’s recommendations or following list.',
  },
  {
    id: 'scraping',
    name: 'Automated scraping or logged-in session reuse',
    supported: false,
    authorized: false,
    available: false,
    notes: 'Prohibited by Instagram’s Terms of Use and would require handling user credentials or cookies. Not implemented.',
  },
];

export const providers: Record<string, DataProvider> = { manual: manualProvider };

export function providerStatuses(): ProviderStatus[] {
  return [...Object.values(providers).map((p) => p.status()), ...NOT_IMPLEMENTED];
}
