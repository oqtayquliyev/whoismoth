import type { Metadata } from 'next';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { loadCity } from '@/lib/city/data.ts';
import { CityLoader } from '@/components/city/CityLoader.tsx';

export const metadata: Metadata = { title: 'Marketplace City', description: 'Walk through the market in 3D. Every table is a store: step inside, meet the client and take a seat.' };
export const dynamic = 'force-dynamic';

export default async function CityPage({ searchParams }: { searchParams: Promise<{ store?: string }> }) {
  const { store } = await searchParams;
  const user = await currentUser();
  const stores = await loadCity(user?.id ?? null, await isAdmin(user));
  return <CityLoader stores={stores} viewer={user ? { name: user.name, handle: user.handle } : null} start={store} />;
}
