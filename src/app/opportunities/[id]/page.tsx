import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { currentUser } from '@/lib/session.ts';
import { findGlobalOpportunity } from '@/lib/commerce/opportunitiesData.ts';
import { OpportunityDetailView } from '@/components/commerce/OpportunityDetailView.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const opp = findGlobalOpportunity(id);
  if (!opp) return { title: 'Opportunity not found' };
  return {
    title: `${opp.shortTitle} · ${opp.city}, ${opp.country}`,
    description: opp.rationale,
  };
}

export default async function OpportunityDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const opp = findGlobalOpportunity(id);
  if (!opp) notFound();
  const user = await currentUser().catch(() => null);

  return <OpportunityDetailView opportunity={opp} isSignedIn={Boolean(user)} />;
}
