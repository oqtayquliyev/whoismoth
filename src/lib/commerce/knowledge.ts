// Reusable worldwide knowledge registry for Whoismoth.
// Contains structured markets, categories, design direction presets, SEO checklists,
// and sourcing directory metadata — no invented search volumes or guaranteed ranking claims.

export interface GlobalMarketProfile {
  code: string;
  country: string;
  city: string;
  region: string;
  currency: string;
  language: string;
  locale: 'en' | 'de';
  flag: string;
}

export const GLOBAL_MARKETS: GlobalMarketProfile[] = [
  { code: 'WW', country: 'Worldwide', city: 'Global', region: 'Global', currency: 'USD', language: 'English', locale: 'en', flag: '🌍' },
  { code: 'US', country: 'United States', city: 'New York', region: 'North America', currency: 'USD', language: 'English', locale: 'en', flag: '🇺🇸' },
  { code: 'GB', country: 'United Kingdom', city: 'London', region: 'Europe', currency: 'GBP', language: 'English', locale: 'en', flag: '🇬🇧' },
  { code: 'DE', country: 'Germany', city: 'Munich', region: 'Bavaria', currency: 'EUR', language: 'German / English', locale: 'de', flag: '🇩🇪' },
  { code: 'FR', country: 'France', city: 'Paris', region: 'Europe', currency: 'EUR', language: 'French / English', locale: 'en', flag: '🇫🇷' },
  { code: 'AE', country: 'United Arab Emirates', city: 'Dubai', region: 'Middle East', currency: 'AED', language: 'Arabic / English', locale: 'en', flag: '🇦🇪' },
  { code: 'JP', country: 'Japan', city: 'Tokyo', region: 'Asia-Pacific', currency: 'JPY', language: 'Japanese / English', locale: 'en', flag: '🇯🇵' },
  { code: 'CA', country: 'Canada', city: 'Toronto', region: 'North America', currency: 'CAD', language: 'English / French', locale: 'en', flag: '🇨🇦' },
  { code: 'AU', country: 'Australia', city: 'Sydney', region: 'Oceania', currency: 'AUD', language: 'English', locale: 'en', flag: '🇦🇺' },
  { code: 'NL', country: 'Netherlands', city: 'Amsterdam', region: 'Europe', currency: 'EUR', language: 'Dutch / English', locale: 'en', flag: '🇳🇱' },
  { code: 'ES', country: 'Spain', city: 'Madrid', region: 'Europe', currency: 'EUR', language: 'Spanish / English', locale: 'en', flag: '🇪🇸' },
  { code: 'IT', country: 'Italy', city: 'Milan', region: 'Europe', currency: 'EUR', language: 'Italian / English', locale: 'en', flag: '🇮🇹' },
  { code: 'SG', country: 'Singapore', city: 'Singapore', region: 'Asia-Pacific', currency: 'SGD', language: 'English', locale: 'en', flag: '🇸🇬' },
  { code: 'AZ', country: 'Azerbaijan', city: 'Baku', region: 'Caucasus', currency: 'AZN', language: 'Azerbaijani / English', locale: 'en', flag: '🇦🇿' },
  { code: 'TR', country: 'Turkey', city: 'Istanbul', region: 'Europe / Asia', currency: 'TRY', language: 'Turkish / English', locale: 'en', flag: '🇹🇷' },
];

export const GLOBAL_CATEGORIES = [
  'Travel accessories',
  'Home & living',
  'Kitchen essentials',
  'Beauty & skincare',
  'Pet supplies',
  'Tech accessories',
  'Fitness & outdoor',
  'Fashion & jewelry',
  'Baby & family',
  'Desk & office',
  'Food & pantry',
  'Gifts & stationery',
];

export interface DesignMethodPreset {
  id: string;
  name: string;
  group: 'structural' | 'visual' | 'editorial' | 'commerce';
  layout: 'editorial' | 'bold-cards' | 'airy-grid';
  bestFor: string;
}

export const DESIGN_METHOD_PRESETS: DesignMethodPreset[] = [
  { id: 'dm-01', name: 'Editorial Split Hero', group: 'structural', layout: 'editorial', bestFor: 'Bags, apparel, ceramics' },
  { id: 'dm-02', name: 'Centered Product First', group: 'structural', layout: 'airy-grid', bestFor: 'Everyday essentials, tech' },
  { id: 'dm-03', name: 'Bold Card Grid', group: 'commerce', layout: 'bold-cards', bestFor: 'Playful accessories, gifts' },
  { id: 'dm-04', name: 'Minimal Catalogue', group: 'visual', layout: 'airy-grid', bestFor: 'Skincare, home goods' },
  { id: 'dm-05', name: 'Magazine Story', group: 'editorial', layout: 'editorial', bestFor: 'Artisan food, lifestyle' },
  { id: 'dm-06', name: 'Comparison Led', group: 'commerce', layout: 'airy-grid', bestFor: 'Gear, tools, electronics' },
  { id: 'dm-07', name: 'Dark Luxury', group: 'visual', layout: 'editorial', bestFor: 'Watches, fragrance, leather' },
  { id: 'dm-08', name: 'Scandinavian Calm', group: 'visual', layout: 'airy-grid', bestFor: 'Furniture, bedding, kitchen' },
  { id: 'dm-09', name: 'Asymmetric Gallery', group: 'editorial', layout: 'editorial', bestFor: 'Fashion, design objects' },
  { id: 'dm-10', name: 'Compact Collection', group: 'commerce', layout: 'bold-cards', bestFor: 'Starter 10-SKU stores' },
];

export interface SeoCheckRule {
  id: string;
  label: string;
  priority: 'P0' | 'P1' | 'P2';
  description: string;
}

export const SEO_RULES: SeoCheckRule[] = [
  { id: 'seo-title', label: 'Unique page title', priority: 'P0', description: 'Short descriptive title aligned to search intent.' },
  { id: 'seo-meta', label: 'Meta description', priority: 'P0', description: 'Clear summary explaining product value and market.' },
  { id: 'seo-canonical', label: 'Canonical URL', priority: 'P0', description: 'Prevents duplicate URL dilution across domains.' },
  { id: 'seo-sitemap', label: 'XML sitemap', priority: 'P0', description: 'Auto-generated per storefront slug.' },
  { id: 'seo-schema', label: 'Product schema', priority: 'P1', description: 'Structured price, currency, and availability data.' },
  { id: 'seo-alt', label: 'Image alt text', priority: 'P1', description: 'Accessible descriptions on every product image.' },
  { id: 'seo-hreflang', label: 'Hreflang tags', priority: 'P1', description: 'Links localized language versions cleanly.' },
  { id: 'seo-speed', label: 'Mobile layout stability', priority: 'P1', description: 'Reserved image aspect ratios and fast load.' },
  { id: 'seo-faq', label: 'Buyer FAQ block', priority: 'P2', description: 'Answers shipping, sizing, and care questions.' },
  { id: 'seo-redirects', label: 'Slug redirects', priority: 'P2', description: 'Preserves links when a store URL changes.' },
];

export interface SupplierSource {
  name: string;
  type: 'Marketplace' | 'Dropshipping' | 'Wholesale' | 'Fulfilment';
  regions: string;
  url: string;
  notes: string;
}

export const SUPPLIER_SOURCES: SupplierSource[] = [
  { name: 'Alibaba', type: 'Marketplace', regions: 'Global / China', url: 'https://www.alibaba.com', notes: 'Direct factory sourcing & private label' },
  { name: 'CJdropshipping', type: 'Dropshipping', regions: 'Global / EU / US warehouses', url: 'https://cjdropshipping.com', notes: 'No monthly fee; order per shipment' },
  { name: 'DSers', type: 'Dropshipping', regions: 'Global', url: 'https://www.dsers.com', notes: 'AliExpress order routing' },
  { name: 'AutoDS', type: 'Dropshipping', regions: 'US / EU / Global', url: 'https://www.autods.com', notes: 'Paid monthly automation' },
  { name: 'BigBuy', type: 'Wholesale', regions: 'Europe', url: 'https://www.bigbuy.eu', notes: 'EU-based wholesale & fulfilment' },
  { name: 'Faire', type: 'Wholesale', regions: 'US / Europe / UK', url: 'https://www.faire.com', notes: 'Independent brand wholesale' },
  { name: 'Spocket', type: 'Dropshipping', regions: 'US / Europe', url: 'https://www.spocket.co', notes: 'Faster local warehouse options' },
  { name: 'Global Sources', type: 'Marketplace', regions: 'Asia / Global', url: 'https://www.globalsources.com', notes: 'Verified B2B manufacturers' },
];

export function findMarketProfile(countryCodeOrName: string): GlobalMarketProfile {
  const needle = (countryCodeOrName || '').toLowerCase().trim();
  return (
    GLOBAL_MARKETS.find(
      (m) => m.code.toLowerCase() === needle || m.country.toLowerCase() === needle || m.city.toLowerCase() === needle,
    ) || GLOBAL_MARKETS[0]
  );
}
