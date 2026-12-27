import { getDb } from '@/lib/db.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { listOwnerBusinesses } from '@/lib/commerce/store.ts';
import { searchProductSources } from '@/lib/commerce/sourceAdapters.ts';
import { ProductFetcherWorkspace } from '@/components/commerce/ProductFetcherWorkspace.tsx';

export const dynamic = 'force-dynamic';

export default async function FetcherPage({
  searchParams,
}: {
  searchParams: Promise<{ businessId?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const owner = await getOwnerContext();
  const businesses = await listOwnerBusinesses(owner);
  const initialBusinessId =
    sp.businessId && businesses.some((b) => b.id === sp.businessId)
      ? sp.businessId
      : businesses[0]?.id || '';
  const initialQuery = typeof sp.q === 'string' ? sp.q.slice(0, 120) : '';
  const destCountry =
    businesses.find((b) => b.id === initialBusinessId)?.market_country || 'DE';

  const db = await getDb();
  const initial = await searchProductSources(
    db,
    { query: initialQuery, destinationCountry: destCountry },
    owner,
  );

  const summaries = businesses.map((b) => ({
    id: b.id,
    brand_name: b.brand_name,
    slug: b.slug,
    market_country: b.market_country || 'DE',
    currency: b.currency || 'EUR',
  }));

  return (
    <ProductFetcherWorkspace
      initialListings={initial.items}
      initialAdapters={initial.adapters}
      initialHonestNotice={initial.honestNotice}
      connectedLiveCount={initial.connectedLiveCount}
      businesses={summaries}
      initialBusinessId={initialBusinessId}
      initialQuery={initialQuery}
      initialDuplicatesCollapsed={initial.duplicatesCollapsed}
    />
  );
}
