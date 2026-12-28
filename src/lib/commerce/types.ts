// Client-safe types, plan definitions, unit-economics math, and currency helpers for Whoismoth Commerce.

export type EntryMode = 'discover' | 'product' | 'build';
export type BrandDirectionKey = 'premium' | 'playful' | 'minimal';
export type LocaleCode = 'en' | 'de';
export type DataStatus = 'Verified' | 'Estimated' | 'AI hypothesis';
export type BusinessStatus = 'generating' | 'draft' | 'ready' | 'published' | 'suspended';
export type FulfilmentStatus = 'unfulfilled' | 'processing' | 'shipped' | 'delivered' | 'returned' | 'cancelled';
export type PaymentStatus = 'pending' | 'paid' | 'demo_paid' | 'refunded';
export type PlanKey = 'free' | 'starter' | 'growth' | 'agency';

export const MAX_PRODUCTS_V1 = 10;

export interface PlanDefinition {
  key: PlanKey;
  name: string;
  priceEurMonthly: number | null;
  introPriceUsdMonthly?: number;
  introMonths?: number;
  tagline: string;
  storeLimit: number;
  productLimit: number;
  aiBudgetMonthly: number;
  canPublish: boolean;
  customDomain: boolean;
  estCostPerStoreEur: string;
  features: string[];
}

export const PLANS: PlanDefinition[] = [
  {
    key: 'free',
    name: 'Free Trial',
    priceEurMonthly: 0,
    tagline: '3-day free trial included automatically.',
    storeLimit: 1,
    productLimit: 10,
    aiBudgetMonthly: 25,
    canPublish: false,
    customDomain: false,
    estCostPerStoreEur: 'Free for 3 days',
    features: [
      'Full store builder & preview',
      '3 distinct brand directions',
      'One-click section editing',
      'Profit & margin calculator',
    ],
  },
  {
    key: 'starter',
    name: 'Starter',
    priceEurMonthly: 29,
    introPriceUsdMonthly: 1,
    introMonths: 3,
    tagline: '$1/month for your first 3 months.',
    storeLimit: 1,
    productLimit: 10,
    aiBudgetMonthly: 150,
    canPublish: true,
    customDomain: true,
    estCostPerStoreEur: '$1/mo for 3 months, then $29/mo',
    features: [
      'Publish 1 live online store',
      'Custom domain included',
      'Orders, customers & tracking',
      'Global market & currency setup',
    ],
  },
  {
    key: 'growth',
    name: 'Growth',
    priceEurMonthly: 69,
    introPriceUsdMonthly: 1,
    introMonths: 3,
    tagline: '$1/month for your first 3 months.',
    storeLimit: 3,
    productLimit: 10,
    aiBudgetMonthly: 500,
    canPublish: true,
    customDomain: true,
    estCostPerStoreEur: '$1/mo for 3 months, then $69/mo',
    features: [
      'Publish up to 3 stores',
      'Marketing & discount tools',
      'Funnel & SEO analytics',
      'Priority AI editing',
    ],
  },
  {
    key: 'agency',
    name: 'Agency',
    priceEurMonthly: 179,
    tagline: 'For multi-brand teams & studios.',
    storeLimit: 10,
    productLimit: 10,
    aiBudgetMonthly: 2000,
    canPublish: true,
    customDomain: true,
    estCostPerStoreEur: '$179/mo after trial',
    features: [
      'Up to 10 client workspaces',
      'CSV & JSON store exports',
      'Shared design presets',
      'Multi-region management',
    ],
  },
];

export function formatTrialRemaining(periodEnd: string | null): {
  active: boolean;
  daysLeft: number;
  hoursLeft: number;
  label: string;
} {
  if (!periodEnd) {
    return { active: false, daysLeft: 0, hoursLeft: 0, label: 'Trial ended' };
  }
  const diffMs = new Date(periodEnd).getTime() - Date.now();
  if (diffMs <= 0) {
    return { active: false, daysLeft: 0, hoursLeft: 0, label: 'Trial ended' };
  }
  const hoursLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
  const daysLeft = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
  const label = daysLeft === 1 && hoursLeft < 24 ? `Trial ends in ${hoursLeft}h` : `Trial ends in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;
  return { active: true, daysLeft, hoursLeft, label };
}

export type BrandCategoryCode = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I';

export interface BrandKitSpec {
  id: string;
  name: string;
  category: BrandCategoryCode;
  categoryLabel: string;
  personality: string;
  audience: string;
  positioningAngle: string;
  logoConcept:
    | 'wordmark-serif'
    | 'monogram-boxed'
    | 'lowercase-grotesk'
    | 'split-slash'
    | 'stamp-seal'
    | 'dot-prefix'
    | 'wide-tracked'
    | 'italic-accent'
    | 'bracket-tech'
    | 'underline-mark';
  heroLayout: 'split' | 'centered' | 'editorial-asymmetric' | 'full-bleed' | 'grid-mosaic' | 'spec-column' | 'magazine';
  navStyle: 'clean-row' | 'centered-brand' | 'minimal-split' | 'bordered-bar' | 'utility-strip';
  gridStyle: 'airy-3col' | 'editorial-2col' | 'compact-4col' | 'featured-lead' | 'spec-list';
  cardStyle: 'borderless' | 'hairline' | 'elevated-soft' | 'tinted-panel' | 'sharp-frame' | 'editorial-caption';
  buttonStyle: 'solid-sharp' | 'solid-pill' | 'outline-crisp' | 'soft-tonal' | 'underline-arrow';
  bgTreatment: 'solid' | 'warm-paper' | 'subtle-grid' | 'radial-tint' | 'grain-dark' | 'split-tone';
  motionStyle: 'calm-fade' | 'crisp-snap' | 'editorial-glide' | 'spring-tactile' | 'minimal-static';
  iconStyle: 'thin-line' | 'sharp-geometric' | 'rounded-soft' | 'none-typo';
  displayWeight: number;
  tracking: string;
  uppercaseTitles: boolean;
  packagingDirection: string;
  photoDirection: string;
  marketingTone: string;
  socialStyle: string;
  promoStyle: string;
  emailStyle: string;
}

export interface BrandDirection {
  key: BrandDirectionKey;
  label: string;
  audience: string;
  angle: string;
  name: string;
  tagline: string;
  taglineDe: string;
  heroTitle: string;
  heroTitleDe: string;
  heroSubtitle: string;
  heroSubtitleDe: string;
  ctaLabel: string;
  ctaLabelDe: string;
  palette: {
    bg: string;
    surface: string;
    ink: string;
    muted: string;
    accent: string;
    accentInk: string;
    border: string;
  };
  typography: {
    displayFont: string;
    bodyFont: string;
    radius: string;
  };
  layoutStyle: 'editorial' | 'bold-cards' | 'airy-grid';
  brandKit?: BrandKitSpec;
}

export interface LegalDrafts {
  impressumConfirmed: boolean;
  impressumText: string;
  privacyConfirmed: boolean;
  privacyText: string;
  termsConfirmed: boolean;
  termsText: string;
  withdrawalConfirmed: boolean;
  withdrawalText: string;
  cookieBannerEnabled: boolean;
  gpsrChecked: boolean;
  verpackgChecked: boolean;
  vatRegistered: boolean;
}

export interface StoreIdentity {
  legalName: string;
  ownerName: string;
  address: string;
  email: string;
  phone: string;
  vatId: string;
  registerNumber: string;
  shippingCarrier: string;
  shippingFlatEur: number;
  freeShippingAboveEur: number;
  deliveryWindow: string;
}

export interface StorePayments {
  provider: 'none' | 'stripe_connect' | 'whop_demo';
  connected: boolean;
  merchantOfRecord: string;
  testMode: boolean;
}

export interface StoreSeo {
  titleEn: string;
  descriptionEn: string;
  titleDe: string;
  descriptionDe: string;
  keywords: string[];
}

export interface StoreFaqItem {
  q: string;
  a: string;
  qDe: string;
  aDe: string;
}

export interface AssembledDesignRecipe {
  seed: string;
  version: number;
  buttonStyleKey: string;
  buttonShape: 'pill' | 'rounded' | 'sharp' | 'organic' | 'capsule' | 'split';
  buttonEffect:
    | 'glass'
    | 'frosted'
    | 'gradient-capsule'
    | 'neon-border'
    | 'liquid'
    | 'metallic'
    | 'chrome'
    | 'soft-shadow'
    | 'soft-3d'
    | 'outline-glow'
    | 'sweep'
    | 'underline'
    | 'split-color'
    | 'floating-arrow'
    | 'solid-clean';
  navLayout: 'clean-row' | 'floating-pill' | 'centered-brand' | 'minimal-split' | 'bordered-bar' | 'glass-overlay' | 'dark-bar' | 'utility-strip';
  heroComposition: 'split' | 'centered' | 'editorial-asymmetric' | 'full-bleed' | 'grid-mosaic' | 'spec-column' | 'magazine' | 'dark-cinematic' | 'collage' | 'floating-product';
  cardVariant: 'borderless' | 'hairline' | 'elevated-soft' | 'tinted-panel' | 'sharp-frame' | 'editorial-caption' | 'glass-card' | 'overlay-card' | 'horizontal-spec' | 'luxury-framed';
  galleryStyle: 'grid' | 'masonry' | 'asymmetric' | 'slider' | 'sticky-lead';
  footerStyle: 'columns' | 'minimal-row' | 'dark-editorial' | 'centered-brand';
  motionProfile: 'calm' | 'crisp' | 'glide' | 'spring' | 'static';
  sectionOrder: Array<'hero' | 'trust' | 'collection' | 'story' | 'specs' | 'faq' | 'footer'>;
  assembledAt: string;
}

export interface StoreConfig {
  aboutEn: string;
  aboutDe: string;
  contactNoteEn: string;
  contactNoteDe: string;
  announcementEn: string;
  announcementDe: string;
  showAnnouncement: boolean;
  faqs: StoreFaqItem[];
  domainCheckNote: string;
  trustHighlights: { label: string; labelDe: string }[];
  customColors?: Partial<BrandDirection['palette']>;
  brandKit?: BrandKitSpec;
  assembledDesign?: AssembledDesignRecipe;
}

export interface GenerationStep {
  index: number;
  key: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'failed';
  detail: string;
  dataStatus?: DataStatus;
}

export interface VersionEntry {
  id: string;
  at: string;
  summary: string;
  snapshot: {
    brand_name: string;
    tagline: string;
    active_direction: BrandDirectionKey;
    active_locale: LocaleCode;
    directions_json: Record<BrandDirectionKey, BrandDirection>;
    config_json: StoreConfig;
  };
}

export interface CommerceBusiness {
  id: string;
  slug: string;
  user_id: string | null;
  session_key: string;
  brand_name: string;
  tagline: string;
  prompt: string;
  entry_mode: EntryMode;
  source_opportunity_id: string;
  category: string;
  market_country: string;
  market_region: string;
  market_city: string;
  currency: string;
  active_locale: LocaleCode;
  active_direction: BrandDirectionKey;
  status: BusinessStatus;
  ai_provider: 'gemini' | 'demo';
  directions_json: Record<BrandDirectionKey, BrandDirection>;
  config_json: StoreConfig;
  localized_json: Record<string, unknown>;
  seo_json: StoreSeo;
  legal_drafts_json: LegalDrafts;
  identity_json: StoreIdentity;
  payments_json: StorePayments;
  version_history_json: VersionEntry[];
  custom_domain: string;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CommerceProduct {
  id: string;
  business_id: string;
  slug: string;
  title: string;
  title_de: string;
  description: string;
  description_de: string;
  category: string;
  image_url: string;
  image_is_ai: number;
  image_approved: number;
  supplier_name: string;
  supplier_url: string;
  supplier_cost_cents: number;
  shipping_cost_cents: number;
  payment_fee_pct: number;
  vat_pct: number;
  return_rate_pct: number;
  ad_cost_cents: number;
  retail_price_cents: number;
  stock_qty: number;
  delivery_days_min: number;
  delivery_days_max: number;
  moq: number;
  certificates: string;
  image_rights_note: string;
  sample_ordered: number;
  active: number;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface StoreOrderItem {
  product_id: string;
  title: string;
  qty: number;
  unit_price_cents: number;
  image_url: string;
}

export interface CommerceOrder {
  id: string;
  order_number: string;
  business_id: string;
  customer_name: string;
  customer_email: string;
  shipping_address_json: {
    street: string;
    city: string;
    postalCode: string;
    country: string;
  };
  items_json: StoreOrderItem[];
  subtotal_cents: number;
  shipping_cents: number;
  vat_cents: number;
  total_cents: number;
  currency: string;
  payment_status: PaymentStatus;
  fulfilment_status: FulfilmentStatus;
  tracking_number: string;
  carrier: string;
  notes: string;
  is_demo: number;
  created_at: string;
  updated_at: string;
}

export interface GenerationJob {
  id: string;
  business_id: string;
  status: 'queued' | 'running' | 'completed' | 'failed';
  current_step: number;
  total_steps: number;
  steps_json: GenerationStep[];
  error_message: string;
  attempts: number;
  created_at: string;
  updated_at: string;
}

export interface OpportunityMetric {
  label: string;
  value: string;
  status: DataStatus;
  source: string;
  date: string;
  confidence: 'High' | 'Medium' | 'Low';
}

export interface MarketOpportunity {
  id: string;
  country: string;
  region: string;
  city: string;
  category: string;
  title: string;
  title_de: string;
  summary: string;
  demand_label: string;
  competition_label: string;
  overall_score: number;
  price_min_cents: number;
  price_max_cents: number;
  est_margin_pct: number;
  data_status: DataStatus;
  confidence: 'High' | 'Medium' | 'Low';
  source_name: string;
  source_date: string;
  metrics_json: {
    scores: {
      demand: number;
      competition: number;
      margin: number;
      shipping: number;
      regulation: number;
      seasonality: number;
      repeatPurchase: number;
    };
    details: OpportunityMetric[];
    samplePrompt: string;
    recommendedProducts: string[];
  };
}

export interface UnitEconomics {
  retailCents: number;
  vatCents: number;
  netRevenueCents: number;
  supplierCents: number;
  shippingCents: number;
  paymentFeeCents: number;
  returnsReserveCents: number;
  adCostCents: number;
  totalCostCents: number;
  netProfitCents: number;
  netMarginPct: number;
}

export function calcUnitEconomics(input: {
  retail_price_cents: number;
  supplier_cost_cents: number;
  shipping_cost_cents: number;
  payment_fee_pct: number;
  vat_pct: number;
  return_rate_pct: number;
  ad_cost_cents: number;
}): UnitEconomics {
  const retailCents = Math.max(0, Math.round(input.retail_price_cents));
  const vatRate = Math.max(0, input.vat_pct) / 100;
  // German consumer prices include 19% VAT (Preisangabenverordnung / PAngV).
  const netRevenueCents = vatRate > 0 ? Math.round(retailCents / (1 + vatRate)) : retailCents;
  const vatCents = retailCents - netRevenueCents;
  const supplierCents = Math.max(0, Math.round(input.supplier_cost_cents));
  const shippingCents = Math.max(0, Math.round(input.shipping_cost_cents));
  const paymentFeeCents = Math.round(retailCents * (Math.max(0, input.payment_fee_pct) / 100)) + 25;
  const returnsReserveCents = Math.round(retailCents * (Math.max(0, input.return_rate_pct) / 100));
  const adCostCents = Math.max(0, Math.round(input.ad_cost_cents));
  const totalCostCents = supplierCents + shippingCents + paymentFeeCents + returnsReserveCents + adCostCents;
  const netProfitCents = netRevenueCents - totalCostCents;
  const netMarginPct = retailCents > 0 ? Math.round((netProfitCents / retailCents) * 1000) / 10 : 0;
  return {
    retailCents,
    vatCents,
    netRevenueCents,
    supplierCents,
    shippingCents,
    paymentFeeCents,
    returnsReserveCents,
    adCostCents,
    totalCostCents,
    netProfitCents,
    netMarginPct,
  };
}

export function formatMoney(cents: number, currency = 'EUR', locale = 'en'): string {
  const amount = cents / 100;
  const intlLocale = locale === 'de' ? 'de-DE' : 'en-IE';
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'whoismoth-store'
  );
}

export const GENERATION_STEP_LABELS: { key: string; label: string; dataStatus: DataStatus }[] = [
  { key: 'intent', label: 'Parse product & market intent', dataStatus: 'Verified' },
  { key: 'market', label: 'Check regional demand & pricing', dataStatus: 'Estimated' },
  { key: 'competitors', label: 'Map positioning & whitespace', dataStatus: 'AI hypothesis' },
  { key: 'naming', label: 'Draft brand names & domain note', dataStatus: 'AI hypothesis' },
  { key: 'directions', label: 'Design 3 distinct brand directions', dataStatus: 'Verified' },
  { key: 'products', label: 'Curate starter catalog (up to 10)', dataStatus: 'Estimated' },
  { key: 'economics', label: 'Calculate net margin after VAT', dataStatus: 'Estimated' },
  { key: 'storefront', label: 'Build storefront pages & cart', dataStatus: 'Verified' },
  { key: 'localization', label: 'Localize culturally (DE / EN)', dataStatus: 'Verified' },
  { key: 'seo', label: 'Generate SEO metadata & sitemap', dataStatus: 'Verified' },
  { key: 'legal', label: 'Draft DE/EU legal placeholders', dataStatus: 'AI hypothesis' },
  { key: 'readiness', label: 'Run launch readiness check', dataStatus: 'Verified' },
];
