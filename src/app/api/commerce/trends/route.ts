import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/session.ts';
import { getEntitlementsForUser, sanitizePublicEntitlements } from '@/lib/commerce/entitlements.ts';
import { getGlobalTrendCatalog, getTrendCatalogSummary, ISO_COUNTRIES } from '@/lib/commerce/globalTaxonomy.ts';
import { INDUSTRY_CATALOG } from '@/lib/commerce/catalog.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser().catch(() => null);
  const entitlements = await getEntitlementsForUser(user?.id ?? null);
  const sp = req.nextUrl.searchParams;

  const q = (sp.get('q') || '').trim().toLowerCase();
  const country = (sp.get('country') || 'WW').toUpperCase();
  const city = (sp.get('city') || '').trim().toLowerCase();
  const industry = (sp.get('industry') || '').trim().toLowerCase();
  const category = (sp.get('category') || '').trim().toLowerCase();
  const competition = (sp.get('competition') || '').trim().toLowerCase();
  const supplierCountry = (sp.get('supplierCountry') || '').trim().toLowerCase();
  const seasonality = (sp.get('seasonality') || '').trim().toLowerCase();
  const minGrowth = Number(sp.get('minGrowth') ?? -100);
  const minMargin = Number(sp.get('minMargin') ?? 0);
  const yearRoundOnly = sp.get('yearRound') === '1';
  const dropshipOnly = sp.get('dropshipping') === '1';
  const privateLabelOnly = sp.get('privateLabel') === '1';
  const sort = sp.get('sort') || 'score';

  let rows = [...getGlobalTrendCatalog()];

  if (country && country !== 'WW') {
    rows = rows.filter((r) => r.countryCode.toUpperCase() === country);
  }
  if (city) {
    rows = rows.filter((r) => r.city.toLowerCase().includes(city));
  }
  if (industry && industry !== 'all') {
    rows = rows.filter((r) => r.industryId.toLowerCase() === industry || r.industry.toLowerCase().includes(industry));
  }
  if (category && category !== 'all') {
    rows = rows.filter((r) => r.category.toLowerCase().includes(category));
  }
  if (competition && competition !== 'all') {
    rows = rows.filter((r) => r.competitionLabel.toLowerCase() === competition);
  }
  if (supplierCountry && supplierCountry !== 'all') {
    rows = rows.filter((r) => r.supplierCountry.toLowerCase().includes(supplierCountry));
  }
  if (seasonality && seasonality !== 'all') {
    rows = rows.filter((r) => r.seasonality.toLowerCase().includes(seasonality));
  }
  if (Number.isFinite(minGrowth) && minGrowth > -100) {
    rows = rows.filter((r) => r.demandGrowthPct >= minGrowth);
  }
  if (Number.isFinite(minMargin) && minMargin > 0) {
    rows = rows.filter((r) => r.grossMarginPct >= minMargin);
  }
  if (yearRoundOnly) rows = rows.filter((r) => r.yearRound);
  if (dropshipOnly) rows = rows.filter((r) => r.dropshipping);
  if (privateLabelOnly) rows = rows.filter((r) => r.privateLabel);
  if (q) {
    rows = rows.filter(
      (r) =>
        r.title.toLowerCase().includes(q) ||
        r.industry.toLowerCase().includes(q) ||
        r.category.toLowerCase().includes(q) ||
        r.city.toLowerCase().includes(q) ||
        r.countryName.toLowerCase().includes(q) ||
        r.targetCustomer.toLowerCase().includes(q),
    );
  }

  switch (sort) {
    case 'growth':
      rows.sort((a, b) => b.demandGrowthPct - a.demandGrowthPct);
      break;
    case 'margin':
      rows.sort((a, b) => b.grossMarginPct - a.grossMarginPct);
      break;
    case 'competition':
      rows.sort((a, b) => b.competitionScore - a.competitionScore);
      break;
    case 'supply': {
      const rank = { High: 3, Moderate: 2, Specialized: 1 };
      rows.sort((a, b) => rank[b.supplierAvailability] - rank[a.supplierAvailability] || b.opportunityScore - a.opportunityScore);
      break;
    }
    case 'newest':
      rows.sort((a, b) => b.id.localeCompare(a.id));
      break;
    default:
      rows.sort((a, b) => b.opportunityScore - a.opportunityScore);
  }

  const totalMatching = rows.length;
  const maxAllowed = entitlements.maxTrendResults;
  const sliced = rows.slice(0, maxAllowed).map((r) => ({
    ...r,
    // Strict server-side redaction: never leak supplier URLs unless entitled
    supplierUrlLocked: !entitlements.canViewSupplierLinks,
    supplierUrl: entitlements.canViewSupplierLinks ? r.supplierUrl : undefined,
    netProfitAmount: entitlements.canViewFullProfitModel ? r.netProfitAmount : null,
    netMarginPct: entitlements.canViewFullProfitModel ? r.netMarginPct : null,
  }));

  return NextResponse.json({
    items: sliced,
    totalMatching,
    lockedCount: Math.max(0, totalMatching - sliced.length),
    entitlements: sanitizePublicEntitlements(entitlements),
    inventory: getTrendCatalogSummary(),
    facets: {
      countries: ISO_COUNTRIES.map((c) => ({ iso2: c.iso2, name: c.name, cities: c.cities })),
      industries: INDUSTRY_CATALOG.map((i) => ({ id: i.id, name: i.name, group: i.group })),
      supplierCountries: ['China / EU hub', 'Germany / EU', 'Poland / EU', 'United States', 'Turkey', 'China / Global'],
    },
    dataNote:
      'All benchmark records explicitly report Estimated, AI hypothesis, or Insufficient data. External live sales figures are not fabricated.',
  });
}
