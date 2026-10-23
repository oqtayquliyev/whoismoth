import type { Metadata } from 'next';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { loadCity, myStores, storeDay } from '@/lib/city/data.ts';
import { clampDay, cityDay, shiftDay, MAX_DAYS_BACK } from '@/lib/city/time.ts';
import { CityLoader } from '@/components/city/CityLoader.tsx';

export const metadata: Metadata = { title: 'Marketplace City', description: 'Walk through the market in 3D. Every table is a store: step inside, meet the client and take a seat. A new city every day.' };
export const dynamic = 'force-dynamic';

export default async function CityPage({ searchParams }: { searchParams: Promise<{ store?: string; day?: string; hour?: string }> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const admin = await isAdmin(user);
  const today = cityDay();
  // a link to one store lands in the city of the day it opened
  const byStore = sp.store ? await storeDay(sp.store, user?.id ?? null, admin) : null;
  const day = clampDay(byStore ?? sp.day);
  const oldest = shiftDay(today, -MAX_DAYS_BACK);
  const hour = sp.hour !== undefined && /^\d{1,2}(\.\d+)?$/.test(sp.hour) && Number(sp.hour) < 24 ? Number(sp.hour) : undefined;
  const [stores, mine] = await Promise.all([loadCity(user?.id ?? null, admin, day), myStores(user?.id ?? null)]);
  return (
    <CityLoader
      stores={stores}
      viewer={user ? { name: user.name, handle: user.handle } : null}
      start={byStore ? sp.store : undefined}
      day={day}
      today={today}
      prevDay={day > oldest ? shiftDay(day, -1) : null}
      nextDay={day < today ? shiftDay(day, 1) : null}
      myStores={mine}
      hour={hour}
    />
  );
}
