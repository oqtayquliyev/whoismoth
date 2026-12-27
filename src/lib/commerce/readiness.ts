// Launch readiness & DE/EU compliance auditor (strictly advisory drafts — not legal advice).
import type { CommerceBusiness, CommerceProduct } from './types.ts';

export interface ReadinessItem {
  id: string;
  group: 'Website' | 'Business Identity' | 'Payments' | 'Legal Drafts' | 'Products' | 'SEO & Analytics';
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

  const items: ReadinessItem[] = [
    {
      id: 'brand_name',
      group: 'Website',
      label: 'Brand name & tagline set',
      mandatory: true,
      passed: Boolean(business.brand_name.trim() && business.tagline.trim()),
      fixHint: 'Update your brand name and tagline in the Store Studio.',
    },
    {
      id: 'catalog_active',
      group: 'Products',
      label: 'At least 1 active product (max 10)',
      mandatory: true,
      passed: activeProducts.length >= 1 && activeProducts.length <= 10,
      fixHint: 'Add between 1 and 10 active products in Dashboard → Products.',
    },
    {
      id: 'images_approved',
      group: 'Products',
      label: 'Product images reviewed & approved',
      mandatory: true,
      passed: allApprovedImages,
      fixHint: 'Confirm each product photo matches the real item in Dashboard → Products.',
    },
    {
      id: 'supplier_info',
      group: 'Products',
      label: 'Supplier source recorded for each item',
      mandatory: true,
      passed: hasSupplierInfo,
      fixHint: 'Add supplier name and link for every active product.',
    },
    {
      id: 'sample_ordered',
      group: 'Products',
      label: 'Physical sample ordered (recommended)',
      mandatory: false,
      passed: sampleChecked,
      fixHint: 'Order at least one physical sample before sending paid traffic.',
    },
    {
      id: 'identity_legal',
      group: 'Business Identity',
      label: 'Legal entity, owner & German address',
      mandatory: true,
      passed: Boolean(id.legalName.trim() && id.ownerName.trim() && id.address.trim() && id.email.trim()),
      fixHint: 'Complete your business identity in Dashboard → Readiness.',
    },
    {
      id: 'shipping_policy',
      group: 'Business Identity',
      label: 'Shipping cost & delivery window set',
      mandatory: true,
      passed: Boolean(id.deliveryWindow.trim() && id.shippingFlatEur >= 0),
      fixHint: 'Set realistic DE/EU delivery times and shipping rates.',
    },
    {
      id: 'payments_connected',
      group: 'Payments',
      label: 'Payment provider connected (Demo allowed for preview)',
      mandatory: false,
      passed: Boolean(pay.connected),
      fixHint: 'Connect a merchant-of-record / payment provider before live checkout.',
    },
    {
      id: 'impressum',
      group: 'Legal Drafts',
      label: 'Impressum (§ 5 DDG) draft reviewed',
      mandatory: true,
      passed: Boolean(legal.impressumConfirmed),
      fixHint: 'Review the Impressum draft and mark it confirmed (seek lawyer review before live launch).',
    },
    {
      id: 'privacy',
      group: 'Legal Drafts',
      label: 'GDPR / Datenschutzerklärung draft reviewed',
      mandatory: true,
      passed: Boolean(legal.privacyConfirmed),
      fixHint: 'Review your privacy notice draft and verify cookie consent settings.',
    },
    {
      id: 'terms',
      group: 'Legal Drafts',
      label: 'Terms / AGB & Withdrawal draft reviewed',
      mandatory: true,
      passed: Boolean(legal.termsConfirmed && legal.withdrawalConfirmed),
      fixHint: 'Confirm both AGB and 14-day EU Widerrufsbelehrung drafts.',
    },
    {
      id: 'gpsr_verpackg',
      group: 'Legal Drafts',
      label: 'EU GPSR & VerpackG (LUCID) checked',
      mandatory: true,
      passed: Boolean(legal.gpsrChecked && legal.verpackgChecked),
      fixHint: 'Register packaging with LUCID (VerpackG) and add manufacturer info (GPSR).',
    },
    {
      id: 'seo_meta',
      group: 'SEO & Analytics',
      label: 'Unique DE & EN SEO titles and descriptions',
      mandatory: true,
      passed: Boolean(seo.titleEn.trim() && seo.descriptionEn.trim() && seo.titleDe.trim() && seo.descriptionDe.trim()),
      fixHint: 'Fill in unique DE & EN titles and meta descriptions in Dashboard → SEO.',
    },
    {
      id: 'cookie_banner',
      group: 'SEO & Analytics',
      label: 'Consent-aware analytics enabled',
      mandatory: false,
      passed: Boolean(legal.cookieBannerEnabled),
      fixHint: 'Keep consent gating active so events only track after buyer consent.',
    },
  ];

  const mandatory = items.filter((i) => i.mandatory);
  const mandatoryPassed = mandatory.filter((i) => i.passed).length;
  const totalPassed = items.filter((i) => i.passed).length;
  const scorePct = Math.round((totalPassed / items.length) * 100);
  const planAllows = opts.canPublishPlan !== false;
  const canPublish = mandatoryPassed === mandatory.length && planAllows;

  return {
    scorePct,
    mandatoryPassed,
    mandatoryTotal: mandatory.length,
    canPublish,
    items,
  };
}
