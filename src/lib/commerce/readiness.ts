// Launch readiness & SEO quality auditor separating:
// 1. Store Publishing Readiness (site structure, catalog, SEO, subscription)
// 2. Live Checkout Readiness (payments, supplier, shipping, tax, legal, domain DNS)
// Strictly advisory drafts — not legal advice.
import type { CommerceBusiness, CommerceProduct } from './types.ts';

export interface ReadinessItem {
  id: string;
  group: 'Website' | 'Business Identity' | 'Payments' | 'Legal Drafts' | 'Products' | 'SEO & Analytics';
  scope: 'publishing' | 'checkout';
  label: string;
  mandatory: boolean;
  passed: boolean;
  fixHint: string;
}

export interface ReadinessReport {
  scorePct: number;
  mandatoryPassed: number;
  mandatoryTotal: number;
  canPublish: boolean;
  canAcceptLivePayments: boolean;
  publishing: { passed: number; total: number; ready: boolean };
  checkout: { passed: number; total: number; ready: boolean };
  seoAudit: {
    uniqueTitle: boolean;
    metaDescription: boolean;
    canonicalReady: boolean;
    schemaReady: boolean;
    altTextReady: boolean;
    noDuplicateTitles: boolean;
  };
  items: ReadinessItem[];
}

export function evaluateReadiness(
  business: CommerceBusiness,
  products: CommerceProduct[],
  opts: { canPublishPlan?: boolean } = {},
): ReadinessReport {
  const id = business.identity_json;
  const legal = business.legal_drafts_json;
  const pay = business.payments_json;
  const seo = business.seo_json;
  const activeProducts = products.filter((p) => p.active === 1);
  const allApprovedImages = activeProducts.length > 0 && activeProducts.every((p) => p.image_approved === 1);
  const sampleChecked = activeProducts.some((p) => p.sample_ordered === 1);
  const hasSupplierInfo = activeProducts.length > 0 && activeProducts.every((p) => Boolean(p.supplier_name.trim()));
  const titles = activeProducts.map((p) => p.title.trim().toLowerCase()).filter(Boolean);
  const noDuplicateTitles = titles.length === new Set(titles).size;

  const seoAudit = {
    uniqueTitle: Boolean(seo.titleEn.trim() && seo.titleEn.trim() !== seo.descriptionEn.trim()),
    metaDescription: Boolean(seo.descriptionEn.trim().length >= 30),
    canonicalReady: Boolean(business.slug.trim()),
    schemaReady: activeProducts.length > 0 && Boolean(business.brand_name.trim()),
    altTextReady: activeProducts.length > 0 && activeProducts.every((p) => Boolean(p.title.trim())),
    noDuplicateTitles,
  };

  const items: ReadinessItem[] = [
    {
      id: 'brand_name',
      group: 'Website',
      scope: 'publishing',
      label: 'Brand name & tagline set',
      mandatory: true,
      passed: Boolean(business.brand_name.trim() && business.tagline.trim()),
      fixHint: 'Update your brand name and tagline in the Store Studio.',
    },
    {
      id: 'catalog_active',
      group: 'Products',
      scope: 'publishing',
      label: 'At least 1 active product (max 10)',
      mandatory: true,
      passed: activeProducts.length >= 1 && activeProducts.length <= 10,
      fixHint: 'Add between 1 and 10 active products in Dashboard → Products.',
    },
    {
      id: 'images_approved',
      group: 'Products',
      scope: 'publishing',
      label: 'Product preview images approved',
      mandatory: true,
      passed: allApprovedImages,
      fixHint: 'Confirm each product photo matches the real item in Dashboard → Products.',
    },
    {
      id: 'seo_meta',
      group: 'SEO & Analytics',
      scope: 'publishing',
      label: 'Unique SEO titles, descriptions & no duplicates',
      mandatory: true,
      passed: Boolean(seoAudit.uniqueTitle && seoAudit.metaDescription && seoAudit.noDuplicateTitles && seoAudit.canonicalReady),
      fixHint: 'Complete unique titles and descriptions in Dashboard → SEO.',
    },
    {
      id: 'cookie_banner',
      group: 'SEO & Analytics',
      scope: 'publishing',
      label: 'Consent-aware analytics enabled',
      mandatory: false,
      passed: Boolean(legal.cookieBannerEnabled),
      fixHint: 'Keep consent gating active so events only track after buyer consent.',
    },
    {
      id: 'supplier_info',
      group: 'Products',
      scope: 'checkout',
      label: 'Supplier source recorded for each item',
      mandatory: true,
      passed: hasSupplierInfo,
      fixHint: 'Add supplier name and link for every active product.',
    },
    {
      id: 'sample_ordered',
      group: 'Products',
      scope: 'checkout',
      label: 'Physical sample ordered (recommended)',
      mandatory: false,
      passed: sampleChecked,
      fixHint: 'Order at least one physical sample before sending paid traffic.',
    },
    {
      id: 'identity_legal',
      group: 'Business Identity',
      scope: 'checkout',
      label: 'Business entity, contact email & address',
      mandatory: true,
      passed: Boolean(id.legalName.trim() && id.ownerName.trim() && id.address.trim() && id.email.trim()),
      fixHint: 'Complete your business identity in Dashboard → Readiness.',
    },
    {
      id: 'shipping_policy',
      group: 'Business Identity',
      scope: 'checkout',
      label: 'Shipping cost & delivery window set',
      mandatory: true,
      passed: Boolean(id.deliveryWindow.trim() && id.shippingFlatEur >= 0),
      fixHint: 'Set realistic delivery times and shipping rates for your market.',
    },
    {
      id: 'payments_connected',
      group: 'Payments',
      scope: 'checkout',
      label: 'Live payment provider connected',
      mandatory: true,
      passed: Boolean(pay.connected && !pay.testMode),
      fixHint: 'Connect a live payment provider before accepting real customer payments.',
    },
    {
      id: 'impressum',
      group: 'Legal Drafts',
      scope: 'checkout',
      label: 'Legal notice / Impressum draft reviewed',
      mandatory: true,
      passed: Boolean(legal.impressumConfirmed),
      fixHint: 'Review the legal notice draft and confirm it (seek counsel for live launch).',
    },
    {
      id: 'privacy',
      group: 'Legal Drafts',
      scope: 'checkout',
      label: 'Privacy policy draft reviewed',
      mandatory: true,
      passed: Boolean(legal.privacyConfirmed),
      fixHint: 'Review your privacy notice draft and verify cookie consent settings.',
    },
    {
      id: 'terms',
      group: 'Legal Drafts',
      scope: 'checkout',
      label: 'Terms, refund & return policy reviewed',
      mandatory: true,
      passed: Boolean(legal.termsConfirmed && legal.withdrawalConfirmed),
      fixHint: 'Confirm both terms and refund/withdrawal policy drafts.',
    },
    {
      id: 'gpsr_verpackg',
      group: 'Legal Drafts',
      scope: 'checkout',
      label: 'Product compliance & packaging checked',
      mandatory: true,
      passed: Boolean(legal.gpsrChecked && legal.verpackgChecked),
      fixHint: 'Check regional product compliance and packaging obligations before shipping.',
    },
  ];

  const mandatory = items.filter((i) => i.mandatory);
  const mandatoryPassed = mandatory.filter((i) => i.passed).length;
  const totalPassed = items.filter((i) => i.passed).length;
  const scorePct = Math.round((totalPassed / items.length) * 100);

  const pubMandatory = items.filter((i) => i.scope === 'publishing' && i.mandatory);
  const pubPassed = pubMandatory.filter((i) => i.passed).length;
  const chkMandatory = items.filter((i) => i.scope === 'checkout' && i.mandatory);
  const chkPassed = chkMandatory.filter((i) => i.passed).length;

  const planAllows = opts.canPublishPlan !== false;
  const canPublish = pubPassed === pubMandatory.length && planAllows;
  const canAcceptLivePayments = canPublish && chkPassed === chkMandatory.length;

  return {
    scorePct,
    mandatoryPassed,
    mandatoryTotal: mandatory.length,
    canPublish,
    canAcceptLivePayments,
    publishing: { passed: pubPassed, total: pubMandatory.length, ready: pubPassed === pubMandatory.length },
    checkout: { passed: chkPassed, total: chkMandatory.length, ready: chkPassed === chkMandatory.length },
    seoAudit,
    items,
  };
}
