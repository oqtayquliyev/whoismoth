import { NextRequest, NextResponse } from 'next/server';
import { INDUSTRY_CATALOG } from '@/lib/commerce/catalog.ts';
import { listOpportunities } from '@/lib/commerce/store.ts';
import { matchProductMedia } from '@/lib/commerce/mediaMatch.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const q = (sp.get('q') || '').trim().toLowerCase();
  const group = (sp.get('group') || 'All').trim();
  const country = (sp.get('country') || 'WW').trim().toUpperCase();
  const limitRaw = Number(sp.get('limit') || 24);
  const offsetRaw = Number(sp.get('offset') || 0);
  const limit = Number.isFinite(limitRaw) ? Math.min(100, Math.max(1, Math.floor(limitRaw))) : 24;
  const offset = Number.isFinite(offsetRaw) ? Math.max(0, Math.floor(offsetRaw)) : 0;

  // Build flat searchable entries from the 50-sector taxonomy
  const sectorItems = INDUSTRY_CATALOG.filter((s) => group === 'All' || s.group === group).flatMap((sector) =>
    sector.subcategories.flatMap((sub) =>
      sub.niches.map((niche) => {
        const media = matchProductMedia(`${niche} ${sub.name} ${sector.name}`);
        return {
          id: `${sector.id}:${niche.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
          type: 'niche' as const,
          title: niche,
          sectorId: sector.id,
          sector: sector.name,
          group: sector.group,
          subcategory: sub.name,
          seasonality: sector.seasonality,
          basis: sector.basis,
          country,
          mediaUrl: media?.url || null,
          mediaSource: media?.source || null,
        };
      }),
    ),
  );

  const filteredSectors = q
    ? sectorItems.filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.sector.toLowerCase().includes(q) ||
          item.subcategory.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q),
      )
    : sectorItems;

  const pageItems = filteredSectors.slice(offset, offset + limit);
  const opportunities = await listOpportunities({
    q: q || undefined,
  });

  return NextResponse.json({
    total: filteredSectors.length,
    sectorsTotal: INDUSTRY_CATALOG.length,
    offset,
    limit,
    hasMore: offset + limit < filteredSectors.length,
    country,
    group,
    items: pageItems,
    opportunityCount: opportunities.length,
    dataNotice: 'Taxonomy and benchmark indicators are estimated; external live API feeds report status at /api/commerce/intel/sources.',
  });
}
