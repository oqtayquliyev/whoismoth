import { NextRequest, NextResponse } from 'next/server';
import { currentUser } from '@/lib/session.ts';
import { getEntitlementsForUser, sanitizePublicEntitlements } from '@/lib/commerce/entitlements.ts';
import { listOpportunities } from '@/lib/commerce/store.ts';
import { computeMarginComparison } from '@/lib/commerce/globalTaxonomy.ts';
import { SUPPLIER_COMPARISON } from '@/lib/commerce/catalog.ts';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const user = await currentUser().catch(() => null);
  const entitlements = await getEntitlementsForUser(user?.id ?? null);
  const opps = await listOpportunities();
  const opp = opps.find((o) => o.id === id);
  if (!opp) {
    return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
  }

  const retail = Math.round((opp.price_min_cents + opp.price_max_cents) / 200);
  const supplierCost = Math.max(4, Math.round(opp.price_min_cents / 320));
  const shippingCost = 6;
  const adCost = Math.round(retail * 0.14);
  const margins = computeMarginComparison({
    retailPrice: retail,
    supplierCost,
    shippingCost,
    dutiesTaxPct: opp.country.toUpperCase() === 'DE' ? 19 : 15,
    returnsPct: 4,
    adCost,
    paymentFeePct: 2.9,
  });

  const suppliers = SUPPLIER_COMPARISON.map((s) => ({
    platform: s.platform,
    region: s.region,
    model: s.model,
    moq: s.moq,
    delivery: s.delivery,
    privateLabel: s.privateLabel,
    locked: !entitlements.canViewSupplierLinks,
    url: entitlements.canViewSupplierLinks ? `https://whoismoth.com/resources` : null,
  }));

  const competitorSummary = entitlements.canViewCompetitorReport
    ? {
        locked: false,
        note: 'Estimated channel saturation based on benchmark taxonomy — verify active listings before ordering inventory.',
        channels: [
          { channel: 'Independent DTC stores', shareLabel: 'Estimated moderate', avgPrice: `$${retail}` },
          { channel: 'Regional marketplaces', shareLabel: 'Estimated high', avgPrice: `$${Math.max(10, retail - 6)}` },
          { channel: 'Local specialty retail', shareLabel: 'Estimated low', avgPrice: `$${retail + 9}` },
        ],
      }
    : {
        locked: true,
        note: 'Sign in or start your 3-day free trial to unlock full competitor pricing breakdown.',
        channels: [],
      };

  return NextResponse.json({
    id: opp.id,
    title: opp.title,
    city: opp.city,
    country: opp.country,
    category: opp.category,
    classification: opp.data_status,
    confidence: opp.confidence,
    sourceName: opp.source_name,
    updatedAt: opp.source_date,
    tabs: {
      overview: {
        score: opp.overall_score,
        demandLabel: opp.demand_label,
        competitionLabel: opp.competition_label,
      },
      demand: {
        unit: 'Relative interest index (0–100)',
        range: 'Last 12 months',
        source: opp.source_name,
        updatedAt: opp.source_date,
        classification: opp.data_status,
        series: [42, 46, 51, 56, 62, 68, 72, 70, 66, 71, 74, Math.min(95, opp.metrics_json.scores.demand)],
      },
      cities: [
        { city: opp.city, country: opp.country, score: opp.overall_score, marginPct: opp.est_margin_pct },
        { city: 'Berlin', country: 'DE', score: Math.max(48, opp.overall_score - 3), marginPct: Math.max(22, opp.est_margin_pct - 2) },
        { city: 'Amsterdam', country: 'NL', score: Math.max(46, opp.overall_score - 5), marginPct: Math.max(21, opp.est_margin_pct - 3) },
        { city: 'London', country: 'GB', score: Math.max(45, opp.overall_score - 4), marginPct: Math.max(20, opp.est_margin_pct - 1) },
      ],
      pricing: {
        low: Math.round(opp.price_min_cents / 100),
        median: retail,
        high: Math.round(opp.price_max_cents / 100),
        supplierCost,
        competitorSummary,
      },
      suppliers,
      profit: {
        locked: !entitlements.canViewFullProfitModel,
        retailPrice: retail,
        supplierCost,
        shippingCost,
        adCost: entitlements.canViewFullProfitModel ? adCost : null,
        grossMarginPct: margins.grossMarginPct,
        netProfitAmount: entitlements.canViewFullProfitModel ? margins.netProfitAmount : null,
        netMarginPct: entitlements.canViewFullProfitModel ? margins.netMarginPct : null,
        taxPortion: entitlements.canViewFullProfitModel ? margins.taxPortion : null,
        paymentFee: entitlements.canViewFullProfitModel ? margins.paymentFee : null,
        returnsReserve: entitlements.canViewFullProfitModel ? margins.returnsReserve : null,
      },
    },
    entitlements: sanitizePublicEntitlements(entitlements),
  });
}
