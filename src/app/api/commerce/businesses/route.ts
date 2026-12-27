import { NextResponse } from 'next/server';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { listOwnerBusinesses } from '@/lib/commerce/store.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const owner = await getOwnerContext();
  const businesses = await listOwnerBusinesses(owner);
  return NextResponse.json({ businesses });
}
