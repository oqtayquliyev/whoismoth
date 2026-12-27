import { NextRequest, NextResponse } from 'next/server';
import { listOpportunities } from '@/lib/commerce/store.ts';
import { REGIONS_LIST } from '@/lib/commerce/market.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const opportunities = await listOpportunities({
    region: sp.get('region') || undefined,
    city: sp.get('city') || undefined,
    sort: sp.get('sort') || undefined,
    q: sp.get('q') || undefined,
  });
  return NextResponse.json({
    opportunities,
    regions: REGIONS_LIST,
    note: 'First release covers Germany (DE) travel accessories. Demo benchmark values are labeled Verified, Estimated, or AI hypothesis.',
  });
}
