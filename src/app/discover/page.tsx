import { listOpportunities } from '@/lib/commerce/store.ts';
import { REGIONS_LIST } from '@/lib/commerce/market.ts';
import { DiscoverWorkspace } from '@/components/commerce/DiscoverWorkspace.tsx';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Explore Markets',
  description: 'Explore product and market ideas across 50 industries worldwide or launch a custom store for any country.',
};

export default async function DiscoverPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const opportunities = await listOpportunities();
  return <DiscoverWorkspace initialOpportunities={opportunities} regions={REGIONS_LIST} initialQuery={q || ''} />;
}
