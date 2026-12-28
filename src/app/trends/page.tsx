import type { Metadata } from 'next';
import { currentUser } from '@/lib/session.ts';
import { MarketTrendsExplorer } from '@/components/commerce/MarketTrendsExplorer.tsx';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Market Trends Explorer',
  description: 'Filter global ecommerce opportunities by country, city, industry, demand growth, competition, gross margin, and supplier hub.',
};

export default async function TrendsPage() {
  const user = await currentUser().catch(() => null);
  return <MarketTrendsExplorer isSignedIn={Boolean(user)} />;
}
