import { notFound } from 'next/navigation';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { getBusinessForOwner, getLatestJobForBusiness, listBusinessProducts } from '@/lib/commerce/store.ts';
import { StoreStudio } from '@/components/commerce/StoreStudio.tsx';

export const dynamic = 'force-dynamic';

export default async function StudioPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const owner = await getOwnerContext();
  const business = await getBusinessForOwner(id, owner);
  if (!business) notFound();
  const [products, job] = await Promise.all([
    listBusinessProducts(business.id, owner),
    getLatestJobForBusiness(business.id),
  ]);
  return <StoreStudio initialBusiness={business} initialProducts={products || []} initialJob={job} />;
}
