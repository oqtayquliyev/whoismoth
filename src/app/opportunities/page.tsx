import type { Metadata } from 'next';
import { currentUser } from '@/lib/session.ts';
import { GLOBAL_OPPORTUNITIES } from '@/lib/commerce/opportunitiesData.ts';
import { OpportunitiesMarketplace } from '@/components/commerce/OpportunitiesMarketplace.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Opportunities',
  description: 'Discover global and regional ecommerce store opportunities and launch a complete business in one click.',
};

export default async function OpportunitiesPage({
  searchParams,
}: {
  searchParams: Promise<{ country?: string; q?: string; industry?: string }>;
}) {
  const sp = await searchParams;
  const user = await currentUser().catch(() => null);

  return (
    <OpportunitiesMarketplace
      opportunities={GLOBAL_OPPORTUNITIES}
      initialCountry={sp.country ? sp.country.toUpperCase() : 'WW'}
      initialQuery={sp.q || ''}
      initialIndustry={sp.industry || 'All'}
      isSignedIn={Boolean(user)}
    />
  );
}
