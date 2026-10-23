import type { Metadata } from 'next';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { loadCity, myStores, storeDay, seatStore } from '@/lib/city/data.ts';
import { clampDay, cityDay, shiftDay, MAX_DAYS_BACK } from '@/lib/city/time.ts';
import { statusOf } from '@/lib/city/status.ts';
import { env } from '@/lib/env.ts';
import { CityLoader } from '@/components/city/CityLoader.tsx';

export const metadata: Metadata = { title: 'Marketplace City', description: 'Walk through the market in 3D. Every table is a store: step inside, meet the client and take a seat. A new city every day.' };
export const dynamic = 'force-dynamic';

export default async function CityPage({ searchParams }: { searchParams: Promise<{ store?: string; day?: string; hour?: string; seat?: string; at?: string; chat?: string; meet?: string }> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const admin = await isAdmin(user);
  const today = cityDay();
  // a link to one store lands in the city of the day it opened
  const bySeat = sp.seat ? await seatStore(sp.seat, user?.id ?? null, admin) : null;
  const storeSlug = bySeat?.slug ?? sp.store;
  const byStore = bySeat ? bySeat.day : sp.store ? await storeDay(sp.store, user?.id ?? null, admin) : null;
  const day = clampDay(byStore ?? sp.day);
  // a shared place: ?at=x,z (street coordinates in metres)
  const atM = sp.at ? /^(-?\d{1,4}(?:\.\d)?),(-?\d{1,4}(?:\.\d)?)$/.exec(sp.at) : null;
  const startAt = atM ? { x: Number(atM[1]), z: Number(atM[2]) } : undefined;
  const oldest = shiftDay(today, -MAX_DAYS_BACK);
  const hour = sp.hour !== undefined && /^\d{1,2}(\.\d+)?$/.test(sp.hour) && Number(sp.hour) < 24 ? Number(sp.hour) : undefined;
  const [stores, mine, status] = await Promise.all([loadCity(user?.id ?? null, admin, day), myStores(user?.id ?? null), user ? statusOf(user.id) : Promise.resolve(undefined)]);
  const auto = sp.meet ? 'meet' : sp.chat ? 'chat' : undefined;
  return (
    <CityLoader
      stores={stores}
      viewer={user ? { name: user.name, handle: user.handle, status } : null}
      auto={byStore && auto ? auto : undefined}
      start={byStore ? storeSlug : undefined}
      startSeat={bySeat ? sp.seat : undefined}
      startAt={startAt}
      siteUrl={env().appUrl}
      day={day}
      today={today}
      prevDay={day > oldest ? shiftDay(day, -1) : null}
      nextDay={day < today ? shiftDay(day, 1) : null}
      myStores={mine}
      hour={hour}
    />
  );
}
