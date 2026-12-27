import { listOpportunities } from '@/lib/commerce/store.ts';
import { REGIONS_LIST } from '@/lib/commerce/market.ts';
import { DiscoverWorkspace } from '@/components/commerce/DiscoverWorkspace.tsx';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Discover Opportunities',
  description: 'Explore ranked Germany travel accessory niches with Verified, Estimated, and AI hypothesis labels.',
};

export default async function DiscoverPage() {
  const opportunities = await listOpportunities();
  return <DiscoverWorkspace initialOpportunities={opportunities} regions={REGIONS_LIST} />;
}
