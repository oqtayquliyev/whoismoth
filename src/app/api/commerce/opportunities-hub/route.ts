import { NextRequest, NextResponse } from 'next/server';
import {
  REGIONAL_PROFILES,
  filterGlobalOpportunities,
  GLOBAL_OPPORTUNITIES,
} from '@/lib/commerce/opportunitiesData.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const country = (sp.get('country') || 'WW').toUpperCase();
  const industry = sp.get('industry') || 'All';
  const confidence = sp.get('confidence') || 'All';
  const q = sp.get('q') || '';
  const sort = sp.get('sort') || 'score';
  const limit = Math.min(100, Math.max(1, Number(sp.get('limit') || 30)));
  const offset = Math.max(0, Number(sp.get('offset') || 0));

  const filtered = filterGlobalOpportunities({ country, industry, confidence, q, sort });
  const page = filtered.slice(offset, offset + limit);

  return NextResponse.json({
    total: filtered.length,
    catalogTotal: GLOBAL_OPPORTUNITIES.length,
    offset,
    limit,
    hasMore: offset + limit < filtered.length,
    regionProfile: REGIONAL_PROFILES[country] || REGIONAL_PROFILES.WW,
    opportunities: page,
    note: 'Every record explicitly reports Estimated, AI hypothesis, or Insufficient data. External live feeds are not fabricated.',
  });
}
