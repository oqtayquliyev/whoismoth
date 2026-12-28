import { currentUser } from '@/lib/session.ts';
import { listOpportunities } from '@/lib/commerce/store.ts';
import { REGIONS_LIST } from '@/lib/commerce/market.ts';
import { getEntitlementsForUser, sanitizePublicEntitlements } from '@/lib/commerce/entitlements.ts';
import { DiscoverWorkspace } from '@/components/commerce/DiscoverWorkspace.tsx';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Discover Opportunities',
  description: 'Discover profitable niche products by country and city, inspect estimated margins, and build a complete online store in one click.',
};

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; autocreate?: string; country?: string; city?: string }>;
}) {
  const sp = await searchParams;
  const user = await currentUser().catch(() => null);
  const [opportunities, entitlements] = await Promise.all([
    listOpportunities(),
    getEntitlementsForUser(user?.id ?? null),
  ]);

  return (
    <DiscoverWorkspace
      initialOpportunities={opportunities}
      regions={REGIONS_LIST}
      initialQuery={sp.q || ''}
      isSignedIn={Boolean(user)}
      entitlements={sanitizePublicEntitlements(entitlements)}
      autoCreateId={sp.autocreate || ''}
      initialCountry={sp.country || 'WW'}
    />
  );
}
