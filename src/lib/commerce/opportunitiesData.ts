// Scalable Global Store Opportunity Marketplace model.
// Every record combines: Product + Customer Segment + Geography + Rationale + Cost Breakdown + Reliability State.
// Honest labeling: never fabricates live sales volume, search volume counts, or verified supplier contracts.

export type OpportunityDataState =
  | 'Verified data'
  | 'Observed data'
  | 'Estimated'
  | 'AI hypothesis'
  | 'Insufficient data';

export type TrendDirection = 'Rising' | 'Steady' | 'Seasonal' | 'Unclear';

export interface OpportunityCostBreakdown {
  currency: string;
  currencySymbol: string;
  retailPrice: number;
  productCost: number;
  shippingCost: number;
  paymentFeePct: number;
  taxPct: number;
  returnsPct: number;
  adSpend: number;
  includesTaxNote: string;
}

export interface OpportunityScoreComponent {
  label: string;
  score: number;
  note: string;
  state: OpportunityDataState;
}

export interface GlobalOpportunity {
  id: string;
  title: string;
  shortTitle: string;
  industry: string;
  subcategory: string;
  customerSegment: string;
  continent: string;
  countryCode: string;
  country: string;
  region: string;
  city: string;
  language: string;
  currency: string;
  currencySymbol: string;
  priceMin: number;
  priceMax: number;
  grossMarginPct: number;
  score: number;
  demandLabel: 'Strong' | 'Moderate' | 'Emerging' | 'Insufficient data';
  competitionLabel: 'Low' | 'Moderate' | 'High' | 'Unknown';
  trendDirection: TrendDirection;
  seasonality: string;
  confidence: 'High' | 'Medium' | 'Low';
  dataState: OpportunityDataState;
  sourceName: string;
  updatedAt: string;
  rationale: string;
  positioning: string;
  shippingSuitability: string;
  suggestedProducts: { title: string; role: string; estRetail: number }[];
  supplierChannels: { name: string; region: string; moq: string; delivery: string; dropship: boolean; privateLabel: boolean }[];
  costBreakdown: OpportunityCostBreakdown;
  scoreComponents: OpportunityScoreComponent[];
  searchInterestSeries: number[]; // Normalized 0–100 relative scale (estimated), 12 months
  competitorPricePoints: { label: string; low: number; median: number; high: number; listingsObserved: string; date: string };
  generationPrompt: string;
}

export interface RegionalIntelligenceSummary {
  code: string;
  name: string;
  currency: string;
  language: string;
  popularCategories: string[];
  shippingNote: string;
  seasonalityNote: string;
  shoppingBehaviour: string;
  dataNote: string;
}

export const REGIONAL_PROFILES: Record<string, RegionalIntelligenceSummary> = {
  WW: {
    code: 'WW',
    name: 'Worldwide',
    currency: 'USD / Local',
    language: 'Localized per store',
    popularCategories: ['Home organization', 'Pet travel', 'Desk setup', 'Travel gear'],
    shippingNote: 'Lightweight under 500 g ships cross-border cleanly',
    seasonalityNote: 'Varies by hemisphere and holiday calendar',
    shoppingBehaviour: 'Compare local currency pricing and delivery window expectations',
    dataNote: 'Multi-region benchmark summaries · Select a country for local notes',
  },
  DE: {
    code: 'DE',
    name: 'Germany',
    currency: 'EUR (€)',
    language: 'German / English',
    popularCategories: ['Travel gear', 'Compact kitchen', 'Cycling', 'Home office'],
    shippingNote: 'Flat-pack parcels fit low-cost domestic parcel tiers',
    seasonalityNote: 'Travel peaks May–Aug; gifting Nov–Dec',
    shoppingBehaviour: 'High expectation of transparent pricing, clear returns, and material specs',
    dataNote: 'Benchmark model · Live search feeds connect when API key is enabled',
  },
  GB: {
    code: 'GB',
    name: 'United Kingdom',
    currency: 'GBP (£)',
    language: 'English',
    popularCategories: ['Pet travel', 'Home storage', 'Coffee gear', 'Outdoor'],
    shippingNote: 'Strong domestic 48h parcel expectation',
    seasonalityNote: 'Rain-ready gear year-round; Q4 gifting spike',
    shoppingBehaviour: 'Free delivery thresholds and bundle pricing convert consistently',
    dataNote: 'Benchmark model · Verify UK VAT and duty rules before import',
  },
  US: {
    code: 'US',
    name: 'United States',
    currency: 'USD ($)',
    language: 'English',
    popularCategories: ['Kitchen storage', 'Pet supplies', 'Desk tech', 'Outdoor'],
    shippingNote: 'Domestic warehouse fulfillment strongly favored for conversion',
    seasonalityNote: 'Back-to-school Aug, peak Q4 holiday season',
    shoppingBehaviour: 'Expects clear bundle value and fast shipping estimates',
    dataNote: 'Benchmark model · High competition in broad terms; niche down by use case',
  },
  AE: {
    code: 'AE',
    name: 'United Arab Emirates',
    currency: 'AED',
    language: 'Arabic / English',
    popularCategories: ['Specialty coffee', 'Car accessories', 'Travel gear', 'Home fragrance'],
    shippingNote: 'Fast courier hubs in Dubai & Abu Dhabi',
    seasonalityNote: 'Indoor lifestyle peaks May–Sep; outdoor Oct–Mar',
    shoppingBehaviour: 'Premium presentation and same/next-day delivery expectation',
    dataNote: 'Insufficient live data for some sub-niches — verify before stocking',
  },
  CA: {
    code: 'CA',
    name: 'Canada',
    currency: 'CAD ($)',
    language: 'English / French',
    popularCategories: ['Desk organization', 'Winter travel', 'Pet gear', 'Camping'],
    shippingNote: 'Account for higher domestic transit distances',
    seasonalityNote: 'Strong winter & summer seasonal split',
    shoppingBehaviour: 'Clear duty-free/domestic shipping disclosure reduces cart drop-off',
    dataNote: 'Benchmark model · Bilingual considerations for Quebec',
  },
  NL: {
    code: 'NL',
    name: 'Netherlands',
    currency: 'EUR (€)',
    language: 'Dutch / English',
    popularCategories: ['Indoor gardening', 'Cycling', 'Small-space living', 'Coffee'],
    shippingNote: 'Dense parcel hub ideal for EU cross-border dispatch',
    seasonalityNote: 'Gardening & cycling peak Mar–Aug',
    shoppingBehaviour: 'Practical, minimal design positioning performs cleanly',
    dataNote: 'Benchmark model · Local payment preferences matter at checkout',
  },
  FR: {
    code: 'FR',
    name: 'France',
    currency: 'EUR (€)',
    language: 'French',
    popularCategories: ['Cycling', 'Kitchen dining', 'Travel cases', 'Personal care'],
    shippingNote: 'Pickup-point delivery widely expected',
    seasonalityNote: 'Holiday travel surge Jul–Aug',
    shoppingBehaviour: 'Localized French copy and clear origin details build trust',
    dataNote: 'Benchmark model · Avoid direct literal machine translation',
  },
  JP: {
    code: 'JP',
    name: 'Japan',
    currency: 'JPY (¥)',
    language: 'Japanese',
    popularCategories: ['Small apartment storage', 'Desk tools', 'Stationery', 'Coffee'],
    shippingNote: 'Ultra-compact packaging preferred for apartment delivery',
    seasonalityNote: 'New-year home reset & spring moving peaks',
    shoppingBehaviour: 'Very high quality, finish, and dimension-spec expectations',
    dataNote: 'Insufficient live data for pricing comps — local review required',
  },
  AZ: {
    code: 'AZ',
    name: 'Azerbaijan',
    currency: 'AZN (₼)',
    language: 'Azerbaijani / English',
    popularCategories: ['Mobile accessories', 'Home organization', 'Gifts', 'Coffee tools'],
    shippingNote: 'Consolidate shipments via regional hubs or local courier',
    seasonalityNote: 'Spring holiday (Mar) and winter gifting peaks',
    shoppingBehaviour: 'Visual social-first discovery and clear courier COD/payment terms',
    dataNote: 'Insufficient live data — model concept only until local validation',
  },
};

export const GLOBAL_OPPORTUNITIES: GlobalOpportunity[] = [
  {
    id: 'muc-travel-accessories',
    title: 'Modular travel organizers for rail & cabin commuters',
    shortTitle: 'Modular Travel Organizers',
    industry: 'Travel',
    subcategory: 'Packing & Tech Organization',
    customerSegment: 'Frequent business & weekend rail travelers',
    continent: 'Europe',
    countryCode: 'DE',
    country: 'Germany',
    region: 'Bavaria',
    city: 'Munich',
    language: 'German / English',
    currency: 'EUR',
    currencySymbol: '€',
    priceMin: 29,
    priceMax: 65,
    grossMarginPct: 54,
    score: 82,
    demandLabel: 'Strong',
    competitionLabel: 'Moderate',
    trendDirection: 'Rising',
    seasonality: 'Peak May–Aug',
    confidence: 'Medium',
    dataState: 'Estimated',
    sourceName: 'Whoismoth market model',
    updatedAt: '2026-12',
    rationale: 'Compact, carry-on-compliant bundles reduce checked baggage fees across European rail and short-haul flights.',
    positioning: 'Quiet, matte neutral travel tools built to last beyond single seasons.',
    shippingSuitability: 'Flat-pack under 500 g — low return damage risk',
    suggestedProducts: [
      { title: 'Compression Packing Cubes (3-Pack)', role: 'Core bundle', estRetail: 38 },
      { title: 'Clamshell Tech Cable Pouch', role: 'Cross-sell', estRetail: 29 },
      { title: 'Slim RFID Passport Sleeve', role: 'Margin lift', estRetail: 32 },
      { title: 'Carry-On Weekender Bag', role: 'Hero SKU', estRetail: 65 },
    ],
    supplierChannels: [
      { name: 'CJdropshipping', region: 'EU / China hubs', moq: '1 unit', delivery: '5–12 days', dropship: true, privateLabel: true },
      { name: 'BigBuy', region: 'Europe', moq: '1–6 units', delivery: '2–5 days', dropship: true, privateLabel: false },
      { name: 'Alibaba OEM', region: 'Global factory', moq: '100–300 units', delivery: '18–32 days', dropship: false, privateLabel: true },
    ],
    costBreakdown: {
      currency: 'EUR',
      currencySymbol: '€',
      retailPrice: 45,
      productCost: 11.5,
      shippingCost: 5.5,
      paymentFeePct: 2.9,
      taxPct: 19,
      returnsPct: 5,
      adSpend: 7,
      includesTaxNote: 'Gross margin (before ads/tax/returns) shown separately from contribution profit.',
    },
    scoreComponents: [
      { label: 'Demand', score: 84, note: 'Steady travel-accessory search interest across DACH markets.', state: 'Estimated' },
      { label: 'Competition', score: 66, note: 'Moderate headroom when positioned for rail commuters rather than generic luggage.', state: 'Estimated' },
      { label: 'Pricing', score: 80, note: 'Supports €29–€65 bundle retail without heavy discounting.', state: 'Estimated' },
      { label: 'Shipping', score: 90, note: 'Lightweight, non-fragile textile goods keep fulfilment predictable.', state: 'Estimated' },
    ],
    searchInterestSeries: [46, 48, 55, 64, 78, 92, 95, 86, 68, 58, 60, 66],
    competitorPricePoints: { label: 'DACH travel organizer range', low: 22, median: 44, high: 88, listingsObserved: 'Estimate only', date: '2026-12' },
    generationPrompt: 'Modular travel organizers and compression sets for Munich rail and flight commuters',
  },
  {
    id: 'ber-kitchen-storage',
    title: 'Compact magnetic kitchen storage for small apartments',
    shortTitle: 'Compact Kitchen Storage',
    industry: 'Home & Kitchen',
    subcategory: 'Kitchen Storage',
    customerSegment: 'Urban renters with limited counter space',
    continent: 'Europe',
    countryCode: 'DE',
    country: 'Germany',
    region: 'Berlin',
    city: 'Berlin',
    language: 'German / English',
    currency: 'EUR',
    currencySymbol: '€',
    priceMin: 24,
    priceMax: 58,
    grossMarginPct: 51,
    score: 80,
    demandLabel: 'Strong',
    competitionLabel: 'Moderate',
    trendDirection: 'Steady',
    seasonality: 'Year-round',
    confidence: 'Medium',
    dataState: 'Estimated',
    sourceName: 'Whoismoth market model',
    updatedAt: '2026-12',
    rationale: 'Dense apartment living drives demand for no-drill, magnetic, and vertical spice/jar systems.',
    positioning: 'Clean powder-coated steel organizers sized for compact European kitchens.',
    shippingSuitability: 'Flat boxed steel — verify packaging foam corners',
    suggestedProducts: [
      { title: 'Magnetic Fridge Spice Rack (Set of 2)', role: 'Hero SKU', estRetail: 34 },
      { title: 'Stackable Pantry Canisters', role: 'Bundle', estRetail: 46 },
      { title: 'Under-Shelf Paper Towel Mount', role: 'Add-on', estRetail: 24 },
    ],
    supplierChannels: [
      { name: 'CJdropshipping', region: 'EU / Global', moq: '1 unit', delivery: '6–12 days', dropship: true, privateLabel: true },
      { name: 'Faire / EU Wholesale', region: 'Europe', moq: '12 units', delivery: '3–7 days', dropship: false, privateLabel: false },
    ],
    costBreakdown: {
      currency: 'EUR',
      currencySymbol: '€',
      retailPrice: 39,
      productCost: 11,
      shippingCost: 6,
      paymentFeePct: 2.9,
      taxPct: 19,
      returnsPct: 4,
      adSpend: 6,
      includesTaxNote: 'Gross margin excludes VAT, ads, payment fees, and returns.',
    },
    scoreComponents: [
      { label: 'Demand', score: 82, note: 'Year-round small-apartment organization need.', state: 'Estimated' },
      { label: 'Competition', score: 62, note: 'Generic plastic bins are crowded; matte steel sets retain margin.', state: 'Estimated' },
      { label: 'Pricing', score: 78, note: 'Strong multi-piece set upsell window.', state: 'Estimated' },
      { label: 'Shipping', score: 76, note: 'Heavier magnets raise parcel weight above textiles.', state: 'Estimated' },
    ],
    searchInterestSeries: [64, 62, 66, 68, 65, 63, 62, 64, 72, 74, 78, 70],
    competitorPricePoints: { label: 'Magnetic kitchen organizer range', low: 19, median: 38, high: 74, listingsObserved: 'Estimate only', date: '2026-12' },
    generationPrompt: 'Compact matte steel kitchen storage for small Berlin apartments',
  },
  {
    id: 'lon-pet-travel',
    title: 'Portable pet travel hydration & car comfort gear',
    shortTitle: 'Pet Travel Gear',
    industry: 'Pet Care',
    subcategory: 'Pet Travel',
    customerSegment: 'Urban dog owners taking weekend trips',
    continent: 'Europe',
    countryCode: 'GB',
    country: 'United Kingdom',
    region: 'Greater London',
    city: 'London',
    language: 'English',
    currency: 'GBP',
    currencySymbol: '£',
    priceMin: 18,
    priceMax: 52,
    grossMarginPct: 58,
    score: 84,
    demandLabel: 'Strong',
    competitionLabel: 'Moderate',
    trendDirection: 'Rising',
    seasonality: 'Peak Apr–Sep',
    confidence: 'Medium',
    dataState: 'Estimated',
    sourceName: 'Whoismoth market model',
    updatedAt: '2026-12',
    rationale: 'High urban pet ownership combined with pub/park/train culture supports spill-free portable hydration and washable mats.',
    positioning: 'Durable, muted-color walking and transit accessories designed for city dog owners.',
    shippingSuitability: 'Lightweight BPA-free bottles and rolled silicone mats',
    suggestedProducts: [
      { title: 'One-Hand Travel Water Flask', role: 'Hero SKU', estRetail: 22 },
      { title: 'Collapsible Silicone Travel Bowl', role: 'Add-on', estRetail: 18 },
      { title: 'Washable Rear Seat Protector', role: 'High ticket', estRetail: 52 },
    ],
    supplierChannels: [
      { name: 'Spocket', region: 'UK / EU', moq: '1 unit', delivery: '3–7 days', dropship: true, privateLabel: false },
      { name: 'CJdropshipping', region: 'UK warehouse', moq: '1 unit', delivery: '4–8 days', dropship: true, privateLabel: true },
    ],
    costBreakdown: {
      currency: 'GBP',
      currencySymbol: '£',
      retailPrice: 32,
      productCost: 7.5,
      shippingCost: 4.5,
      paymentFeePct: 2.9,
      taxPct: 20,
      returnsPct: 4,
      adSpend: 6,
      includesTaxNote: 'Check UK food-contact compliance for bowls/flasks.',
    },
    scoreComponents: [
      { label: 'Demand', score: 86, note: 'Strong repeat purchase and gifting demand.', state: 'Estimated' },
      { label: 'Competition', score: 68, note: 'Room for cohesive neutral-toned brand positioning.', state: 'Estimated' },
      { label: 'Pricing', score: 84, note: 'Healthy bundle margin on flask + bowl + leash pouch.', state: 'Estimated' },
      { label: 'Shipping', score: 88, note: 'Compact, low-breakage parcel footprint.', state: 'Estimated' },
    ],
    searchInterestSeries: [52, 54, 62, 74, 84, 88, 90, 86, 70, 62, 58, 64],
    competitorPricePoints: { label: 'UK pet travel range', low: 14, median: 30, high: 64, listingsObserved: 'Estimate only', date: '2026-12' },
    generationPrompt: 'Minimal pet travel hydration bottles and car gear for London dog owners',
  },
  {
    id: 'tor-desk-organization',
    title: 'Modular cable & standing-desk organization kits',
    shortTitle: 'Desk Cable Systems',
    industry: 'Desk & Tech',
    subcategory: 'Cable Management',
    customerSegment: 'Remote engineers & designers',
    continent: 'North America',
    countryCode: 'CA',
    country: 'Canada',
    region: 'Ontario',
    city: 'Toronto',
    language: 'English / French',
    currency: 'CAD',
    currencySymbol: 'C$',
    priceMin: 35,
    priceMax: 85,
    grossMarginPct: 49,
    score: 79,
    demandLabel: 'Moderate',
    competitionLabel: 'Moderate',
    trendDirection: 'Steady',
    seasonality: 'Peak Jan & Sep',
    confidence: 'Medium',
    dataState: 'Estimated',
    sourceName: 'Whoismoth market model',
    updatedAt: '2026-12',
    rationale: 'Hybrid work sustains steady demand for clean under-desk cable routing without drilling.',
    positioning: 'Architectural desk utility with exact compatibility dimensions.',
    shippingSuitability: 'Flat metal trays ship cleanly; low size-return rate',
    suggestedProducts: [
      { title: 'Clamp Under-Desk Cable Tray', role: 'Hero SKU', estRetail: 54 },
      { title: 'Magnetic Cord Clips (6-Pack)', role: 'Add-on', estRetail: 35 },
      { title: 'Wool Felt Desk Mat', role: 'Bundle', estRetail: 62 },
    ],
    supplierChannels: [
      { name: 'CJdropshipping', region: 'US / CA hubs', moq: '1 unit', delivery: '5–10 days', dropship: true, privateLabel: true },
      { name: 'Alibaba OEM', region: 'Asia factory', moq: '100 units', delivery: '20–35 days', dropship: false, privateLabel: true },
    ],
    costBreakdown: {
      currency: 'CAD',
      currencySymbol: 'C$',
      retailPrice: 58,
      productCost: 16.5,
      shippingCost: 9.5,
      paymentFeePct: 2.9,
      taxPct: 13,
      returnsPct: 4,
      adSpend: 8,
      includesTaxNote: 'Gross margin excludes HST, ad spend, fees, and returns.',
    },
    scoreComponents: [
      { label: 'Demand', score: 78, note: 'Consistent hybrid-work upgrade demand.', state: 'Estimated' },
      { label: 'Competition', score: 60, note: 'Spec clarity and aesthetic matching reduce price competition.', state: 'Estimated' },
      { label: 'Pricing', score: 82, note: 'Higher AOV supports paid acquisition better than low-ticket clips.', state: 'Estimated' },
      { label: 'Shipping', score: 84, note: 'Rigid boxes with predictable dimensional weight.', state: 'Estimated' },
    ],
    searchInterestSeries: [72, 68, 64, 60, 58, 56, 58, 64, 78, 76, 82, 74],
    competitorPricePoints: { label: 'Desk cable kit range', low: 25, median: 56, high: 110, listingsObserved: 'Estimate only', date: '2026-12' },
    generationPrompt: 'Modular under-desk cable management kits for remote workers in Toronto',
  },
  {
    id: 'ams-indoor-gardening',
    title: 'Balcony & indoor plant care accessories',
    shortTitle: 'Indoor Plant Care',
    industry: 'Garden & Plant',
    subcategory: 'Indoor Plants',
    customerSegment: 'Apartment plant collectors',
    continent: 'Europe',
    countryCode: 'NL',
    country: 'Netherlands',
    region: 'North Holland',
    city: 'Amsterdam',
    language: 'Dutch / English',
    currency: 'EUR',
    currencySymbol: '€',
    priceMin: 16,
    priceMax: 44,
    grossMarginPct: 61,
    score: 81,
    demandLabel: 'Strong',
    competitionLabel: 'Low',
    trendDirection: 'Seasonal',
    seasonality: 'Peak Mar–Jun',
    confidence: 'Medium',
    dataState: 'Estimated',
    sourceName: 'Whoismoth market model',
    updatedAt: '2026-12',
    rationale: 'Strong plant-ownership culture and compact canal apartments favor self-watering stakes, vine clips, and clean potting mats.',
    positioning: 'Tactile ceramic and recycled-resin care tools that sit neatly in living rooms.',
    shippingSuitability: 'Protect ceramic stakes carefully; light mats ship easily',
    suggestedProducts: [
      { title: 'Self-Watering Terracotta Stakes (4-Pack)', role: 'Hero SKU', estRetail: 26 },
      { title: 'Invisible Vine Wall Clips', role: 'Add-on', estRetail: 16 },
      { title: 'Foldable Repotting Mat', role: 'Bundle', estRetail: 28 },
    ],
    supplierChannels: [
      { name: 'BigBuy', region: 'EU warehouse', moq: '1 unit', delivery: '2–5 days', dropship: true, privateLabel: false },
      { name: 'Faire', region: 'Europe', moq: '12 units', delivery: '3–7 days', dropship: false, privateLabel: false },
    ],
    costBreakdown: {
      currency: 'EUR',
      currencySymbol: '€',
      retailPrice: 28,
      productCost: 6.5,
      shippingCost: 4.5,
      paymentFeePct: 2.9,
      taxPct: 21,
      returnsPct: 4,
      adSpend: 5,
      includesTaxNote: 'Gross margin before VAT, ads, payment fees, and returns.',
    },
    scoreComponents: [
      { label: 'Demand', score: 80, note: 'Strong seasonal spike every spring across Northern Europe.', state: 'Estimated' },
      { label: 'Competition', score: 78, note: 'Fewer cohesive modern accessory brands vs generic hardware listings.', state: 'Estimated' },
      { label: 'Pricing', score: 76, note: 'Works best as multi-item care starter bundles.', state: 'Estimated' },
      { label: 'Shipping', score: 82, note: 'Compact parcels once ceramic padding is tested.', state: 'Estimated' },
    ],
    searchInterestSeries: [34, 42, 66, 86, 94, 88, 72, 62, 54, 44, 38, 36],
    competitorPricePoints: { label: 'Indoor plant tool range', low: 12, median: 26, high: 52, listingsObserved: 'Estimate only', date: '2026-12' },
    generationPrompt: 'Minimal indoor plant care tools and repotting mats for Amsterdam apartments',
  },
  {
    id: 'dxb-specialty-coffee',
    title: 'Precision pour-over & travel coffee accessories',
    shortTitle: 'Specialty Coffee Gear',
    industry: 'Home & Kitchen',
    subcategory: 'Coffee Accessories',
    customerSegment: 'Home espresso & pour-over enthusiasts',
    continent: 'Middle East',
    countryCode: 'AE',
    country: 'United Arab Emirates',
    region: 'Dubai',
    city: 'Dubai',
    language: 'English / Arabic',
    currency: 'AED',
    currencySymbol: 'AED ',
    priceMin: 95,
    priceMax: 290,
    grossMarginPct: 52,
    score: 77,
    demandLabel: 'Emerging',
    competitionLabel: 'Moderate',
    trendDirection: 'Rising',
    seasonality: 'Peak Oct–Mar',
    confidence: 'Low',
    dataState: 'AI hypothesis',
    sourceName: 'Whoismoth market model',
    updatedAt: '2026-12',
    rationale: 'Active specialty-cafe scene in Dubai supports premium gifting and travel brewing kits priced above entry-level marketplaces.',
    positioning: 'Precision brushed-steel and walnut accessories for daily brewing rituals.',
    shippingSuitability: 'Compact non-electrical tools avoid plug/voltage barriers',
    suggestedProducts: [
      { title: 'Insulated Travel Pour-Over Tumbler', role: 'Hero SKU', estRetail: 165 },
      { title: 'Magnetic Dosing Funnel', role: 'Add-on', estRetail: 95 },
      { title: 'Hard-Shell Grinder Travel Case', role: 'Bundle', estRetail: 210 },
    ],
    supplierChannels: [
      { name: 'Alibaba OEM', region: 'Global factory', moq: '50–100 units', delivery: '14–28 days', dropship: false, privateLabel: true },
      { name: 'CJdropshipping', region: 'Global', moq: '1 unit', delivery: '7–14 days', dropship: true, privateLabel: true },
    ],
    costBreakdown: {
      currency: 'AED',
      currencySymbol: 'AED ',
      retailPrice: 175,
      productCost: 52,
      shippingCost: 24,
      paymentFeePct: 2.9,
      taxPct: 5,
      returnsPct: 4,
      adSpend: 28,
      includesTaxNote: 'Hypothesis pricing — verify live UAE marketplace comps before ordering.',
    },
    scoreComponents: [
      { label: 'Demand', score: 74, note: 'Model hypothesis based on regional cafe growth; verify locally.', state: 'AI hypothesis' },
      { label: 'Competition', score: 70, note: 'Curated local bundles stand out from fragmented imports.', state: 'AI hypothesis' },
      { label: 'Pricing', score: 85, note: 'Higher AOV accommodates premium courier expectations.', state: 'Estimated' },
      { label: 'Shipping', score: 84, note: 'Manual metal/silicone gear needs no electrical certs.', state: 'Estimated' },
    ],
    searchInterestSeries: [78, 76, 70, 58, 48, 44, 42, 46, 58, 72, 84, 88],
    competitorPricePoints: { label: 'Dubai coffee gear estimate', low: 65, median: 160, high: 340, listingsObserved: 'Not yet collected', date: '2026-12' },
    generationPrompt: 'Minimal specialty pour-over and travel coffee gear for Dubai enthusiasts',
  },
  {
    id: 'par-cycling-commute',
    title: 'Weatherproof urban cycling bags & commuter kits',
    shortTitle: 'Urban Cycling Gear',
    industry: 'Transit & Travel',
    subcategory: 'Cycling Accessories',
    customerSegment: 'Daily city bike commuters',
    continent: 'Europe',
    countryCode: 'FR',
    country: 'France',
    region: 'Île-de-France',
    city: 'Paris',
    language: 'French / English',
    currency: 'EUR',
    currencySymbol: '€',
    priceMin: 26,
    priceMax: 72,
    grossMarginPct: 50,
    score: 78,
    demandLabel: 'Strong',
    competitionLabel: 'Moderate',
    trendDirection: 'Rising',
    seasonality: 'Peak Apr–Sep',
    confidence: 'Medium',
    dataState: 'Estimated',
    sourceName: 'Whoismoth market model',
    updatedAt: '2026-12',
    rationale: 'Expanded urban bike lane networks create sustained demand for sleek frame pouches and reflective commuter essentials.',
    positioning: 'Tailored urban commuter accessories that look right off the bike too.',
    shippingSuitability: 'Flat pouches and clips keep cross-border costs low',
    suggestedProducts: [
      { title: 'Waterproof Top-Tube Pouch', role: 'Hero SKU', estRetail: 42 },
      { title: 'Reflective Trouser Ankle Straps', role: 'Add-on', estRetail: 26 },
      { title: 'Convertible Handlebar Sling', role: 'Bundle', estRetail: 72 },
    ],
    supplierChannels: [
      { name: 'BigBuy', region: 'EU warehouse', moq: '1 unit', delivery: '3–6 days', dropship: true, privateLabel: false },
      { name: 'CJdropshipping', region: 'EU / Global', moq: '1 unit', delivery: '6–12 days', dropship: true, privateLabel: true },
    ],
    costBreakdown: {
      currency: 'EUR',
      currencySymbol: '€',
      retailPrice: 46,
      productCost: 14,
      shippingCost: 6,
      paymentFeePct: 2.9,
      taxPct: 20,
      returnsPct: 5,
      adSpend: 7,
      includesTaxNote: 'Gross margin before VAT, ads, payment fees, and returns.',
    },
    scoreComponents: [
      { label: 'Demand', score: 80, note: 'Steady urban bike commuting adoption.', state: 'Estimated' },
      { label: 'Competition', score: 66, note: 'Performance gear is saturated; everyday commuter aesthetics stay open.', state: 'Estimated' },
      { label: 'Pricing', score: 78, note: 'Solid mid-ticket range for rainproof materials.', state: 'Estimated' },
      { label: 'Shipping', score: 86, note: 'Light, durable textile products.', state: 'Estimated' },
    ],
    searchInterestSeries: [44, 48, 60, 74, 86, 90, 82, 76, 80, 68, 52, 46],
    competitorPricePoints: { label: 'Urban cycling pouch range', low: 19, median: 44, high: 95, listingsObserved: 'Estimate only', date: '2026-12' },
    generationPrompt: 'Sleek weatherproof urban cycling commuter pouches and reflective gear for Paris',
  },
  {
    id: 'nyc-home-organization',
    title: 'Vertical small-space storage for studio apartments',
    shortTitle: 'Small-Space Storage',
    industry: 'Home & Kitchen',
    subcategory: 'Home Organization',
    customerSegment: 'City studio & roommate apartment dwellers',
    continent: 'North America',
    countryCode: 'US',
    country: 'United States',
    region: 'New York',
    city: 'New York',
    language: 'English',
    currency: 'USD',
    currencySymbol: '$',
    priceMin: 28,
    priceMax: 78,
    grossMarginPct: 55,
    score: 83,
    demandLabel: 'Strong',
    competitionLabel: 'High',
    trendDirection: 'Steady',
    seasonality: 'Peak Jan & Aug',
    confidence: 'Medium',
    dataState: 'Estimated',
    sourceName: 'Whoismoth market model',
    updatedAt: '2026-12',
    rationale: 'High rent per square foot rewards damage-free, foldable storage that maximizes closets and entryways.',
    positioning: 'Clean modular storage kits photographed around real compact measurements.',
    shippingSuitability: 'Flat-packed fabric dividers ship in poly mailers',
    suggestedProducts: [
      { title: 'Over-Door Narrow Organizer Rack', role: 'Hero SKU', estRetail: 42 },
      { title: 'Under-Bed Fabric Zippered Bins', role: 'Bundle', estRetail: 48 },
      { title: 'Drawer Divider Set (8-Pack)', role: 'Add-on', estRetail: 28 },
    ],
    supplierChannels: [
      { name: 'Spocket', region: 'US warehouse', moq: '1 unit', delivery: '3–6 days', dropship: true, privateLabel: false },
      { name: 'CJdropshipping', region: 'US hubs', moq: '1 unit', delivery: '4–8 days', dropship: true, privateLabel: true },
    ],
    costBreakdown: {
      currency: 'USD',
      currencySymbol: '$',
      retailPrice: 44,
      productCost: 11,
      shippingCost: 7,
      paymentFeePct: 2.9,
      taxPct: 8.8,
      returnsPct: 5,
      adSpend: 9,
      includesTaxNote: 'Gross margin before sales tax, ads, fees, and returns.',
    },
    scoreComponents: [
      { label: 'Demand', score: 90, note: 'Very large year-round search demand.', state: 'Estimated' },
      { label: 'Competition', score: 52, note: 'High saturation — requires tight visual branding and sizing guides.', state: 'Estimated' },
      { label: 'Pricing', score: 82, note: 'Multi-room bundle sets push order values above $70.', state: 'Estimated' },
      { label: 'Shipping', score: 88, note: 'Collapsible fabric goods stay lightweight.', state: 'Estimated' },
    ],
    searchInterestSeries: [82, 72, 68, 66, 70, 68, 72, 88, 84, 70, 68, 74],
    competitorPricePoints: { label: 'US closet storage range', low: 18, median: 42, high: 95, listingsObserved: 'Estimate only', date: '2026-12' },
    generationPrompt: 'Minimal vertical closet and small-space storage systems for New York apartments',
  },
  {
    id: 'tyo-compact-living',
    title: 'Precision drawer & tray systems for compact homes',
    shortTitle: 'Compact Drawer Systems',
    industry: 'Home & Kitchen',
    subcategory: 'Storage',
    customerSegment: 'Detail-focused compact apartment households',
    continent: 'Asia',
    countryCode: 'JP',
    country: 'Japan',
    region: 'Kanto',
    city: 'Tokyo',
    language: 'Japanese / English',
    currency: 'JPY',
    currencySymbol: '¥',
    priceMin: 2400,
    priceMax: 6800,
    grossMarginPct: 47,
    score: 71,
    demandLabel: 'Insufficient data',
    competitionLabel: 'High',
    trendDirection: 'Unclear',
    seasonality: 'Peak Feb–Apr (moving)',
    confidence: 'Low',
    dataState: 'Insufficient data',
    sourceName: 'Awaiting local marketplace feed',
    updatedAt: '2026-12',
    rationale: 'Exact millimeter sizing and clean matte finishes matter strongly in Japan; live local comp pricing is not connected yet.',
    positioning: 'Modular precision organization with exact dimension diagrams.',
    shippingSuitability: 'Lightweight stackable trays',
    suggestedProducts: [
      { title: 'Adjustable Cutlery Divider', role: 'Core SKU', estRetail: 2800 },
      { title: 'Narrow Pantry Gap Cart', role: 'Hero SKU', estRetail: 6400 },
    ],
    supplierChannels: [
      { name: 'Direct factory sample', region: 'Asia', moq: '20–50 units', delivery: '10–21 days', dropship: false, privateLabel: true },
    ],
    costBreakdown: {
      currency: 'JPY',
      currencySymbol: '¥',
      retailPrice: 4200,
      productCost: 1450,
      shippingCost: 780,
      paymentFeePct: 3.6,
      taxPct: 10,
      returnsPct: 3,
      adSpend: 650,
      includesTaxNote: 'Insufficient live data — verify domestic Japanese retail benchmarks before launch.',
    },
    scoreComponents: [
      { label: 'Demand', score: 62, note: 'Domestic search data API not connected.', state: 'Insufficient data' },
      { label: 'Competition', score: 54, note: 'Strong local retail incumbents; requires sharp niche positioning.', state: 'AI hypothesis' },
      { label: 'Pricing', score: 70, note: 'Placeholder estimate only.', state: 'Insufficient data' },
      { label: 'Shipping', score: 86, note: 'Compact modular trays pack efficiently.', state: 'Estimated' },
    ],
    searchInterestSeries: [50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50],
    competitorPricePoints: { label: 'Insufficient observations', low: 2000, median: 4200, high: 7800, listingsObserved: 'Not yet collected', date: '2026-12' },
    generationPrompt: 'Minimal compact apartment drawer and pantry organizers for Tokyo homes',
  },
  {
    id: 'bak-personal-care-travel',
    title: 'Refillable leakproof travel toiletry & care cases',
    shortTitle: 'Travel Care Cases',
    industry: 'Personal Care',
    subcategory: 'Travel Grooming',
    customerSegment: 'Regional travelers & gift buyers',
    continent: 'Asia / Europe',
    countryCode: 'AZ',
    country: 'Azerbaijan',
    region: 'Absheron',
    city: 'Baku',
    language: 'Azerbaijani / English',
    currency: 'AZN',
    currencySymbol: '₼',
    priceMin: 28,
    priceMax: 74,
    grossMarginPct: 56,
    score: 73,
    demandLabel: 'Insufficient data',
    competitionLabel: 'Low',
    trendDirection: 'Unclear',
    seasonality: 'Peak May–Sep',
    confidence: 'Low',
    dataState: 'Insufficient data',
    sourceName: 'Awaiting local marketplace feed',
    updatedAt: '2026-12',
    rationale: 'Growing boutique ecommerce demand in Baku with fewer cohesive local niche brands for leakproof travel grooming kits.',
    positioning: 'Minimal silicone travel sets packed as ready-to-gift pouches.',
    shippingSuitability: 'Ultra-lightweight soft pouches ideal for courier delivery',
    suggestedProducts: [
      { title: 'Leakproof Silicone Bottle Set (4-Pack)', role: 'Hero SKU', estRetail: 34 },
      { title: 'Structured Zip Toiletry Pouch', role: 'Bundle', estRetail: 56 },
    ],
    supplierChannels: [
      { name: 'CJdropshipping / Regional hub', region: 'Global / Turkey', moq: '1 unit', delivery: '7–16 days', dropship: true, privateLabel: true },
    ],
    costBreakdown: {
      currency: 'AZN',
      currencySymbol: '₼',
      retailPrice: 48,
      productCost: 13,
      shippingCost: 8,
      paymentFeePct: 2.9,
      taxPct: 18,
      returnsPct: 4,
      adSpend: 7,
      includesTaxNote: 'Validate local courier costs and import thresholds before stocking.',
    },
    scoreComponents: [
      { label: 'Demand', score: 66, note: 'No connected local search volume API yet.', state: 'Insufficient data' },
      { label: 'Competition', score: 80, note: 'Concept hypothesis: fewer specialized standalone stores.', state: 'AI hypothesis' },
      { label: 'Pricing', score: 74, note: 'Estimate pending local market check.', state: 'Insufficient data' },
      { label: 'Shipping', score: 90, note: 'Compact, durable silicone and nylon items.', state: 'Estimated' },
    ],
    searchInterestSeries: [50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50],
    competitorPricePoints: { label: 'Insufficient observations', low: 22, median: 48, high: 88, listingsObserved: 'Not yet collected', date: '2026-12' },
    generationPrompt: 'Minimal leakproof travel toiletry cases and silicone kits for Baku shoppers',
  },
];

export function filterGlobalOpportunities(opts: {
  country?: string;
  industry?: string;
  q?: string;
  confidence?: string;
  sort?: string;
}): GlobalOpportunity[] {
  let out = [...GLOBAL_OPPORTUNITIES];
  if (opts.country && opts.country !== 'WW') {
    out = out.filter((o) => o.countryCode.toUpperCase() === opts.country!.toUpperCase());
  }
  if (opts.industry && opts.industry !== 'All') {
    out = out.filter((o) => o.industry.toLowerCase() === opts.industry!.toLowerCase());
  }
  if (opts.confidence && opts.confidence !== 'All') {
    out = out.filter((o) => o.dataState.toLowerCase() === opts.confidence!.toLowerCase());
  }
  if (opts.q?.trim()) {
    const q = opts.q.trim().toLowerCase();
    out = out.filter(
      (o) =>
        o.title.toLowerCase().includes(q) ||
        o.shortTitle.toLowerCase().includes(q) ||
        o.industry.toLowerCase().includes(q) ||
        o.subcategory.toLowerCase().includes(q) ||
        o.city.toLowerCase().includes(q) ||
        o.country.toLowerCase().includes(q) ||
        o.customerSegment.toLowerCase().includes(q),
    );
  }
  switch (opts.sort) {
    case 'margin':
      out.sort((a, b) => b.grossMarginPct - a.grossMarginPct);
      break;
    case 'price':
      out.sort((a, b) => a.priceMin - b.priceMin);
      break;
    default:
      out.sort((a, b) => b.score - a.score);
  }
  return out;
}

export function findGlobalOpportunity(id: string): GlobalOpportunity | undefined {
  return GLOBAL_OPPORTUNITIES.find((o) => o.id === id);
}

export const MARKETPLACE_INDUSTRIES = [
  'All',
  'Travel',
  'Home & Kitchen',
  'Pet Care',
  'Desk & Tech',
  'Garden & Plant',
  'Personal Care',
  'Transit & Travel',
];
