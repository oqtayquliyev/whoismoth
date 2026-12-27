// Regional market intelligence for Whoismoth v1.
// Scope: Germany (DE) — Bavaria / Munich, Berlin, Hamburg, North Rhine-Westphalia — travel accessories.
// Every metric explicitly declares Verified, Estimated, or AI hypothesis with source, date, and confidence.
import type { MarketOpportunity } from './types.ts';

export const SEED_OPPORTUNITIES: MarketOpportunity[] = [
  {
    id: 'opp-muc-carryon',
    country: 'DE',
    region: 'Bavaria',
    city: 'Munich',
    category: 'Travel accessories',
    title: 'Minimal Cabin Weekenders & Compression Sets',
    title_de: 'Minimalistische Kabinen-Weekender & Kompressionssets',
    summary: 'Compact, rail-and-flight-ready travel gear priced cleanly for frequent DACH weekenders and business commuters.',
    demand_label: 'Estimated',
    competition_label: 'Moderate',
    overall_score: 81,
    price_min_cents: 3400,
    price_max_cents: 8900,
    est_margin_pct: 31,
    data_status: 'Estimated',
    confidence: 'Medium',
    source_name: 'Whoismoth Demo Benchmark (v1)',
    source_date: '2026-12',
    metrics_json: {
      scores: { demand: 84, competition: 66, margin: 78, shipping: 86, regulation: 76, seasonality: 74, repeatPurchase: 68 },
      details: [
        { label: 'Target retail band', value: '€34–€89', status: 'Estimated', source: 'Demo DE catalog range', date: '2026-12', confidence: 'Medium' },
        { label: 'Est. VAT (Germany)', value: '19% standard', status: 'Verified', source: 'UStG standard rate', date: '2026-12', confidence: 'High' },
        { label: 'Packaging law', value: 'VerpackG required', status: 'Verified', source: 'LUCID / VerpackG', date: '2026-12', confidence: 'High' },
        { label: 'Repeat purchase angle', value: 'Add-on packing cubes', status: 'AI hypothesis', source: 'Model hypothesis', date: '2026-12', confidence: 'Low' },
      ],
      samplePrompt: 'Affordable premium travel accessories in Munich',
      recommendedProducts: ['Weekender Cabin Bag', 'Compression Packing Cubes', 'Tech Organizer Pouch'],
    },
  },
  {
    id: 'opp-muc-tech',
    country: 'DE',
    region: 'Bavaria',
    city: 'Munich',
    category: 'Travel accessories',
    title: 'Modular Cable & Tech Pouches for Rail Commuters',
    title_de: 'Modulare Kabel- & Tech-Taschen für Pendler',
    summary: 'Lightweight clamshell organizers designed for USB-C chargers, power banks, and noise-canceling headphones.',
    demand_label: 'Estimated',
    competition_label: 'High',
    overall_score: 76,
    price_min_cents: 2400,
    price_max_cents: 4900,
    est_margin_pct: 34,
    data_status: 'Estimated',
    confidence: 'Medium',
    source_name: 'Whoismoth Demo Benchmark (v1)',
    source_date: '2026-12',
    metrics_json: {
      scores: { demand: 80, competition: 54, margin: 82, shipping: 92, regulation: 80, seasonality: 85, repeatPurchase: 62 },
      details: [
        { label: 'Low parcel weight', value: 'Under 500 g', status: 'Estimated', source: 'Typical ballistic nylon pouch', date: '2026-12', confidence: 'Medium' },
        { label: 'Product safety', value: 'GPSR labeling req.', status: 'Verified', source: 'EU Reg. 2023/988', date: '2026-12', confidence: 'High' },
        { label: 'Differentiation angle', value: 'Matte neutral colors', status: 'AI hypothesis', source: 'Model hypothesis', date: '2026-12', confidence: 'Low' },
      ],
      samplePrompt: 'Minimal travel tech organizers for German commuters',
      recommendedProducts: ['Structured Tech Organizer', 'RFID Passport Wallet', 'Insulated Travel Flask'],
    },
  },
  {
    id: 'opp-ber-urban',
    country: 'DE',
    region: 'Berlin',
    city: 'Berlin',
    category: 'Travel accessories',
    title: 'Recycled-Fabric Daypack & RFID Essentials',
    title_de: 'Recycelte Daypacks & RFID-Reise-Essentials',
    summary: 'Repairable, subdued travel accessories positioned around durability and minimal branding for urban travelers.',
    demand_label: 'Estimated',
    competition_label: 'Moderate',
    overall_score: 78,
    price_min_cents: 2900,
    price_max_cents: 7900,
    est_margin_pct: 29,
    data_status: 'AI hypothesis',
    confidence: 'Low',
    source_name: 'Whoismoth Demo Benchmark (v1)',
    source_date: '2026-12',
    metrics_json: {
      scores: { demand: 79, competition: 63, margin: 72, shipping: 88, regulation: 74, seasonality: 78, repeatPurchase: 65 },
      details: [
        { label: 'Material claims', value: 'Verify certificates', status: 'Verified', source: 'EU Green Claims caution', date: '2026-12', confidence: 'High' },
        { label: 'Gift set potential', value: 'Bundle wallet + pouch', status: 'AI hypothesis', source: 'Model hypothesis', date: '2026-12', confidence: 'Low' },
      ],
      samplePrompt: 'Durable everyday travel essentials for Berlin',
      recommendedProducts: ['RFID Leather Passport Holder', 'Tech Organizer Pouch', 'Compression Packing Cubes'],
    },
  },
  {
    id: 'opp-ham-hydration',
    country: 'DE',
    region: 'Hamburg',
    city: 'Hamburg',
    category: 'Travel accessories',
    title: 'Insulated Stainless Travel Flasks & Carry Gear',
    title_de: 'Isolierte Edelstahl-Reiseflaschen & Zubehör',
    summary: 'Leak-proof matte stainless flasks paired with weather-resistant transit pouches built for rainy coastal trips.',
    demand_label: 'Estimated',
    competition_label: 'Moderate',
    overall_score: 74,
    price_min_cents: 2200,
    price_max_cents: 5800,
    est_margin_pct: 33,
    data_status: 'Estimated',
    confidence: 'Medium',
    source_name: 'Whoismoth Demo Benchmark (v1)',
    source_date: '2026-12',
    metrics_json: {
      scores: { demand: 75, competition: 60, margin: 79, shipping: 74, regulation: 68, seasonality: 70, repeatPurchase: 72 },
      details: [
        { label: 'Food contact test', value: 'LFGB / EU 1935/2004', status: 'Verified', source: 'EU food-contact rules', date: '2026-12', confidence: 'High' },
        { label: 'Breakage risk', value: 'Low (stainless)', status: 'Estimated', source: 'Category baseline', date: '2026-12', confidence: 'Medium' },
      ],
      samplePrompt: 'Weatherproof travel bottles and gear for Hamburg',
      recommendedProducts: ['Insulated Travel Flask', 'Weekender Cabin Bag', 'Compression Packing Cubes'],
    },
  },
  {
    id: 'opp-cgn-cubes',
    country: 'DE',
    region: 'North Rhine-Westphalia',
    city: 'Cologne',
    category: 'Travel accessories',
    title: 'Lightweight Compression Packing Cube Bundles',
    title_de: 'Leichte Kompressions-Packwürfel-Sets',
    summary: 'Easy-to-ship flat-packed bundles helping short-haul flyers avoid checked-baggage fees across Europe.',
    demand_label: 'Estimated',
    competition_label: 'Moderate',
    overall_score: 83,
    price_min_cents: 2900,
    price_max_cents: 6500,
    est_margin_pct: 36,
    data_status: 'Estimated',
    confidence: 'Medium',
    source_name: 'Whoismoth Demo Benchmark (v1)',
    source_date: '2026-12',
    metrics_json: {
      scores: { demand: 86, competition: 68, margin: 86, shipping: 95, regulation: 84, seasonality: 76, repeatPurchase: 66 },
      details: [
        { label: 'Return rate note', value: 'Verify zipper spec', status: 'AI hypothesis', source: 'Sample review advice', date: '2026-12', confidence: 'Low' },
        { label: 'Flat-pack shipping', value: 'Fits German Maxibrief', status: 'Estimated', source: 'Deutsche Post sizing', date: '2026-12', confidence: 'Medium' },
      ],
      samplePrompt: 'Carry-on packing cube sets for Cologne and EU flyers',
      recommendedProducts: ['Compression Packing Cubes (Set of 3)', 'Tech Organizer Pouch', 'RFID Passport Wallet'],
    },
  },
  {
    id: 'opp-fra-business',
    country: 'DE',
    region: 'Hesse',
    city: 'Frankfurt',
    category: 'Travel accessories',
    title: 'Executive Leather Passport & Boarding Kits',
    title_de: 'Leder-Reisepasshüllen & Business-Sets',
    summary: 'Slim saddle-brown RFID passport holders and card folios tailored to frequent corporate airport travelers.',
    demand_label: 'Estimated',
    competition_label: 'Low–Moderate',
    overall_score: 79,
    price_min_cents: 3200,
    price_max_cents: 7400,
    est_margin_pct: 38,
    data_status: 'AI hypothesis',
    confidence: 'Low',
    source_name: 'Whoismoth Demo Benchmark (v1)',
    source_date: '2026-12',
    metrics_json: {
      scores: { demand: 74, competition: 76, margin: 88, shipping: 94, regulation: 78, seasonality: 86, repeatPurchase: 60 },
      details: [
        { label: 'Leather labeling', value: 'Verify material grade', status: 'Verified', source: 'GPSR / labeling law', date: '2026-12', confidence: 'High' },
        { label: 'Gifting season', value: 'Q4 corporate bump', status: 'AI hypothesis', source: 'Model hypothesis', date: '2026-12', confidence: 'Low' },
      ],
      samplePrompt: 'Refined leather travel wallets and organizers for Frankfurt business travelers',
      recommendedProducts: ['RFID Leather Passport Holder', 'Weekender Cabin Bag', 'Structured Tech Organizer'],
    },
  },
];

export const REGIONS_LIST = [
  { country: 'DE', region: 'All Germany', city: '' },
  { country: 'DE', region: 'Bavaria', city: 'Munich' },
  { country: 'DE', region: 'Berlin', city: 'Berlin' },
  { country: 'DE', region: 'Hamburg', city: 'Hamburg' },
  { country: 'DE', region: 'North Rhine-Westphalia', city: 'Cologne' },
  { country: 'DE', region: 'Hesse', city: 'Frankfurt' },
];

export function filterOpportunities(
  list: MarketOpportunity[],
  opts: { region?: string; city?: string; sort?: string; q?: string },
): MarketOpportunity[] {
  let out = [...list];
  if (opts.region && opts.region !== 'All Germany') {
    out = out.filter((o) => o.region.toLowerCase() === opts.region!.toLowerCase());
  }
  if (opts.city) {
    out = out.filter((o) => o.city.toLowerCase() === opts.city!.toLowerCase());
  }
  if (opts.q?.trim()) {
    const needle = opts.q.trim().toLowerCase();
    out = out.filter(
      (o) =>
        o.title.toLowerCase().includes(needle) ||
        o.title_de.toLowerCase().includes(needle) ||
        o.summary.toLowerCase().includes(needle) ||
        o.city.toLowerCase().includes(needle) ||
        o.region.toLowerCase().includes(needle),
    );
  }
  switch (opts.sort) {
    case 'margin':
      out.sort((a, b) => b.est_margin_pct - a.est_margin_pct);
      break;
    case 'competition':
      out.sort((a, b) => b.metrics_json.scores.competition - a.metrics_json.scores.competition);
      break;
    case 'price':
      out.sort((a, b) => a.price_min_cents - b.price_min_cents);
      break;
    default:
      out.sort((a, b) => b.overall_score - a.overall_score);
  }
  return out;
}
