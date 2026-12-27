// 100-Direction Brand Identity Taxonomy & Recommendation Engine for Whoismoth.
// Client-safe module: generates genuinely distinct structural, typographic, visual,
// composition, and marketing brand systems matched to product, audience, industry, and market.
import type {
  BrandCategoryCode,
  BrandDirection,
  BrandDirectionKey,
  BrandKitSpec,
  CommerceBusiness,
  StoreConfig,
} from './types.ts';

export type BrandModifier =
  | 'default'
  | 'more_premium'
  | 'more_playful'
  | 'more_technical'
  | 'more_editorial'
  | 'change_audience'
  | 'change_personality'
  | 'generate_more';

export interface BrandCategoryMeta {
  code: BrandCategoryCode;
  label: string;
  description: string;
}

export const BRAND_CATEGORIES: BrandCategoryMeta[] = [
  { code: 'A', label: 'Premium & luxury', description: 'Quiet opulence, serif craft, tactile paper & stone tones.' },
  { code: 'B', label: 'Minimal & contemporary', description: 'Restrained Swiss grids, calm spacing, crisp legibility.' },
  { code: 'C', label: 'Editorial & fashion', description: 'Magazine pacing, asymmetric crops, dramatic type.' },
  { code: 'D', label: 'Bold & expressive', description: 'Confident chroma, playful geometry, high contrast.' },
  { code: 'E', label: 'Organic & natural', description: 'Botanical warmth, soft linen neutrals, earthy tones.' },
  { code: 'F', label: 'Technology & technical', description: 'Monospace specs, engineered grids, dark/light precision.' },
  { code: 'G', label: 'Lifestyle & commerce', description: 'High-trust everyday clarity, warm inviting cards.' },
  { code: 'H', label: 'Retro & heritage', description: 'Archival stamps, mid-century warmth, timeless seals.' },
  { code: 'I', label: 'Experimental', description: 'Brutalist frames, neon accents, avant-garde compositions.' },
];

export interface BrandTaxonomyEntry extends BrandKitSpec {
  palette: BrandDirection['palette'];
  typography: BrandDirection['typography'];
  layoutStyle: BrandDirection['layoutStyle'];
  industryTags: string[];
  audienceTags: string[];
  toneScore: {
    premium: number;
    playful: number;
    technical: number;
    editorial: number;
  };
  sampleHeadlineSuffix: string;
}

interface RawBrandSeed {
  id: string;
  name: string;
  cat: BrandCategoryCode;
  personality: string;
  audience: string;
  angle: string;
  logo: BrandKitSpec['logoConcept'];
  hero: BrandKitSpec['heroLayout'];
  nav: BrandKitSpec['navStyle'];
  grid: BrandKitSpec['gridStyle'];
  card: BrandKitSpec['cardStyle'];
  btn: BrandKitSpec['buttonStyle'];
  bgTx: BrandKitSpec['bgTreatment'];
  motion: BrandKitSpec['motionStyle'];
  icon: BrandKitSpec['iconStyle'];
  palette: BrandDirection['palette'];
  displayFont: string;
  bodyFont: string;
  radius: string;
  weight: number;
  tracking: string;
  upper?: boolean;
  tags: string[];
  audTags: string[];
  tone: [number, number, number, number]; // premium, playful, technical, editorial
  pack: string;
  photo: string;
  mTone: string;
  social: string;
  promo: string;
  email: string;
  headline: string;
}

const CAT_LABEL: Record<BrandCategoryCode, string> = {
  A: 'Premium & luxury',
  B: 'Minimal & contemporary',
  C: 'Editorial & fashion',
  D: 'Bold & expressive',
  E: 'Organic & natural',
  F: 'Technology & technical',
  G: 'Lifestyle & commerce',
  H: 'Retro & heritage',
  I: 'Experimental',
};

const F_SERIF = "'Fraunces', Georgia, serif";
const F_PLAYFAIR = "'Playfair Display', Georgia, serif";
const F_INTER = "'Inter', ui-sans-serif, system-ui, sans-serif";
const F_JAKARTA = "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif";
const F_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";
const F_GEORGIA = "Georgia, 'Times New Roman', serif";

const RAW_SEEDS: RawBrandSeed[] = [
  // ───────── A. PREMIUM & LUXURY (12) ─────────
  {
    id: 'a01-quiet-atelier', name: 'Quiet Atelier', cat: 'A', personality: 'Whispered, architectural, unhurried', audience: 'Discerning professionals', angle: 'Crafted materials without visible logos',
    logo: 'wide-tracked', hero: 'editorial-asymmetric', nav: 'centered-brand', grid: 'editorial-2col', card: 'editorial-caption', btn: 'underline-arrow', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#F9F7F3', surface: '#FFFFFF', ink: '#1B1A17', muted: '#6A655B', accent: '#1B1A17', accentInk: '#F9F7F3', border: '#E6E0D6' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '2px', weight: 300, tracking: '-0.03em', tags: ['luxury', 'fashion', 'home', 'travel', 'leather', 'jewelry'], audTags: ['affluent', 'professionals', 'design'], tone: [98, 8, 22, 92],
    pack: 'Unbleached cotton dust bags & blind-debossed sleeves', photo: 'Soft north-window light, generous negative space', mTone: 'Understated, declarative, tactile', social: 'Full-bleed detail crops with single-line captions', promo: 'Private seasonal archive releases only', email: 'Plain serif letters with white borders', headline: 'Made to age quietly with every journey.',
  },
  {
    id: 'a02-obsidian-maison', name: 'Obsidian Maison', cat: 'A', personality: 'Nocturnal, sculptural, poised', audience: 'Luxury night-and-travel buyers', angle: 'Low-light elegance and precision finishes',
    logo: 'wordmark-serif', hero: 'full-bleed', nav: 'minimal-split', grid: 'featured-lead', card: 'borderless', btn: 'outline-crisp', bgTx: 'grain-dark', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#0B0B0C', surface: '#151517', ink: '#F4F1EA', muted: '#9A958B', accent: '#D8C39E', accentInk: '#14120F', border: '#2A2926' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '0px', weight: 400, tracking: '-0.02em', tags: ['luxury', 'jewelry', 'watches', 'fragrance', 'electronics', 'travel'], audTags: ['affluent', 'collectors'], tone: [99, 5, 35, 86],
    pack: 'Matte charcoal rigid boxes with brushed champagne foil', photo: 'Chiaroscuro studio shadows, subtle rim lighting', mTone: 'Poised, cinematic, sparse', social: 'Moody monochrome sequences with gold accents', promo: 'Invitation-only numbered editions', email: 'Dark gallery layout with centered serif titles', headline: 'Precision objects for after-hours living.',
  },
  {
    id: 'a03-alabaster-gallery', name: 'Alabaster Gallery', cat: 'A', personality: 'Museum-calm, pure, discerning', audience: 'Architecture & interior lovers', angle: 'Everyday objects curated like gallery pieces',
    logo: 'dot-prefix', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'borderless', btn: 'solid-sharp', bgTx: 'solid', motion: 'calm-fade', icon: 'none-typo',
    palette: { bg: '#FCFBF9', surface: '#F3F0EA', ink: '#24211D', muted: '#7A736A', accent: '#3D372E', accentInk: '#FCFBF9', border: '#E4DED5' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '0px', weight: 300, tracking: '-0.03em', tags: ['home', 'decor', 'ceramics', 'lighting', 'art', 'travel'], audTags: ['design', 'affluent'], tone: [94, 10, 20, 88],
    pack: 'Recycled alabaster pulp trays & numbered cards', photo: 'Plinth photography on matte plaster', mTone: 'Calm, curatorial, concise', social: 'Plinth triptychs and material macros', promo: 'Collector pairs & curation notes', email: 'Museum bulletin format', headline: 'Objects chosen to hold a room quietly.',
  },
  {
    id: 'a04-espresso-reserve', name: 'Espresso Reserve', cat: 'A', personality: 'Rich, grounded, heirloom-grade', audience: 'Coffee, leather & carry enthusiasts', angle: 'Warm craftsmanship built for decades',
    logo: 'monogram-boxed', hero: 'split', nav: 'bordered-bar', grid: 'editorial-2col', card: 'hairline', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#F4EFE8', surface: '#FFFFFF', ink: '#2A1E17', muted: '#756358', accent: '#5A3825', accentInk: '#FFF9F2', border: '#DFD4C6' },
    displayFont: F_SERIF, bodyFont: F_JAKARTA, radius: '4px', weight: 400, tracking: '-0.02em', tags: ['coffee', 'leather', 'bags', 'travel', 'kitchen', 'menswear'], audTags: ['enthusiasts', 'professionals'], tone: [92, 14, 24, 76],
    pack: 'Kraft rigid boxes with stitched wax-cord seals', photo: 'Rich amber highlights over walnut surfaces', mTone: 'Knowledgeable, grounded, warm', social: 'Craft process clips and patina timelines', promo: 'Care-kit bundles & lifetime repair note', email: 'Roaster-style dispatch letter', headline: 'Built rich enough to earn its patina.',
  },
  {
    id: 'a05-champagne-house', name: 'Champagne House', cat: 'A', personality: 'Luminous, poised, celebratory', audience: 'Beauty, gifting & skincare buyers', angle: 'Refined daily rituals with soft radiance',
    logo: 'italic-accent', hero: 'centered', nav: 'centered-brand', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#FBF8F4', surface: '#FFFFFF', ink: '#2C241E', muted: '#85776C', accent: '#9B7B56', accentInk: '#FFFFFF', border: '#EDE5DB' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '16px', weight: 400, tracking: '-0.015em', tags: ['beauty', 'skincare', 'fragrance', 'jewelry', 'gifts'], audTags: ['women', 'gifting', 'affluent'], tone: [95, 22, 10, 84],
    pack: 'Pearl-coated sleeves with satin grosgrain ties', photo: 'Sunlit glass caustics on cream silk', mTone: 'Graceful, sensory, effortless', social: 'Ritual reels in golden morning light', promo: 'Complimentary gift wrapping cues', email: 'Airy cream lookbook email', headline: 'Daily rituals finished in soft gold.',
  },
  {
    id: 'a06-forest-reserve', name: 'Forest Reserve', cat: 'A', personality: 'Composed, private-club, enduring', audience: 'Executive commuters & outdoorsmen', angle: 'Heritage British-meets-Alpine restraint',
    logo: 'stamp-seal', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'solid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F4F5F2', surface: '#FFFFFF', ink: '#102019', muted: '#52635B', accent: '#123A2A', accentInk: '#F4F5F2', border: '#D7DFD9' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '4px', weight: 400, tracking: '-0.025em', tags: ['travel', 'outerwear', 'golf', 'menswear', 'leather', 'bags'], audTags: ['professionals', 'affluent'], tone: [94, 8, 36, 74],
    pack: 'Deep racing-green wraps with linen twine', photo: 'Overcast editorial location frames', mTone: 'Steady, assured, understated', social: 'Estate-calm flatlays and travel notes', promo: 'Seasonal member previews', email: 'Club dispatch header', headline: 'Tailored utility for long-haul days.',
  },
  {
    id: 'a07-satin-noir', name: 'Satin Noir', cat: 'A', personality: 'Velvet, minimal, sculptural', audience: 'Evening accessories & beauty buyers', angle: 'Monochrome glamour with sharp poise',
    logo: 'wide-tracked', hero: 'magazine', nav: 'minimal-split', grid: 'editorial-2col', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'grain-dark', motion: 'editorial-glide', icon: 'none-typo',
    palette: { bg: '#0E0E10', surface: '#17171B', ink: '#F5F5F7', muted: '#9999A3', accent: '#FFFFFF', accentInk: '#0E0E10', border: '#2D2D34' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '0px', weight: 300, tracking: '-0.03em', upper: true, tags: ['fashion', 'beauty', 'jewelry', 'luxury', 'accessories'], audTags: ['fashion', 'affluent'], tone: [96, 6, 30, 94],
    pack: 'Soft-touch obsidian drawers with embossed mark', photo: 'High-contrast specular highlights', mTone: 'Razor-sharp, hushed, confident', social: 'Zero-text editorial carousels', promo: 'Limited drop waitlists', email: 'Black-on-black lookbook frame', headline: 'SHARP SILHOUETTES. ZERO NOISE.',
  },
  {
    id: 'a08-slate-bespoke', name: 'Slate Bespoke', cat: 'A', personality: 'Tailored, cool, diplomatic', audience: 'Business travelers & architects', angle: 'Boardroom-ready precision in cool slate',
    logo: 'underline-mark', hero: 'spec-column', nav: 'bordered-bar', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'thin-line',
    palette: { bg: '#F4F6F8', surface: '#FFFFFF', ink: '#141B24', muted: '#5B6778', accent: '#1F2F42', accentInk: '#FFFFFF', border: '#D9E0E8' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '3px', weight: 400, tracking: '-0.03em', tags: ['travel', 'tech', 'office', 'bags', 'watches', 'menswear'], audTags: ['professionals', 'minimalists'], tone: [90, 8, 62, 68],
    pack: 'Brushed slate slipcases with spec index cards', photo: 'Crisp orthographic angles on cool stone', mTone: 'Measured, precise, trustworthy', social: 'Clean product dimension breakdowns', promo: 'Complete carry-system sets', email: 'Grid-aligned executive brief', headline: 'Engineered poise for daily transit.',
  },
  {
    id: 'a09-ivory-couture', name: 'Ivory Couture', cat: 'A', personality: 'Airy, poised, editorial', audience: 'Modern womenswear & linen shoppers', angle: 'Effortless European warmth and drape',
    logo: 'wordmark-serif', hero: 'editorial-asymmetric', nav: 'centered-brand', grid: 'editorial-2col', card: 'editorial-caption', btn: 'outline-crisp', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'none-typo',
    palette: { bg: '#FAF8F5', surface: '#FFFFFF', ink: '#292524', muted: '#78716C', accent: '#44403C', accentInk: '#FAF8F5', border: '#E7E5E4' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '0px', weight: 400, tracking: '-0.015em', tags: ['fashion', 'home', 'linen', 'wellness', 'gifts'], audTags: ['women', 'design'], tone: [93, 15, 10, 95],
    pack: 'Tissue-lined cream cartons with pressed label', photo: 'Soft film grain daylight portraits', mTone: 'Poetic, restrained, feminine', social: 'Tall lookbook crops with generous margins', promo: 'Pre-order capsule windows', email: 'Magazine-column letter', headline: 'Quiet silhouettes for sunlit mornings.',
  },
  {
    id: 'a10-bronze-monolith', name: 'Bronze Monolith', cat: 'A', personality: 'Weighty, sculptural, decisive', audience: 'Design collectors & audio buyers', angle: 'Architectural heft and warm metallurgy',
    logo: 'bracket-tech', hero: 'full-bleed', nav: 'utility-strip', grid: 'featured-lead', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'grain-dark', motion: 'calm-fade', icon: 'sharp-geometric',
    palette: { bg: '#12100E', surface: '#1C1916', ink: '#F2ECE4', muted: '#9F9385', accent: '#B08962', accentInk: '#12100E', border: '#312B25' },
    displayFont: F_SERIF, bodyFont: F_MONO, radius: '0px', weight: 300, tracking: '-0.025em', tags: ['audio', 'home', 'lighting', 'luxury', 'electronics', 'watches'], audTags: ['collectors', 'design', 'affluent'], tone: [96, 4, 68, 82],
    pack: 'Molded charcoal foam & brushed metal spec plate', photo: 'Sculptural low-angle metal reflections', mTone: 'Authoritative, sparse, material-first', social: 'Macro surface studies', promo: 'Founder batch serial numbers', email: 'Specification gallery dispatch', headline: 'Machined permanence for modern spaces.',
  },
  {
    id: 'a11-nordic-marble', name: 'Nordic Marble', cat: 'A', personality: 'Cool, serene, tactile', audience: 'Bath, spa & minimal home buyers', angle: 'Mineral purity and calm routines',
    logo: 'lowercase-grotesk', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'borderless', btn: 'soft-tonal', bgTx: 'solid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F7F8F9', surface: '#FFFFFF', ink: '#1E2429', muted: '#6C7680', accent: '#485665', accentInk: '#FFFFFF', border: '#E1E6EA' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '10px', weight: 300, tracking: '-0.03em', tags: ['wellness', 'skincare', 'home', 'bath', 'travel'], audTags: ['minimalists', 'affluent'], tone: [89, 12, 34, 78],
    pack: 'Frosted matte pouches with clean typographic bands', photo: 'Cool daylight over honed stone', mTone: 'Restorative, clear, calm', social: 'Clean flatlays on veined marble', promo: 'Refill duo savings', email: 'Minimal spacious care guide', headline: 'Mineral calm for everyday rituals.',
  },
  {
    id: 'a12-burgundy-salon', name: 'Burgundy Salon', cat: 'A', personality: 'Intimate, storied, cultivated', audience: 'Leather, fragrance & fine goods buyers', angle: 'Old-world salon warmth modernized',
    logo: 'stamp-seal', hero: 'magazine', nav: 'centered-brand', grid: 'editorial-2col', card: 'tinted-panel', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#FBF7F5', surface: '#F3ECEA', ink: '#241317', muted: '#7A5F65', accent: '#5B1F2E', accentInk: '#FBF7F5', border: '#E2D4D6' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '4px', weight: 500, tracking: '-0.02em', tags: ['fragrance', 'leather', 'gifts', 'wine', 'fashion', 'home'], audTags: ['affluent', 'gifting'], tone: [95, 10, 12, 90],
    pack: 'Oxblood ribboned boxes with cream vellum insert', photo: 'Warm candlelight tone and velvet shadows', mTone: 'Cultivated, sensual, literary', social: 'Editorial still-life pairings', promo: 'Private tasting & scent notes', email: 'Salon invitation style', headline: 'Crafted with quiet European character.',
  },

  // ───────── B. MINIMAL & CONTEMPORARY (12) ─────────
  {
    id: 'b01-swiss-grid', name: 'Swiss Grid', cat: 'B', personality: 'Rational, spotless, typographic', audience: 'Practical design-literate buyers', angle: 'Fewer objects, clearer utility, fair pricing',
    logo: 'dot-prefix', hero: 'spec-column', nav: 'bordered-bar', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#FFFFFF', surface: '#F8F9FA', ink: '#111111', muted: '#5C6166', accent: '#111111', accentInk: '#FFFFFF', border: '#E3E5E8' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '2px', weight: 400, tracking: '-0.04em', tags: ['travel', 'office', 'tech', 'home', 'basics', 'stationery'], audTags: ['minimalists', 'design', 'professionals'], tone: [72, 12, 82, 70],
    pack: 'Pure white folding cartons with black index grid', photo: 'Clean neutral backdrops, straight-on angles', mTone: 'Direct, factual, zero fluff', social: 'Strict grid tiles with monospace labels', promo: 'Transparent bundle pricing', email: 'Two-column Swiss spec email', headline: 'Essential objects. Nothing extra.',
  },
  {
    id: 'b02-nordic-air', name: 'Nordic Air', cat: 'B', personality: 'Light, calm, human', audience: 'Everyday home & travel shoppers', angle: 'Clutter-free design priced fairly',
    logo: 'lowercase-grotesk', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'borderless', btn: 'solid-pill', bgTx: 'solid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#FFFFFF', surface: '#F4F6F5', ink: '#18221D', muted: '#617068', accent: '#234234', accentInk: '#FFFFFF', border: '#E2E8E5' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '12px', weight: 300, tracking: '-0.03em', tags: ['home', 'travel', 'wellness', 'kitchen', 'basics'], audTags: ['minimalists', 'families'], tone: [78, 22, 34, 62],
    pack: 'Recycled flat-pack sleeves with soy ink', photo: 'Airy diffused daylight in pale rooms', mTone: 'Calm, welcoming, transparent', social: 'Breathing-room lifestyle frames', promo: 'Starter sets with free shipping note', email: 'Soft spacious digest', headline: 'Lighter routines for calmer days.',
  },
  {
    id: 'b03-mono-paper', name: 'Mono Paper', cat: 'B', personality: 'Crisp, literary, understated', audience: 'Stationery, desk & book lovers', angle: 'Paper-first tactile minimalism',
    logo: 'wordmark-serif', hero: 'split', nav: 'minimal-split', grid: 'editorial-2col', card: 'hairline', btn: 'outline-crisp', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F7F6F2', surface: '#FFFFFF', ink: '#1F1F1D', muted: '#6E6D68', accent: '#2F2F2B', accentInk: '#FFFFFF', border: '#DDDCD6' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '2px', weight: 300, tracking: '-0.025em', tags: ['stationery', 'office', 'home', 'gifts', 'travel'], audTags: ['design', 'minimalists'], tone: [80, 14, 28, 86],
    pack: 'Belly-banded uncoated paper wraps', photo: 'Overhead desk flatlays on linen paper', mTone: 'Thoughtful, concise, quiet', social: 'Quote cards & tactile paper closeups', promo: 'Refill subscriptions', email: 'Plaintext-feel essay newsletter', headline: 'Quiet tools for focused work.',
  },
  {
    id: 'b04-cobalt-clarity', name: 'Cobalt Clarity', cat: 'B', personality: 'Crisp, smart, modern', audience: 'Urban commuters & smart-carry fans', angle: 'Functional clarity with one vivid signal',
    logo: 'lowercase-grotesk', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'crisp-snap', icon: 'rounded-soft',
    palette: { bg: '#F7F9FC', surface: '#FFFFFF', ink: '#0F172A', muted: '#5B677B', accent: '#1D4ED8', accentInk: '#FFFFFF', border: '#E1E7F0' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '12px', weight: 500, tracking: '-0.03em', tags: ['travel', 'tech', 'office', 'electronics', 'bags'], audTags: ['professionals', 'urban'], tone: [68, 32, 74, 54],
    pack: 'Crisp white boxes with cobalt tear-strip', photo: 'Clean shadow-controlled product cutouts', mTone: 'Smart, clear, energetic', social: 'Feature highlight carousels', promo: 'Travel-ready kit savings', email: 'Sharp icon-led product updates', headline: 'Pack smarter. Move faster.',
  },
  {
    id: 'b05-emerald-pure', name: 'Emerald Pure', cat: 'B', personality: 'Fresh, confident, contemporary', audience: 'Modern conscious consumers', angle: 'Clean utility anchored in botanical green',
    logo: 'dot-prefix', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'borderless', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F7FAF8', surface: '#FFFFFF', ink: '#0D1B12', muted: '#54665A', accent: '#15803D', accentInk: '#FFFFFF', border: '#DDE7DF' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '14px', weight: 400, tracking: '-0.035em', tags: ['wellness', 'travel', 'home', 'eco', 'hydration', 'outdoor'], audTags: ['eco', 'minimalists'], tone: [74, 28, 46, 56],
    pack: 'FSC matte boxes with plant-based inks', photo: 'Crisp daylight paired with subtle foliage', mTone: 'Clear, honest, optimistic', social: 'Bright product cards with short facts', promo: 'Refill & reuse pairs', email: 'Clean green-accent digest', headline: 'Simple gear built to last longer.',
  },
  {
    id: 'b06-limestone-form', name: 'Limestone Form', cat: 'B', personality: 'Soft, architectural, calm', audience: 'Modern apartment dwellers', angle: 'Tonal harmony for living spaces',
    logo: 'wide-tracked', hero: 'grid-mosaic', nav: 'centered-brand', grid: 'editorial-2col', card: 'tinted-panel', btn: 'soft-tonal', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F5F3EF', surface: '#EAE6DF', ink: '#2B2926', muted: '#746F68', accent: '#524D45', accentInk: '#F5F3EF', border: '#DDD7CE' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '8px', weight: 300, tracking: '-0.025em', tags: ['home', 'decor', 'kitchen', 'wellness', 'travel'], audTags: ['minimalists', 'design'], tone: [82, 14, 24, 72],
    pack: 'Stone-grey recycled board with quiet deboss', photo: 'Soft tonal shadow interplay', mTone: 'Grounded, calm, uncluttered', social: 'Tonal moodboard grids', promo: 'Room-kit bundles', email: 'Airy beige editorial grid', headline: 'Calm shapes for lived-in spaces.',
  },
  {
    id: 'b07-zero-chrome', name: 'Zero Chrome', cat: 'B', personality: 'Ultra-lean, fast, honest', audience: 'Everyday utility shoppers', angle: 'Zero decoration, pure product value',
    logo: 'underline-mark', hero: 'spec-column', nav: 'minimal-split', grid: 'compact-4col', card: 'hairline', btn: 'solid-sharp', bgTx: 'solid', motion: 'minimal-static', icon: 'none-typo',
    palette: { bg: '#FFFFFF', surface: '#F5F5F5', ink: '#0A0A0A', muted: '#636363', accent: '#0A0A0A', accentInk: '#FFFFFF', border: '#E5E5E5' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '0px', weight: 500, tracking: '-0.03em', tags: ['basics', 'travel', 'office', 'tech', 'hardware'], audTags: ['minimalists', 'budget'], tone: [58, 12, 76, 48],
    pack: 'Recycled mailers with barcode label only', photo: 'Neutral studio cutouts, full spec crop', mTone: 'Blunt, helpful, transparent', social: 'Direct price-to-value comparisons', promo: 'Volume staples pricing', email: 'Plainlist release notes', headline: 'No filler. Just the essentials.',
  },
  {
    id: 'b08-soft-concrete', name: 'Soft Concrete', cat: 'B', personality: 'Urban, poised, neutral', audience: 'Designers & creative freelancers', angle: 'Cool urban essentials without flash',
    logo: 'lowercase-grotesk', hero: 'split', nav: 'bordered-bar', grid: 'airy-3col', card: 'tinted-panel', btn: 'solid-sharp', bgTx: 'solid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#EFEFF0', surface: '#FFFFFF', ink: '#1D1E20', muted: '#67696E', accent: '#2E3136', accentInk: '#FFFFFF', border: '#DCDDE0' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '6px', weight: 400, tracking: '-0.03em', tags: ['bags', 'travel', 'tech', 'menswear', 'office'], audTags: ['urban', 'design'], tone: [76, 16, 62, 68],
    pack: 'Concrete-tone sleeves with stark typography', photo: 'Soft overcast studio concrete props', mTone: 'Cool, restrained, pragmatic', social: 'Studio desk & commute scenes', promo: 'Seasonal monochrome capsules', email: 'Clean grey-white split layout', headline: 'Built for the daily city circuit.',
  },
  {
    id: 'b09-fog-studio', name: 'Fog Studio', cat: 'B', personality: 'Quiet, atmospheric, pale', audience: 'Skincare & fragrance minimalists', angle: 'Featherlight clarity with muted tones',
    logo: 'dot-prefix', hero: 'centered', nav: 'minimal-split', grid: 'airy-3col', card: 'borderless', btn: 'soft-tonal', bgTx: 'radial-tint', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F4F6F8', surface: '#FFFFFF', ink: '#222A33', muted: '#6D7A87', accent: '#5D7083', accentInk: '#FFFFFF', border: '#DFE5EC' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '18px', weight: 300, tracking: '-0.025em', tags: ['skincare', 'wellness', 'fragrance', 'home'], audTags: ['women', 'minimalists'], tone: [79, 18, 28, 70],
    pack: 'Frosted recyclable tubes with thin type', photo: 'Diffused misty light, translucent glass', mTone: 'Soft, factual, soothing', social: 'Minimal texture swatches', promo: 'Routine trios', email: 'Calm centered single-column', headline: 'Gentle formulas without the clutter.',
  },
  {
    id: 'b10-terracotta-min', name: 'Quiet Clay', cat: 'B', personality: 'Warm minimal, sculptural', audience: 'Modern kitchen & home buyers', angle: 'Clean lines softened by baked clay',
    logo: 'wordmark-serif', hero: 'editorial-asymmetric', nav: 'clean-row', grid: 'editorial-2col', card: 'borderless', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#FAF5F1', surface: '#FFFFFF', ink: '#2A1D19', muted: '#7A635C', accent: '#B55B3D', accentInk: '#FFFFFF', border: '#EADED6' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '10px', weight: 400, tracking: '-0.02em', tags: ['kitchen', 'home', 'ceramics', 'gifts', 'coffee'], audTags: ['design', 'families'], tone: [76, 30, 14, 78],
    pack: 'Natural kraft with rust-ink stamp', photo: 'Warm afternoon window shadows', mTone: 'Warm, plainspoken, refined', social: 'Tabletop pairings & texture zoom', promo: 'Hosting set bundles', email: 'Warm cream story cards', headline: 'Warm objects made for daily tables.',
  },
  {
    id: 'b11-graph-minimal', name: 'Graph Minimal', cat: 'B', personality: 'Crisp, structured, modern', audience: 'Analysts, founders & gear nerds', angle: 'Specs surfaced cleanly without clutter',
    logo: 'split-slash', hero: 'spec-column', nav: 'utility-strip', grid: 'spec-list', card: 'hairline', btn: 'outline-crisp', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#FAFBFC', surface: '#FFFFFF', ink: '#101820', muted: '#5A6673', accent: '#0F766E', accentInk: '#FFFFFF', border: '#DFE5EA' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '4px', weight: 400, tracking: '-0.03em', tags: ['tech', 'travel', 'office', 'outdoor', 'electronics'], audTags: ['tech', 'professionals'], tone: [70, 14, 88, 52],
    pack: 'Grid-printed sleeve with weight & spec table', photo: 'Crisp front/side/detail triplets', mTone: 'Exact, measured, transparent', social: 'Measured comparison diagrams', promo: 'Verified kit pricing', email: 'Compact changelog-style launch mail', headline: 'Every gram and seam accounted for.',
  },
  {
    id: 'b12-daylight-civic', name: 'Daylight Civic', cat: 'B', personality: 'Honest, friendly, orderly', audience: 'Everyday global shoppers', angle: 'Accessible design that feels effortlessly clear',
    logo: 'lowercase-grotesk', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'solid', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FFFFFF', surface: '#F6F7F9', ink: '#151921', muted: '#5F6878', accent: '#334155', accentInk: '#FFFFFF', border: '#E4E7EC' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '14px', weight: 500, tracking: '-0.025em', tags: ['basics', 'travel', 'home', 'kids', 'office'], audTags: ['families', 'everyday'], tone: [64, 42, 40, 44],
    pack: 'Clean recyclable cartons with clear icons', photo: 'Bright even daylight lifestyle shots', mTone: 'Clear, helpful, down-to-earth', social: 'Quick use-case tips & checklists', promo: 'Free shipping threshold progress', email: 'Simple icon-card updates', headline: 'Made simply for everyday trips.',
  },

  // ───────── C. EDITORIAL & FASHION (12) ─────────
  {
    id: 'c01-runway-issue', name: 'Runway Issue', cat: 'C', personality: 'Dramatic, high-fashion, sharp', audience: 'Fashion-forward urban shoppers', angle: 'Every drop presented as a numbered issue',
    logo: 'wide-tracked', hero: 'magazine', nav: 'centered-brand', grid: 'editorial-2col', card: 'editorial-caption', btn: 'underline-arrow', bgTx: 'solid', motion: 'editorial-glide', icon: 'none-typo',
    palette: { bg: '#FFFFFF', surface: '#F5F4F2', ink: '#0E0E0E', muted: '#696662', accent: '#0E0E0E', accentInk: '#FFFFFF', border: '#DFDDD9' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '0px', weight: 500, tracking: '-0.03em', upper: true, tags: ['fashion', 'eyewear', 'accessories', 'bags', 'jewelry'], audTags: ['fashion', 'urban'], tone: [92, 16, 14, 99],
    pack: 'Issue-stamped black tissue & woven ribbons', photo: 'Full-bleed flash editorial portraits', mTone: 'Terse, evocative, seasonal', social: 'Numbered magazine cover carousels', promo: 'Limited issue drops', email: 'Vertical editorial spread', headline: 'ISSUE 04: BUILT FOR TRANSIT.',
  },
  {
    id: 'c02-milan-lookbook', name: 'Milan Lookbook', cat: 'C', personality: 'Romantic, sharp, sculptural', audience: 'Luxury fashion & eyewear buyers', angle: 'Bold Italian serif tension against bright ground',
    logo: 'italic-accent', hero: 'editorial-asymmetric', nav: 'minimal-split', grid: 'featured-lead', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#FAF7F2', surface: '#FFFFFF', ink: '#1D1814', muted: '#746A5F', accent: '#8C2D19', accentInk: '#FAF7F2', border: '#E4DCD0' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '0px', weight: 400, tracking: '-0.02em', tags: ['fashion', 'eyewear', 'leather', 'travel', 'shoes'], audTags: ['fashion', 'affluent'], tone: [94, 18, 12, 98],
    pack: 'Cream rigid box with vermilion wax mark', photo: 'Hard Mediterranean sun shadows', mTone: 'Confident, chic, expressive', social: 'Cinematic aspect-ratio reels', promo: 'Private archive access', email: 'Lookbook spread newsletter', headline: 'Sharper luggage for longer summers.',
  },
  {
    id: 'c03-paris-journal', name: 'Paris Journal', cat: 'C', personality: 'Intellectual, literary, warm', audience: 'Culture-loving apparel & gift buyers', angle: 'Slow essays paired with considered objects',
    logo: 'wordmark-serif', hero: 'split', nav: 'centered-brand', grid: 'editorial-2col', card: 'borderless', btn: 'underline-arrow', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'none-typo',
    palette: { bg: '#F8F5EF', surface: '#FFFFFF', ink: '#1E2430', muted: '#6A707C', accent: '#273A5E', accentInk: '#F8F5EF', border: '#E2DDD2' },
    displayFont: F_SERIF, bodyFont: F_GEORGIA, radius: '2px', weight: 300, tracking: '-0.02em', tags: ['fashion', 'books', 'stationery', 'home', 'travel', 'gifts'], audTags: ['design', 'cultural'], tone: [88, 18, 10, 97],
    pack: 'Newspaper-print wraps inside crisp kraft', photo: '35mm natural grain candid scenes', mTone: 'Witty, cultured, unhurried', social: 'Journal spreads & street observations', promo: 'Curated reading + object pairings', email: 'Sunday journal dispatch', headline: 'Dispatches from well-packed weekends.',
  },
  {
    id: 'c04-tokyo-zines', name: 'Tokyo Zine', cat: 'C', personality: 'Precise, avant, high-contrast', audience: 'Streetwear & accessory collectors', angle: 'Crisp bilingual layout tension & grid captions',
    logo: 'bracket-tech', hero: 'grid-mosaic', nav: 'utility-strip', grid: 'compact-4col', card: 'sharp-frame', btn: 'outline-crisp', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#F6F6F4', surface: '#FFFFFF', ink: '#141414', muted: '#6B6B68', accent: '#D62828', accentInk: '#FFFFFF', border: '#141414' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '0px', weight: 500, tracking: '-0.03em', upper: true, tags: ['fashion', 'streetwear', 'accessories', 'tech', 'travel'], audTags: ['youth', 'collectors', 'urban'], tone: [72, 48, 72, 95],
    pack: 'Shrink-banded zine mailers with edition sticker', photo: 'Overhead catalog grids on crisp paper', mTone: 'Graphic, clipped, energetic', social: 'Collage zine tiles with index numbers', promo: 'Timed capsule drops', email: 'Grid-indexed drop bulletin', headline: 'CATALOG 09 — DAILY CARRY.',
  },
  {
    id: 'c05-cobalt-editorial', name: 'Cobalt Press', cat: 'C', personality: 'Electric, literate, confident', audience: 'Creative-industry professionals', angle: 'Classic serif authority with vivid cobalt ink',
    logo: 'wordmark-serif', hero: 'magazine', nav: 'bordered-bar', grid: 'editorial-2col', card: 'hairline', btn: 'solid-sharp', bgTx: 'solid', motion: 'editorial-glide', icon: 'none-typo',
    palette: { bg: '#FFFFFF', surface: '#F3F6FD', ink: '#0A1633', muted: '#516080', accent: '#1D4ED8', accentInk: '#FFFFFF', border: '#D7E1F7' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '2px', weight: 500, tracking: '-0.025em', tags: ['fashion', 'office', 'stationery', 'travel', 'media'], audTags: ['design', 'professionals'], tone: [84, 34, 42, 94],
    pack: 'Crisp cotton mailers with cobalt ink stamp', photo: 'Sharp editorial portraits on white', mTone: 'Articulate, decisive, fresh', social: 'Bold serif quotes on cobalt blocks', promo: 'First-edition drops', email: 'Print-press header email', headline: 'Dressed sharp for every departure.',
  },
  {
    id: 'c06-olive-monograph', name: 'Olive Monograph', cat: 'C', personality: 'Editorial, tactile, earthy', audience: 'Menswear & utility enthusiasts', angle: 'Archival field-journal sophistication',
    logo: 'stamp-seal', hero: 'editorial-asymmetric', nav: 'clean-row', grid: 'featured-lead', card: 'editorial-caption', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#F4F3EC', surface: '#FFFFFF', ink: '#22241B', muted: '#686C58', accent: '#4C5736', accentInk: '#F4F3EC', border: '#DBD9CC' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '2px', weight: 400, tracking: '-0.02em', tags: ['menswear', 'travel', 'outdoor', 'bags', 'watches'], audTags: ['enthusiasts', 'design'], tone: [86, 14, 38, 92],
    pack: 'Olive canvas-grain sleeves with cotton cord', photo: 'Muted film tones in natural terrain', mTone: 'Measured, field-tested, storied', social: 'Numbered field-note carousels', promo: 'Field kit pairings', email: 'Monograph dispatch', headline: 'Field notes turned into luggage.',
  },
  {
    id: 'c07-rosewood-edit', name: 'Rosewood Edit', cat: 'C', personality: 'Modern poetic, warm, confident', audience: 'Beauty, jewelry & gift buyers', angle: 'Curated monthly edits with sharp photography',
    logo: 'italic-accent', hero: 'centered', nav: 'centered-brand', grid: 'editorial-2col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#FBF5F4', surface: '#F4E9E7', ink: '#2B1A1A', muted: '#7A5E5E', accent: '#9B4D50', accentInk: '#FFFFFF', border: '#E8D5D2' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '12px', weight: 400, tracking: '-0.02em', tags: ['beauty', 'jewelry', 'gifts', 'fashion', 'wellness'], audTags: ['women', 'gifting'], tone: [88, 28, 12, 92],
    pack: 'Blush-matte boxes with deep rose seal', photo: 'Warm diffused portrait lighting', mTone: 'Warm, discerning, intimate', social: 'Editorial gift-edit grids', promo: 'Seasonal curated boxes', email: 'Editor’s pick letter', headline: 'An edit worth keeping close.',
  },
  {
    id: 'c08-highline-black', name: 'Highline Black', cat: 'C', personality: 'Cosmopolitan, taut, graphic', audience: 'Architecture & urban fashion buyers', angle: 'Magazine boldness on stark pure canvas',
    logo: 'split-slash', hero: 'full-bleed', nav: 'minimal-split', grid: 'editorial-2col', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'grain-dark', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#101010', surface: '#181818', ink: '#FFFFFF', muted: '#999999', accent: '#E5E5E5', accentInk: '#101010', border: '#2E2E2E' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '0px', weight: 300, tracking: '-0.04em', upper: true, tags: ['fashion', 'travel', 'bags', 'eyewear', 'tech'], audTags: ['urban', 'design'], tone: [90, 12, 54, 96],
    pack: 'Rigid black folio box with die-cut band', photo: 'Architectural night flash frames', mTone: 'Clipped, bold, metropolitan', social: 'Tall monochrome campaign crops', promo: 'Member-only archive drops', email: 'Full-width editorial strips', headline: 'DESIGNED FOR THE NIGHT FLIGHT.',
  },
  {
    id: 'c09-ochre-press', name: 'Ochre Press', cat: 'C', personality: 'Sun-washed, artistic, warm', audience: 'Home, ceramics & lifestyle buyers', angle: 'Mediterranean art-book sensibility',
    logo: 'wordmark-serif', hero: 'grid-mosaic', nav: 'clean-row', grid: 'editorial-2col', card: 'editorial-caption', btn: 'underline-arrow', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'none-typo',
    palette: { bg: '#FBF7EE', surface: '#FFFFFF', ink: '#262015', muted: '#7A6E57', accent: '#B37A20', accentInk: '#FFFFFF', border: '#EAE0CC' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '4px', weight: 400, tracking: '-0.02em', tags: ['home', 'ceramics', 'fashion', 'gifts', 'decor', 'travel'], audTags: ['design', 'cultural'], tone: [84, 34, 10, 93],
    pack: 'Sunlit kraft mailers with ochre spine tape', photo: 'Golden-hour shadow play on plaster', mTone: 'Artistic, bright, grounded', social: 'Art-book diptychs', promo: 'Artist-edition releases', email: 'Gallery newsletter columns', headline: 'Warm form inspired by slow travel.',
  },
  {
    id: 'c10-midnight-serif', name: 'Midnight Serif', cat: 'C', personality: 'Poised, cinematic, evening', audience: 'Travel, fragrance & watch buyers', angle: 'Deep navy velvet with luminous cream copy',
    logo: 'wordmark-serif', hero: 'split', nav: 'centered-brand', grid: 'featured-lead', card: 'borderless', btn: 'outline-crisp', bgTx: 'grain-dark', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#0B1324', surface: '#121D33', ink: '#F3EFE6', muted: '#94A2BB', accent: '#E5CFA3', accentInk: '#0B1324', border: '#243452' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '2px', weight: 400, tracking: '-0.02em', tags: ['travel', 'watches', 'fragrance', 'menswear', 'luxury'], audTags: ['affluent', 'professionals'], tone: [96, 8, 28, 92],
    pack: 'Navy linen boxes with gilt foil corners', photo: 'Warm tungsten highlights against indigo', mTone: 'Refined, quiet, nocturnal', social: 'Widescreen cinematic crops', promo: 'Evening release reminders', email: 'Midnight-blue invitation card', headline: 'Built for late departures.',
  },
  {
    id: 'c11-broadsheet', name: 'Broadsheet', cat: 'C', personality: 'Bold, journalistic, smart', audience: 'Informed everyday readers & buyers', angle: 'Clear newspaper hierarchy & ruled columns',
    logo: 'stamp-seal', hero: 'magazine', nav: 'bordered-bar', grid: 'spec-list', card: 'hairline', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'minimal-static', icon: 'none-typo',
    palette: { bg: '#F4F1EA', surface: '#FAF8F3', ink: '#141414', muted: '#5D5A52', accent: '#141414', accentInk: '#F4F1EA', border: '#BDB8AC' },
    displayFont: F_GEORGIA, bodyFont: F_INTER, radius: '0px', weight: 700, tracking: '-0.03em', tags: ['books', 'stationery', 'coffee', 'home', 'travel'], audTags: ['cultural', 'minimalists'], tone: [76, 20, 32, 96],
    pack: 'Newsprint-style protective inner wraps', photo: 'High-contrast documentary monochrome', mTone: 'Witty, frank, well-edited', social: 'Headline-first square cards', promo: 'Issue-dated subscriber offers', email: 'Ruled newspaper digest', headline: 'The daily kit, properly edited.',
  },
  {
    id: 'c12-crimson-atelier', name: 'Vermilion Edit', cat: 'C', personality: 'Audacious, refined, gallery-sharp', audience: 'Creative shoppers & collectors', angle: 'Minimal white disrupted by singular vermilion',
    logo: 'dot-prefix', hero: 'editorial-asymmetric', nav: 'minimal-split', grid: 'airy-3col', card: 'borderless', btn: 'solid-sharp', bgTx: 'solid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#FFFFFF', surface: '#F7F7F7', ink: '#121212', muted: '#676767', accent: '#C8281E', accentInk: '#FFFFFF', border: '#E4E4E4' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '0px', weight: 400, tracking: '-0.035em', tags: ['fashion', 'design', 'art', 'travel', 'bags', 'audio'], audTags: ['design', 'fashion'], tone: [82, 46, 36, 95],
    pack: 'White sleeves sealed with vermilion sticker', photo: 'Clean stark shadows, single-color props', mTone: 'Punchy, confident, gallery-clean', social: 'Red-dot campaign frames', promo: 'Limited edition numbered releases', email: 'Minimal stark editorial blast', headline: 'One sharp object changes the room.',
  },

  // ───────── D. BOLD & EXPRESSIVE (11) ─────────
  {
    id: 'd01-electric-lime', name: 'Kinetic Lime', cat: 'D', personality: 'Energetic, modern, fearless', audience: 'Next-gen creators & commuters', angle: 'High-visibility motion anchored in obsidian',
    logo: 'split-slash', hero: 'full-bleed', nav: 'clean-row', grid: 'airy-3col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'grain-dark', motion: 'spring-tactile', icon: 'sharp-geometric',
    palette: { bg: '#070B07', surface: '#101810', ink: '#F5FAF2', muted: '#94A692', accent: '#B8FF00', accentInk: '#071106', border: '#203020' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '16px', weight: 600, tracking: '-0.04em', tags: ['fitness', 'travel', 'tech', 'streetwear', 'audio', 'cycling'], audTags: ['youth', 'creators', 'active'], tone: [62, 82, 76, 68],
    pack: 'Matte black poly with neon lime pull-tab', photo: 'Flashy dynamic motion lighting', mTone: 'Punchy, direct, kinetic', social: 'High-energy kinetic reels', promo: 'Drop countdown badges', email: 'Bold lime-on-dark launch strip', headline: 'Move faster. Carry louder.',
  },
  {
    id: 'd02-pop-sorbet', name: 'Pop Sorbet', cat: 'D', personality: 'Joyful, sunny, approachable', audience: 'Weekend travelers & Gen-Z buyers', angle: 'Packing made effortless and playful',
    logo: 'lowercase-grotesk', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FFF7F2', surface: '#FFFFFF', ink: '#1E1A2B', muted: '#69627C', accent: '#F25C3B', accentInk: '#FFFFFF', border: '#F6E2D8' },
    displayFont: F_JAKARTA, bodyFont: F_JAKARTA, radius: '22px', weight: 700, tracking: '-0.03em', tags: ['travel', 'kids', 'gifts', 'beauty', 'hydration', 'accessories'], audTags: ['youth', 'families', 'playful'], tone: [42, 98, 22, 48],
    pack: 'Cheerful printed boxes with sticker sheet', photo: 'Vibrant color-blocked flatlays', mTone: 'Playful, snappy, encouraging', social: 'Stop-motion packing tricks', promo: 'Mix-and-match bundle savings', email: 'Rounded colorful card grids', headline: 'Bye suitcase chaos. Hello weekend.',
  },
  {
    id: 'd03-cobalt-punch', name: 'Cobalt Punch', cat: 'D', personality: 'Bold, electric, upbeat', audience: 'Everyday active buyers & students', angle: 'Unmistakable graphic punch with easy utility',
    logo: 'monogram-boxed', hero: 'split', nav: 'bordered-bar', grid: 'compact-4col', card: 'sharp-frame', btn: 'solid-pill', bgTx: 'solid', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#EFF4FF', surface: '#FFFFFF', ink: '#0A132F', muted: '#4C5A82', accent: '#1D4ED8', accentInk: '#FFFFFF', border: '#C7D7FE' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '18px', weight: 700, tracking: '-0.035em', tags: ['travel', 'tech', 'office', 'sports', 'basics'], audTags: ['youth', 'urban'], tone: [52, 86, 56, 52],
    pack: 'Royal-blue mailers with bold white wordmark', photo: 'Clean vibrant studio shadows', mTone: 'Upbeat, crisp, friendly', social: 'Bold color-block tips', promo: 'Build-your-bundle discounts', email: 'High-contrast card email', headline: 'Ready for every quick hop.',
  },
  {
    id: 'd04-citrus-studio', name: 'Citrus Studio', cat: 'D', personality: 'Zesty, witty, bright', audience: 'Beverage, kitchen & desk buyers', angle: 'Turning daily chores into bright moments',
    logo: 'dot-prefix', hero: 'grid-mosaic', nav: 'clean-row', grid: 'airy-3col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FEFCF0', surface: '#FFF6CC', ink: '#1E210C', muted: '#646648', accent: '#D97706', accentInk: '#FFFFFF', border: '#F0E3A2' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '20px', weight: 700, tracking: '-0.03em', tags: ['kitchen', 'hydration', 'food', 'gifts', 'kids', 'home'], audTags: ['youth', 'families', 'playful'], tone: [40, 96, 18, 44],
    pack: 'Sunny yellow sleeves with playful care tips', photo: 'Bright hard-shadow pop studio scenes', mTone: 'Witty, sunny, conversational', social: 'Playful graphic comparisons', promo: 'Taster & starter packs', email: 'Bright punchy promo banners', headline: 'Small upgrades that spark joy.',
  },
  {
    id: 'd05-magenta-drop', name: 'Pulse Drop', cat: 'D', personality: 'Unapologetic, viral, bold', audience: 'Beauty, creator & merch fans', angle: 'Social-first drops built to turn heads',
    logo: 'split-slash', hero: 'full-bleed', nav: 'centered-brand', grid: 'featured-lead', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FFF5F9', surface: '#FFFFFF', ink: '#240E1A', muted: '#7A5468', accent: '#DB2777', accentInk: '#FFFFFF', border: '#F6D1E2' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '20px', weight: 700, tracking: '-0.035em', tags: ['beauty', 'fashion', 'gifts', 'accessories', 'party'], audTags: ['youth', 'creators'], tone: [48, 95, 22, 62],
    pack: 'Glossy berry mailers with holographic seal', photo: 'Direct flash pop editorial shots', mTone: 'Playful, bold, hype-aware', social: 'Creator unboxing & bold captions', promo: 'Flash drop countdowns', email: 'Vibrant centered hero blocks', headline: 'Made to get noticed first.',
  },
  {
    id: 'd06-tangerine-run', name: 'Trail Orange', cat: 'D', personality: 'Active, rugged, optimistic', audience: 'Outdoor, sports & travel movers', angle: 'High-vis energy for active weekends',
    logo: 'monogram-boxed', hero: 'split', nav: 'utility-strip', grid: 'airy-3col', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'solid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#FAF9F7', surface: '#FFFFFF', ink: '#181412', muted: '#655D58', accent: '#EA580C', accentInk: '#FFFFFF', border: '#E4DED9' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '6px', weight: 600, tracking: '-0.035em', upper: true, tags: ['outdoor', 'fitness', 'cycling', 'travel', 'hydration', 'bags'], audTags: ['active', 'youth'], tone: [58, 76, 68, 52],
    pack: 'Weatherproof tyvek bags with orange rip-strip', photo: 'Action daylight outdoor frames', mTone: 'Motivating, crisp, outdoorsy', social: 'Trail reels & gear-pack flatlays', promo: 'Season-opener bundles', email: 'Bold route-map digest', headline: 'PACK LIGHT. GO FURTHER.',
  },
  {
    id: 'd07-mint-fizz', name: 'Mint Fizz', cat: 'D', personality: 'Crisp, bubbly, youthful', audience: 'Skincare, oral care & home refresh', angle: 'Bright everyday freshness with zero fuss',
    logo: 'lowercase-grotesk', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#F0FDF9', surface: '#FFFFFF', ink: '#0E2922', muted: '#4F7067', accent: '#0D9488', accentInk: '#FFFFFF', border: '#C9F0E6' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '20px', weight: 600, tracking: '-0.03em', tags: ['wellness', 'skincare', 'hydration', 'bath', 'home'], audTags: ['youth', 'everyday'], tone: [56, 84, 34, 42],
    pack: 'Mint cartons with clean bold benefit icons', photo: 'Splashing water & sunlit crisp tiles', mTone: 'Fresh, cheerful, punchy', social: 'Quick 3-step routine clips', promo: 'Subscribe & save refill cues', email: 'Crisp mint visual stack', headline: 'Refresh your daily routine.',
  },
  {
    id: 'd08-sunlit-coral', name: 'Coral Club', cat: 'D', personality: 'Warm, social, vacation-ready', audience: 'Travel, beach & lifestyle shoppers', angle: 'Weekend escape mood all year round',
    logo: 'wordmark-serif', hero: 'grid-mosaic', nav: 'centered-brand', grid: 'editorial-2col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FFF9F5', surface: '#FFFFFF', ink: '#2B1914', muted: '#7A5E56', accent: '#E0604A', accentInk: '#FFFFFF', border: '#F2DDD5' },
    displayFont: F_SERIF, bodyFont: F_JAKARTA, radius: '18px', weight: 500, tracking: '-0.02em', tags: ['travel', 'swim', 'eyewear', 'gifts', 'lifestyle'], audTags: ['playful', 'women', 'youth'], tone: [62, 86, 12, 74],
    pack: 'Striped coral mailer with boarding-pass card', photo: 'Warm holiday sun over pastel walls', mTone: 'Inviting, witty, sunny', social: 'Postcard-style carousel spreads', promo: 'Weekend pack bundles', email: 'Holiday club newsletter', headline: 'Built for out-of-office days.',
  },
  {
    id: 'd09-violet-pop', name: 'Violet Pop', cat: 'D', personality: 'Playful, imaginative, clever', audience: 'Gaming, audio & desk-setup fans', angle: 'Creative color confidence for modern desks',
    logo: 'bracket-tech', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#F7F5FF', surface: '#FFFFFF', ink: '#1D1433', muted: '#645A80', accent: '#6D28D9', accentInk: '#FFFFFF', border: '#E3DCFC' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '16px', weight: 600, tracking: '-0.03em', tags: ['gaming', 'audio', 'tech', 'office', 'gifts'], audTags: ['youth', 'creators', 'tech'], tone: [55, 84, 70, 50],
    pack: 'Soft lavender trays with neon accent sleeve', photo: 'Clean dual-tone pastel rim lighting', mTone: 'Inventive, lively, sharp', social: 'Desk makeover transitions', promo: 'Creator combo sets', email: 'Vibrant modular cards', headline: 'Color up your setup.',
  },
  {
    id: 'd10-bold-stripe', name: 'Signal Stripe', cat: 'D', personality: 'Graphic, confident, unmistakable', audience: 'Commuters & modern gift shoppers', angle: 'Sporty geometric confidence',
    logo: 'monogram-boxed', hero: 'editorial-asymmetric', nav: 'bordered-bar', grid: 'compact-4col', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'split-tone', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#FFFFFF', surface: '#F4F4F5', ink: '#09090B', muted: '#52525B', accent: '#16A34A', accentInk: '#FFFFFF', border: '#18181B' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '4px', weight: 600, tracking: '-0.035em', upper: true, tags: ['travel', 'sports', 'bags', 'streetwear', 'basics'], audTags: ['youth', 'urban', 'active'], tone: [54, 78, 52, 66],
    pack: 'Diagonal stripe tape sealing matte kraft', photo: 'Crisp high-contrast graphic backdrops', mTone: 'Direct, sporty, bold', social: 'Graphic stripe announcement frames', promo: 'Starter kits clearly priced', email: 'Strong black-bar headlines', headline: 'GRAB. PACK. GO.',
  },
  {
    id: 'd11-sunny-market', name: 'Sunny Market', cat: 'D', personality: 'Upbeat, neighborly, lively', audience: 'Families, pets & home-life buyers', angle: 'Feel-good essentials that brighten routines',
    logo: 'stamp-seal', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FCFBF5', surface: '#FFFFFF', ink: '#1D2922', muted: '#5E6E64', accent: '#15803D', accentInk: '#FFFFFF', border: '#E4EAD8' },
    displayFont: F_SERIF, bodyFont: F_JAKARTA, radius: '18px', weight: 500, tracking: '-0.02em', tags: ['pets', 'kids', 'home', 'kitchen', 'gifts', 'food'], audTags: ['families', 'playful'], tone: [52, 88, 16, 48],
    pack: 'Printed cheerful kraft with hand-drawn icons', photo: 'Warm natural home lifestyle moments', mTone: 'Friendly, sunny, helpful', social: 'Real-life tips & happy customer ideas', promo: 'Family multi-pack savings', email: 'Friendly weekend note', headline: 'Happier gear for busy homes.',
  },

  // ───────── E. ORGANIC & NATURAL (11) ─────────
  {
    id: 'e01-botanical-apothecary', name: 'Botanical Apothecary', cat: 'E', personality: 'Calm, earthy, honest', audience: 'Skincare, wellness & tea buyers', angle: 'Clean ingredients presented transparently',
    logo: 'stamp-seal', hero: 'split', nav: 'centered-brand', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F7F5EE', surface: '#FFFFFF', ink: '#212B20', muted: '#606D5D', accent: '#365336', accentInk: '#F7F5EE', border: '#DCE0D4' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '4px', weight: 400, tracking: '-0.02em', tags: ['wellness', 'skincare', 'tea', 'eco', 'home', 'bath'], audTags: ['eco', 'wellness'], tone: [82, 16, 26, 76],
    pack: 'Amber glass jars & unbleached cotton labels', photo: 'Natural botanical shadows on raw linen', mTone: 'Honest, calm, ingredient-led', social: 'Ingredient origin cards', promo: 'Apothecary refill duos', email: 'Botanical journal dispatch', headline: 'Honest formulas, gently bottled.',
  },
  {
    id: 'e02-sage-linen', name: 'Sage Linen', cat: 'E', personality: 'Soft, restorative, breathable', audience: 'Home, bedding & slow-living buyers', angle: 'Natural textures designed to soften spaces',
    logo: 'wordmark-serif', hero: 'editorial-asymmetric', nav: 'clean-row', grid: 'editorial-2col', card: 'borderless', btn: 'soft-tonal', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F4F6F2', surface: '#FFFFFF', ink: '#242E26', muted: '#68746A', accent: '#5D7462', accentInk: '#FFFFFF', border: '#DCE3DD' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '10px', weight: 300, tracking: '-0.02em', tags: ['home', 'linen', 'wellness', 'eco', 'gifts', 'travel'], audTags: ['eco', 'minimalists', 'women'], tone: [80, 18, 16, 72],
    pack: 'Reusable drawstring linen sacks', photo: 'Soft morning breeze over woven fabrics', mTone: 'Gentle, spacious, sensory', social: 'Texture zooms and calm interiors', promo: 'Complete bedroom / carry sets', email: 'Quiet seasonal lookbook', headline: 'Soft textures for slower mornings.',
  },
  {
    id: 'e03-clay-pottery', name: 'Raw Clay', cat: 'E', personality: 'Tactile, imperfect, warm', audience: 'Kitchen, ceramics & craft lovers', angle: 'Small-batch character over mass perfection',
    logo: 'italic-accent', hero: 'grid-mosaic', nav: 'minimal-split', grid: 'editorial-2col', card: 'editorial-caption', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'none-typo',
    palette: { bg: '#F8F2EC', surface: '#FFFFFF', ink: '#2D211B', muted: '#7A685E', accent: '#9A5B40', accentInk: '#FFFFFF', border: '#E5D8CE' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '8px', weight: 400, tracking: '-0.02em', tags: ['ceramics', 'kitchen', 'home', 'coffee', 'gifts'], audTags: ['design', 'eco'], tone: [78, 28, 10, 82],
    pack: 'Honeycomb paper cushioning & stamped kraft', photo: 'Warm earth-toned hand-held closeups', mTone: 'Human, artisanal, warm', social: 'Maker hands & kiln glimpses', promo: 'Small-batch restock alerts', email: 'Maker studio letter', headline: 'Shaped to feel good in hand.',
  },
  {
    id: 'e04-moss-field', name: 'Moss Field', cat: 'E', personality: 'Grounded, hardy, restorative', audience: 'Hikers, campers & mindful travelers', angle: 'Nature-ready gear built responsibly',
    logo: 'stamp-seal', hero: 'full-bleed', nav: 'clean-row', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'solid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F1F3EE', surface: '#FFFFFF', ink: '#1B2318', muted: '#5D6857', accent: '#3B4D2B', accentInk: '#F1F3EE', border: '#D4DACD' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '6px', weight: 400, tracking: '-0.025em', tags: ['outdoor', 'travel', 'eco', 'bags', 'hydration', 'apparel'], audTags: ['eco', 'active'], tone: [76, 20, 48, 60],
    pack: 'Recycled cardboard with seed-paper thank-you', photo: 'Deep green trails & moody misty mornings', mTone: 'Steadfast, honest, practical', social: 'Field-care guides & trail views', promo: 'Repair & refill kits', email: 'Seasonal trail notes', headline: 'Durable goods for wild weekends.',
  },
  {
    id: 'e05-oat-daily', name: 'Oat Daily', cat: 'E', personality: 'Wholesome, warm, approachable', audience: 'Everyday eco & home-essentials buyers', angle: 'Easy sustainable swaps without lecturing',
    logo: 'lowercase-grotesk', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'rounded-soft',
    palette: { bg: '#FBF9F4', surface: '#FFFFFF', ink: '#29251F', muted: '#746D61', accent: '#6F5B3E', accentInk: '#FFFFFF', border: '#EAE4D8' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '16px', weight: 500, tracking: '-0.025em', tags: ['eco', 'home', 'kitchen', 'wellness', 'food', 'pets'], audTags: ['eco', 'families', 'everyday'], tone: [66, 42, 20, 46],
    pack: 'Compostable kraft pouches & clean ink icons', photo: 'Sun-dappled countertop scenes', mTone: 'Warm, non-judgmental, practical', social: 'Easy swap explainers', promo: 'Starter refill kits', email: 'Warm weekly checklist', headline: 'Easy swaps for lighter living.',
  },
  {
    id: 'e06-amber-harvest', name: 'Amber Harvest', cat: 'E', personality: 'Rich, wholesome, generous', audience: 'Food, pantry, coffee & spice buyers', angle: 'Small-origin harvests brought straight home',
    logo: 'stamp-seal', hero: 'split', nav: 'bordered-bar', grid: 'airy-3col', card: 'tinted-panel', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#FAF4E9', surface: '#F3E9D8', ink: '#2C2111', muted: '#756248', accent: '#9A6519', accentInk: '#FFFFFF', border: '#E4D5B8' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '6px', weight: 500, tracking: '-0.02em', tags: ['food', 'coffee', 'tea', 'kitchen', 'gifts'], audTags: ['foodies', 'eco'], tone: [74, 30, 14, 70],
    pack: 'Tin canisters & batch-dated paper wraps', photo: 'Warm overhead pantry arrangements', mTone: 'Rich, origin-proud, welcoming', social: 'Recipe pairings & harvest origins', promo: 'Tasting flights & bundles', email: 'Seasonal pantry dispatch', headline: 'Good origin tastes immediately better.',
  },
  {
    id: 'e07-coastal-kelp', name: 'Coastal Drift', cat: 'E', personality: 'Breezy, clean, restorative', audience: 'Bath, travel & summer essentials buyers', angle: 'Ocean-inspired freshness with low impact',
    logo: 'dot-prefix', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'borderless', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F2F7F6', surface: '#FFFFFF', ink: '#14292B', muted: '#547073', accent: '#276B70', accentInk: '#FFFFFF', border: '#D4E3E4' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '14px', weight: 300, tracking: '-0.03em', tags: ['bath', 'skincare', 'travel', 'eco', 'wellness', 'swim'], audTags: ['eco', 'minimalists'], tone: [74, 34, 24, 62],
    pack: 'Ocean-bound recycled sleeves with matte seal', photo: 'Driftwood, sand & bright daylight water', mTone: 'Breezy, calm, transparent', social: 'Light coastal textures & care tips', promo: 'Travel-size discovery sets', email: 'Airy turquoise digest', headline: 'Fresh essentials, lightly packed.',
  },
  {
    id: 'e08-sand-studio', name: 'Sand Studio', cat: 'E', personality: 'Serene, sunlit, tactile', audience: 'Yoga, wellness & minimal travel buyers', angle: 'Calm earth neutrals crafted for movement',
    logo: 'wide-tracked', hero: 'editorial-asymmetric', nav: 'minimal-split', grid: 'editorial-2col', card: 'borderless', btn: 'soft-tonal', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#F7F1E8', surface: '#FFFFFF', ink: '#2F261E', muted: '#7D7063', accent: '#8E755B', accentInk: '#FFFFFF', border: '#E8DEC8' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '12px', weight: 300, tracking: '-0.02em', tags: ['wellness', 'fitness', 'travel', 'home', 'apparel'], audTags: ['women', 'eco', 'wellness'], tone: [82, 22, 16, 78],
    pack: 'Cotton ties & matte recycled paper sleeves', photo: 'Sunlit sandstone & serene posture shots', mTone: 'Centering, warm, calm', social: 'Quiet studio moments', promo: 'Practice kits', email: 'Calm centered editorial', headline: 'Pack stillness into every trip.',
  },
  {
    id: 'e09-meadow-child', name: 'Meadow Goods', cat: 'E', personality: 'Gentle, trustworthy, soft', audience: 'Parents & organic kids buyers', angle: 'Pure gentle materials safe for daily play',
    logo: 'lowercase-grotesk', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FBFBF4', surface: '#FFFFFF', ink: '#242A20', muted: '#656E5E', accent: '#5D7D4E', accentInk: '#FFFFFF', border: '#E2E7D8' },
    displayFont: F_SERIF, bodyFont: F_JAKARTA, radius: '20px', weight: 400, tracking: '-0.015em', tags: ['kids', 'baby', 'eco', 'gifts', 'home'], audTags: ['families', 'eco'], tone: [66, 62, 14, 52],
    pack: 'Unbleached keepsake boxes with soft stamps', photo: 'Soft daylight playrooms and natural wood', mTone: 'Reassuring, warm, gentle', social: 'Milestone & gentle care tips', promo: 'Gift bundles for parents', email: 'Warm nursery journal', headline: 'Softly made for little hands.',
  },
  {
    id: 'e10-pine-nordic', name: 'Timber & Pine', cat: 'E', personality: 'Sturdy, peaceful, honest', audience: 'Home office & wooden craft fans', angle: 'Solid natural wood with clean modern geometry',
    logo: 'monogram-boxed', hero: 'spec-column', nav: 'bordered-bar', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'solid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F6F4EF', surface: '#FFFFFF', ink: '#231E18', muted: '#686055', accent: '#485942', accentInk: '#FFFFFF', border: '#DDD7CA' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '4px', weight: 400, tracking: '-0.03em', tags: ['office', 'home', 'furniture', 'craft', 'eco'], audTags: ['design', 'eco', 'professionals'], tone: [78, 14, 42, 64],
    pack: 'Corrugated kraft fitted cradles with zero plastic', photo: 'Grain closeups and tidy studio desks', mTone: 'Honest, steady, architectural', social: 'Timber grain & assembly clips', promo: 'Modular desk sets', email: 'Workshop dispatch', headline: 'Solid timber for calm workspaces.',
  },
  {
    id: 'e11-wildflower-tea', name: 'Flora Studio', cat: 'E', personality: 'Botanical, delicate, lively', audience: 'Tea, home scent & gifting buyers', angle: 'Delicate botanical curation that feels fresh',
    logo: 'italic-accent', hero: 'centered', nav: 'centered-brand', grid: 'editorial-2col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#FBF7F8', surface: '#F4ECEE', ink: '#252126', muted: '#6F6872', accent: '#627358', accentInk: '#FFFFFF', border: '#E4DAE0' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '14px', weight: 400, tracking: '-0.015em', tags: ['tea', 'fragrance', 'gifts', 'wellness', 'home'], audTags: ['women', 'gifting', 'eco'], tone: [80, 38, 10, 82],
    pack: 'Pressed-flower printed kraft sleeves', photo: 'Bright airy stems against pale plaster', mTone: 'Warm, botanical, poetic', social: 'Seasonal bloom & steep notes', promo: 'Gift boxes with handwritten note', email: 'Seasonal flora journal', headline: 'Botanical calm, delivered fresh.',
  },

  // ───────── F. TECHNOLOGY & TECHNICAL (11) ─────────
  {
    id: 'f01-carbon-spec', name: 'Carbon Spec', cat: 'F', personality: 'Precision-engineered, dark, exact', audience: 'Tech travelers & hardware enthusiasts', angle: 'Tolerance, weight, and performance first',
    logo: 'bracket-tech', hero: 'spec-column', nav: 'utility-strip', grid: 'spec-list', card: 'hairline', btn: 'solid-sharp', bgTx: 'grain-dark', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#090C10', surface: '#11161D', ink: '#E6EDF3', muted: '#8B949E', accent: '#22C55E', accentInk: '#051208', border: '#252E3A' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '4px', weight: 500, tracking: '-0.03em', tags: ['tech', 'electronics', 'travel', 'audio', 'cycling', 'gaming'], audTags: ['tech', 'engineers'], tone: [78, 14, 99, 54],
    pack: 'Die-cut EVA charcoal sleeves with serial sticker', photo: 'Rim-lit hardware macros on dark carbon', mTone: 'Exact, measured, zero hype', social: 'Exploded diagram & spec breakdowns', promo: 'Pro kit bundles', email: 'Technical release changelog', headline: 'Precision carry. Tested to tolerance.',
  },
  {
    id: 'f02-titanium-lab', name: 'Titanium Lab', cat: 'F', personality: 'Industrial, clean, authoritative', audience: 'Modern gear & electronics buyers', angle: 'Aerospace simplicity in bright silver-white',
    logo: 'split-slash', hero: 'split', nav: 'bordered-bar', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#F4F6F8', surface: '#FFFFFF', ink: '#0E1318', muted: '#596573', accent: '#0F172A', accentInk: '#FFFFFF', border: '#D4DBE2' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '2px', weight: 400, tracking: '-0.035em', tags: ['electronics', 'tech', 'travel', 'watches', 'office', 'audio'], audTags: ['tech', 'professionals', 'minimalists'], tone: [88, 8, 96, 62],
    pack: 'Brushed silver board with anodized label', photo: 'Isometric studio lighting on steel', mTone: 'Crisp, factual, engineering-led', social: 'Tolerance tests & material zooms', promo: 'System starter kits', email: 'Clean telemetry-style update', headline: 'Lighter alloys. Smarter everyday carry.',
  },
  {
    id: 'f03-signal-green-tech', name: 'Signal Matrix', cat: 'F', personality: 'Analytical, luminous, sharp', audience: 'Smart-home & productivity builders', angle: 'Data-backed utility with forest-lime signal',
    logo: 'dot-prefix', hero: 'spec-column', nav: 'minimal-split', grid: 'compact-4col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'grain-dark', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#050A06', surface: '#0C160E', ink: '#F0F7F1', muted: '#8EA691', accent: '#A3E635', accentInk: '#061206', border: '#1B301E' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '10px', weight: 400, tracking: '-0.03em', tags: ['tech', 'software', 'electronics', 'travel', 'audio', 'smart'], audTags: ['tech', 'creators'], tone: [74, 34, 97, 56],
    pack: 'Matte forest sleeves with lime pull ribbon', photo: 'Clean dark-stage glowing accent shots', mTone: 'Sharp, intelligent, modern', social: 'Compact KPI & feature specs', promo: 'Early-adopter tier savings', email: 'Signal dark-mode digest', headline: 'Upgraded hardware for sharper days.',
  },
  {
    id: 'f04-modular-os', name: 'Modular OS', cat: 'F', personality: 'Systematic, clever, modular', audience: 'Travel tech, EDC & desk organizers', angle: 'Every component docks cleanly together',
    logo: 'bracket-tech', hero: 'grid-mosaic', nav: 'utility-strip', grid: 'compact-4col', card: 'hairline', btn: 'outline-crisp', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#FFFFFF', surface: '#F5F7FA', ink: '#121826', muted: '#5F6C82', accent: '#2563EB', accentInk: '#FFFFFF', border: '#DCE2EC' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '6px', weight: 500, tracking: '-0.03em', tags: ['tech', 'travel', 'office', 'bags', 'electronics'], audTags: ['tech', 'professionals'], tone: [68, 28, 95, 48],
    pack: 'Snap-fit modular cardboard grid trays', photo: 'Knolling overhead layouts with callouts', mTone: 'Logical, structured, helpful', social: 'Packing-grid assembly demos', promo: 'Modular starter packs', email: 'Numbered compatibility chart', headline: 'One grid. Endless configurations.',
  },
  {
    id: 'f05-aerotech-ice', name: 'Aero Ice', cat: 'F', personality: 'Weightless, cool, futuristic', audience: 'Running, outdoor-tech & flight buyers', angle: 'Ultralight performance materials',
    logo: 'wide-tracked', hero: 'centered', nav: 'minimal-split', grid: 'airy-3col', card: 'borderless', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'crisp-snap', icon: 'thin-line',
    palette: { bg: '#F2F6FA', surface: '#FFFFFF', ink: '#0E1C2B', muted: '#5D7188', accent: '#0284C7', accentInk: '#FFFFFF', border: '#D7E5F2' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '16px', weight: 300, tracking: '-0.035em', tags: ['fitness', 'travel', 'outdoor', 'electronics', 'hydration'], audTags: ['active', 'tech'], tone: [72, 26, 92, 56],
    pack: 'Ultralight translucent frost pouches', photo: 'Crisp cool-toned high-speed clarity', mTone: 'Clean, weight-conscious, agile', social: 'Gram-weight comparison visuals', promo: 'Ultralight race/travel kits', email: 'Glacier-cool product briefs', headline: 'Stripped down to pure flight weight.',
  },
  {
    id: 'f06-blueprint-eng', name: 'Blueprint Lab', cat: 'F', personality: 'Methodical, inventive, crisp', audience: 'Makers, architects & DIY pros', angle: 'Transparent engineering drawings on display',
    logo: 'split-slash', hero: 'spec-column', nav: 'bordered-bar', grid: 'spec-list', card: 'sharp-frame', btn: 'outline-crisp', bgTx: 'subtle-grid', motion: 'minimal-static', icon: 'sharp-geometric',
    palette: { bg: '#0F2547', surface: '#153059', ink: '#F0F6FF', muted: '#9DB8E0', accent: '#FFFFFF', accentInk: '#0F2547', border: '#2D528A' },
    displayFont: F_MONO, bodyFont: F_INTER, radius: '0px', weight: 500, tracking: '-0.02em', upper: true, tags: ['tools', 'office', 'tech', 'architecture', 'travel'], audTags: ['tech', 'design'], tone: [62, 22, 98, 60],
    pack: 'Cyanotype-printed sleeves with scale ruler', photo: 'Orthographic white-line overlays', mTone: 'Curious, exact, transparent', social: 'Annotated CAD cutaway reels', promo: 'Maker bundles', email: 'Engineering spec sheet mail', headline: 'BUILT BY THE MILLIMETER.',
  },
  {
    id: 'f07-acoustic-matte', name: 'Acoustic Matte', cat: 'F', personality: 'Quiet, honed, tactile', audience: 'Audio, studio & WFH desk buyers', angle: 'Soft matte silence meets precision sound',
    logo: 'lowercase-grotesk', hero: 'full-bleed', nav: 'clean-row', grid: 'featured-lead', card: 'tinted-panel', btn: 'solid-sharp', bgTx: 'grain-dark', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#161618', surface: '#202024', ink: '#F2F2F4', muted: '#94949D', accent: '#F97316', accentInk: '#140B04', border: '#323238' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '6px', weight: 400, tracking: '-0.03em', tags: ['audio', 'tech', 'office', 'electronics', 'travel'], audTags: ['creators', 'tech', 'design'], tone: [84, 18, 92, 72],
    pack: 'Molded felt inserts with crisp orange manual', photo: 'Diffused matte studio lighting', mTone: 'Focused, tactile, expert', social: 'Soundcheck & tactile dial macros', promo: 'Studio desk pairings', email: 'Matte listening-note bulletin', headline: 'Engineered for cleaner focus.',
  },
  {
    id: 'f08-solar-utility', name: 'Field Utility', cat: 'F', personality: 'Rugged, reliable, clear', audience: 'Adventure & overland travelers', angle: 'Built for rain, dust, and long routes',
    logo: 'monogram-boxed', hero: 'split', nav: 'utility-strip', grid: 'airy-3col', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'solid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#F2F2EE', surface: '#FFFFFF', ink: '#171915', muted: '#5F635B', accent: '#CA8A04', accentInk: '#171408', border: '#D4D6CD' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '2px', weight: 600, tracking: '-0.025em', upper: true, tags: ['outdoor', 'travel', 'tools', 'tech', 'bags', 'camping'], audTags: ['active', 'tech'], tone: [64, 24, 94, 52],
    pack: 'Ripstop dry-bag mailers with spec patch', photo: 'Crisp field weather-test shots', mTone: 'No-nonsense, dependable, rugged', social: 'Real pack-load breakdowns', promo: 'Expedition bundles', email: 'Field-ready gear alert', headline: 'WEATHER-READY. ROUTE-TESTED.',
  },
  {
    id: 'f09-quantum-white', name: 'Quantum Clean', cat: 'F', personality: 'Ultra-clean, crisp, advanced', audience: 'Health-tech & wearable buyers', angle: 'Medical-grade clarity softened for home',
    logo: 'dot-prefix', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F9FAFC', surface: '#FFFFFF', ink: '#111827', muted: '#64748B', accent: '#4F46E5', accentInk: '#FFFFFF', border: '#E5E9F0' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '16px', weight: 300, tracking: '-0.035em', tags: ['health', 'tech', 'electronics', 'wellness', 'smart'], audTags: ['tech', 'wellness'], tone: [78, 22, 92, 58],
    pack: 'Clean magnetic-flap white hardware box', photo: 'Floating soft-shadow studio renders', mTone: 'Clear, calm, trustworthy', social: 'Simple benefit visualizations', promo: 'Starter device + case packs', email: 'Clean minimalist launch card', headline: 'Quiet intelligence, worn lightly.',
  },
  {
    id: 'f10-optic-glass', name: 'Optic Grid', cat: 'F', personality: 'Translucent, poised, technical', audience: 'Photography, eyewear & lens buyers', angle: 'Optical sharpness and frame discipline',
    logo: 'bracket-tech', hero: 'magazine', nav: 'minimal-split', grid: 'editorial-2col', card: 'hairline', btn: 'outline-crisp', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'thin-line',
    palette: { bg: '#F7F7F9', surface: '#FFFFFF', ink: '#16161A', muted: '#666672', accent: '#16161A', accentInk: '#FFFFFF', border: '#DCDCE2' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '2px', weight: 400, tracking: '-0.03em', tags: ['camera', 'eyewear', 'tech', 'travel', 'bags'], audTags: ['creators', 'tech', 'design'], tone: [82, 12, 94, 78],
    pack: 'Hard-shell microfiber cases with grid card', photo: 'Sharp glass refractions & clean bokeh', mTone: 'Exact, optical, concise', social: 'Frame-by-frame crop tests', promo: 'Lens & pouch pairings', email: 'Optic spec dispatch', headline: 'Built around sharper glass.',
  },
  {
    id: 'f11-cyber-cobalt', name: 'Vertex Tech', cat: 'F', personality: 'Sleek, fast, confident', audience: 'Digital nomads & power-users', angle: 'Fast-moving carry designed around devices',
    logo: 'split-slash', hero: 'split', nav: 'utility-strip', grid: 'airy-3col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'grain-dark', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#070B14', surface: '#0F172A', ink: '#F1F5F9', muted: '#94A3B8', accent: '#38BDF8', accentInk: '#061423', border: '#1E293B' },
    displayFont: F_JAKARTA, bodyFont: F_MONO, radius: '10px', weight: 500, tracking: '-0.03em', tags: ['tech', 'travel', 'nomad', 'electronics', 'gaming'], audTags: ['tech', 'creators', 'urban'], tone: [72, 34, 96, 56],
    pack: 'Static-free dark foil pouches with zip lock', photo: 'Electric blue edge highlights on matte nylon', mTone: 'Direct, modern, agile', social: 'Compact device-fit tests', promo: 'Nomad charger + pouch kits', email: 'Crisp dark hardware drop', headline: 'Every charger. Zero tangles.',
  },

  // ───────── G. LIFESTYLE & COMMERCE (11) ─────────
  {
    id: 'g01-modern-general', name: 'Modern General', cat: 'G', personality: 'Trustworthy, clear, friendly', audience: 'Broad everyday shoppers', angle: 'Reliable bestsellers with zero guesswork',
    logo: 'lowercase-grotesk', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'solid', motion: 'calm-fade', icon: 'rounded-soft',
    palette: { bg: '#FFFFFF', surface: '#F7F8FA', ink: '#14181F', muted: '#5D6675', accent: '#15803D', accentInk: '#FFFFFF', border: '#E5E7EB' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '12px', weight: 500, tracking: '-0.025em', tags: ['general', 'travel', 'home', 'basics', 'gifts', 'kitchen'], audTags: ['everyday', 'families'], tone: [62, 48, 32, 42],
    pack: 'Neat kraft boxes with easy-open strip', photo: 'Bright relatable lifestyle photography', mTone: 'Warm, clear, reassuring', social: 'Clear how-to & everyday wins', promo: 'Free shipping threshold bar', email: 'Straightforward weekly picks', headline: 'Everyday goods you actually keep.',
  },
  {
    id: 'g02-weekend-club', name: 'Weekend Club', cat: 'G', personality: 'Relaxed, inviting, smart', audience: 'City-breakers & young professionals', angle: 'Smart essentials for 48-hour trips',
    logo: 'wordmark-serif', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#F8F7F4', surface: '#FFFFFF', ink: '#18222F', muted: '#5C6878', accent: '#1E3A5F', accentInk: '#FFFFFF', border: '#E3E5EA' },
    displayFont: F_SERIF, bodyFont: F_JAKARTA, radius: '14px', weight: 400, tracking: '-0.02em', tags: ['travel', 'bags', 'apparel', 'gifts', 'hydration'], audTags: ['urban', 'professionals', 'everyday'], tone: [72, 54, 24, 62],
    pack: 'Stamped travel mailers with city guide card', photo: 'Train platforms, cafés & weekend bags', mTone: 'Friendly, effortless, smart', social: '48-hour packing lists', promo: 'Complete weekender bundles', email: 'Thursday weekend-prep dispatch', headline: 'Ready before Friday evening.',
  },
  {
    id: 'g03-kitchen-warmth', name: 'Warm Table', cat: 'G', personality: 'Cozy, hospitable, tasteful', audience: 'Home cooks & gifting shoppers', angle: 'Thoughtful tools for shared meals',
    logo: 'stamp-seal', hero: 'split', nav: 'centered-brand', grid: 'editorial-2col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#FAF5EE', surface: '#FFFFFF', ink: '#2B2018', muted: '#756458', accent: '#7C3F2C', accentInk: '#FFFFFF', border: '#E7DCD1' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '10px', weight: 400, tracking: '-0.02em', tags: ['kitchen', 'home', 'food', 'coffee', 'gifts'], audTags: ['families', 'everyday'], tone: [72, 42, 14, 68],
    pack: 'Printed recipe tissue inside warm boxes', photo: 'Natural steam, wood boards & soft daylight', mTone: 'Inviting, practical, cozy', social: 'Quick kitchen tip reels', promo: 'Hosting bundles', email: 'Weekend table ideas', headline: 'Better tools for dinner tonight.',
  },
  {
    id: 'g04-pet-joy', name: 'Good Companion', cat: 'G', personality: 'Caring, upbeat, dependable', audience: 'Modern dog & cat owners', angle: 'Clean design that belongs in your home',
    logo: 'lowercase-grotesk', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#F7FAF7', surface: '#FFFFFF', ink: '#1B2620', muted: '#5F6E65', accent: '#2D6A4F', accentInk: '#FFFFFF', border: '#DCE6DF' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '18px', weight: 600, tracking: '-0.025em', tags: ['pets', 'home', 'outdoor', 'travel', 'basics'], audTags: ['families', 'everyday'], tone: [60, 74, 22, 40],
    pack: 'Recyclable kraft boxes with chew-safe ink', photo: 'Bright candid pet moments on clean sofas', mTone: 'Warm, caring, playful', social: 'Real walk & home stories', promo: 'Bundle & refill savings', email: 'Helpful care digest', headline: 'Thoughtful gear for daily walks.',
  },
  {
    id: 'g05-studio-fitness', name: 'Daily Move', cat: 'G', personality: 'Balanced, calm, athletic', audience: 'Everyday runners & gym-goers', angle: 'Functional movement gear without gym clichés',
    logo: 'underline-mark', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'borderless', btn: 'solid-pill', bgTx: 'solid', motion: 'crisp-snap', icon: 'rounded-soft',
    palette: { bg: '#F5F6F5', surface: '#FFFFFF', ink: '#141B17', muted: '#5A665F', accent: '#166534', accentInk: '#FFFFFF', border: '#E1E5E2' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '12px', weight: 500, tracking: '-0.03em', tags: ['fitness', 'hydration', 'wellness', 'apparel', 'travel'], audTags: ['active', 'everyday'], tone: [68, 44, 52, 48],
    pack: 'Breathable recycled pouches with care tag', photo: 'Bright morning park & studio light', mTone: 'Encouraging, steady, honest', social: 'Simple daily mobility tips', promo: 'Kit pairings for training', email: 'Monday reset dispatch', headline: 'Show up light. Move well.',
  },
  {
    id: 'g06-desk-refresh', name: 'Clear Desk', cat: 'G', personality: 'Tidy, productive, pleasant', audience: 'Remote workers & students', angle: 'Small organizers that restore calm focus',
    logo: 'dot-prefix', hero: 'split', nav: 'bordered-bar', grid: 'airy-3col', card: 'hairline', btn: 'solid-pill', bgTx: 'subtle-grid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F8FAFC', surface: '#FFFFFF', ink: '#111827', muted: '#64748B', accent: '#0F766E', accentInk: '#FFFFFF', border: '#E2E8F0' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '10px', weight: 500, tracking: '-0.025em', tags: ['office', 'stationery', 'tech', 'home', 'travel'], audTags: ['professionals', 'minimalists'], tone: [68, 30, 58, 46],
    pack: 'Flat-pack crisp white sleeves', photo: 'Bright overhead desk before/after shots', mTone: 'Calm, practical, clear', social: '5-minute desk tidy transformations', promo: 'Complete desk bundles', email: 'Tidy-tips newsletter', headline: 'Clearer desks make lighter days.',
  },
  {
    id: 'g07-gift-house', name: 'Parcel & Bow', cat: 'G', personality: 'Thoughtful, charming, easy', audience: 'Gift buyers across occasions', angle: 'Curated gifts ready to hand over immediately',
    logo: 'italic-accent', hero: 'grid-mosaic', nav: 'centered-brand', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FBF8F3', surface: '#FFFFFF', ink: '#26201D', muted: '#746A63', accent: '#2E4F4F', accentInk: '#FFFFFF', border: '#E8E0D6' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '14px', weight: 400, tracking: '-0.015em', tags: ['gifts', 'home', 'beauty', 'travel', 'stationery'], audTags: ['gifting', 'families', 'everyday'], tone: [76, 52, 14, 68],
    pack: 'Gift-ready ribboned boxes with blank note card', photo: 'Overhead gift-unwrap moments', mTone: 'Warm, helpful, joyful', social: 'Gift-by-budget carousels', promo: 'Free note card & wrap cues', email: 'Occasion reminders', headline: 'Good gifts, already wrapped.',
  },
  {
    id: 'g08-daily-carry-co', name: 'Transit Daily', cat: 'G', personality: 'Smart, practical, confident', audience: 'Commuters & frequent travelers', angle: 'Honest prices for daily rail & flight gear',
    logo: 'lowercase-grotesk', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'solid', motion: 'crisp-snap', icon: 'rounded-soft',
    palette: { bg: '#FFFFFF', surface: '#F4F6F9', ink: '#0F1B2D', muted: '#5C6B7F', accent: '#1E40AF', accentInk: '#FFFFFF', border: '#E0E5EC' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '10px', weight: 500, tracking: '-0.03em', tags: ['travel', 'bags', 'wallets', 'tech', 'hydration'], audTags: ['professionals', 'urban', 'everyday'], tone: [68, 32, 62, 48],
    pack: 'Flat recyclable travel sleeves', photo: 'Train stations, carry-ons & daily use', mTone: 'Practical, clear, upbeat', social: 'Airline cabin-size fit checks', promo: '3-piece carry starter kit', email: 'Packing guide + restocks', headline: 'Every trip, packed cleanly.',
  },
  {
    id: 'g09-coastal-home', name: 'Harbor Goods', cat: 'G', personality: 'Breezy, crisp, timeless', audience: 'Coastal & family home shoppers', angle: 'Relaxed durability inspired by seaside living',
    logo: 'wordmark-serif', hero: 'centered', nav: 'centered-brand', grid: 'airy-3col', card: 'hairline', btn: 'solid-pill', bgTx: 'solid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F7F9FB', surface: '#FFFFFF', ink: '#14263B', muted: '#5C7086', accent: '#1D4E7A', accentInk: '#FFFFFF', border: '#DAE3EC' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '8px', weight: 400, tracking: '-0.02em', tags: ['home', 'travel', 'bags', 'linen', 'basics'], audTags: ['families', 'everyday'], tone: [72, 38, 22, 58],
    pack: 'Striped blue-white kraft sleeves', photo: 'Crisp sunlit porches and canvas gear', mTone: 'Easygoing, solid, friendly', social: 'Weekend-home snapshots', promo: 'Seasonal house sets', email: 'Monthly harbor letter', headline: 'Easygoing gear built to stay.',
  },
  {
    id: 'g10-value-direct', name: 'Direct Pantry', cat: 'G', personality: 'Straightforward, candid, smart', audience: 'Value-focused everyday buyers', angle: 'Factory-direct honesty without middleman markup',
    logo: 'monogram-boxed', hero: 'spec-column', nav: 'bordered-bar', grid: 'compact-4col', card: 'hairline', btn: 'solid-sharp', bgTx: 'solid', motion: 'minimal-static', icon: 'sharp-geometric',
    palette: { bg: '#FFFFFF', surface: '#F6F6F6', ink: '#141414', muted: '#606060', accent: '#15803D', accentInk: '#FFFFFF', border: '#E2E2E2' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '6px', weight: 500, tracking: '-0.025em', tags: ['basics', 'home', 'kitchen', 'travel', 'general'], audTags: ['budget', 'families', 'everyday'], tone: [46, 26, 44, 30],
    pack: 'Minimal shipping-ready brown cartons', photo: 'Clean side-by-side price breakdown shots', mTone: 'Candid, direct, clear', social: 'Transparent cost breakdowns', promo: 'Bulk & multi-buy tiers', email: 'Simple price-drop notices', headline: 'Fair prices. Zero mystery markups.',
  },
  {
    id: 'g11-urban-market', name: 'Neighborhood Shop', cat: 'G', personality: 'Friendly, curated, local-feel', audience: 'City dwellers & gift browsers', angle: 'Corner-shop curation brought online',
    logo: 'stamp-seal', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#FBF9F5', surface: '#F2EFE8', ink: '#1F1E1C', muted: '#68645C', accent: '#274C3A', accentInk: '#FFFFFF', border: '#DFDBD0' },
    displayFont: F_SERIF, bodyFont: F_JAKARTA, radius: '12px', weight: 400, tracking: '-0.02em', tags: ['general', 'gifts', 'coffee', 'home', 'travel', 'books'], audTags: ['urban', 'everyday'], tone: [66, 56, 18, 60],
    pack: 'Local-shop stamped kraft bags', photo: 'Warm storefront-shelf vignettes', mTone: 'Neighborly, witty, honest', social: 'Staff favorite spotlights', promo: 'Weekly curated bundle', email: 'Friendly Saturday shop note', headline: 'Small-shop taste, shipped fast.',
  },

  // ───────── H. RETRO & HERITAGE (10) ─────────
  {
    id: 'h01-alpine-heritage', name: 'Alpine Dispatch', cat: 'H', personality: 'Sturdy, storied, timeless', audience: 'Heritage travel & outdoor fans', angle: 'Mid-century European rail & mountain craft',
    logo: 'stamp-seal', hero: 'editorial-asymmetric', nav: 'bordered-bar', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F4EFE4', surface: '#FFFDF8', ink: '#221E18', muted: '#6C6456', accent: '#264332', accentInk: '#F4EFE4', border: '#D7CEBB' },
    displayFont: F_GEORGIA, bodyFont: F_INTER, radius: '2px', weight: 700, tracking: '-0.015em', tags: ['travel', 'outdoor', 'bags', 'watches', 'menswear', 'leather'], audTags: ['enthusiasts', 'professionals'], tone: [84, 24, 34, 82],
    pack: 'Luggage-tag kraft boxes with vintage stamp', photo: 'Warm nostalgic Kodachrome tones', mTone: 'Reliable, storied, romantic', social: 'Archival travel postcard frames', promo: 'Numbered heritage sets', email: 'Stamped railway dispatch', headline: 'Made for long trains & high passes.',
  },
  {
    id: 'h02-midcentury-house', name: 'Midcentury Form', cat: 'H', personality: 'Warm, geometric, iconic', audience: 'Home, lighting & furniture lovers', angle: '1960s optimism updated cleanly',
    logo: 'monogram-boxed', hero: 'grid-mosaic', nav: 'clean-row', grid: 'editorial-2col', card: 'tinted-panel', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'sharp-geometric',
    palette: { bg: '#F9F3E7', surface: '#FFFBF2', ink: '#27221B', muted: '#706657', accent: '#C25934', accentInk: '#FFFFFF', border: '#E4D8C1' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '4px', weight: 500, tracking: '-0.02em', tags: ['home', 'decor', 'lighting', 'furniture', 'audio', 'kitchen'], audTags: ['design', 'collectors'], tone: [80, 48, 28, 84],
    pack: 'Mustard & rust geometric print sleeves', photo: 'Warm teak surfaces & angled shadows', mTone: 'Charming, confident, iconic', social: 'Graphic mid-century room plates', promo: 'Pairing editions', email: 'Retro catalog column', headline: 'Timeless shape, built fresh today.',
  },
  {
    id: 'h03-general-provisions', name: 'General Provisions', cat: 'H', personality: 'Honest, stamped, utilitarian', audience: 'Workwear, tools & rugged basics buyers', angle: '1930s dry-goods honesty made modern',
    logo: 'stamp-seal', hero: 'spec-column', nav: 'bordered-bar', grid: 'compact-4col', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'warm-paper', motion: 'minimal-static', icon: 'none-typo',
    palette: { bg: '#F2EDE2', surface: '#FAF7F0', ink: '#1E1B16', muted: '#645D51', accent: '#1E3A5F', accentInk: '#F2EDE2', border: '#C9C0AD' },
    displayFont: F_GEORGIA, bodyFont: F_MONO, radius: '0px', weight: 700, tracking: '0.01em', upper: true, tags: ['workwear', 'tools', 'bags', 'basics', 'coffee', 'travel'], audTags: ['enthusiasts', 'budget'], tone: [66, 20, 48, 76],
    pack: 'Stenciled raw cardboard with packing ticket', photo: 'Clean archival catalog shots', mTone: 'Stout, frank, dependable', social: 'Lot-number restock announcements', promo: 'Dozen & staple savings', email: 'Receipt-styled dispatch', headline: 'HONEST GOODS. BUILT TO WORK.',
  },
  {
    id: 'h04-retro-athletic', name: 'Club 1978', cat: 'H', personality: 'Sporty, nostalgic, playful', audience: 'Sportswear, socks & hydration fans', angle: 'Varsity club nostalgia with crisp lines',
    logo: 'monogram-boxed', hero: 'split', nav: 'clean-row', grid: 'airy-3col', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'solid', motion: 'spring-tactile', icon: 'sharp-geometric',
    palette: { bg: '#FAF7EE', surface: '#FFFFFF', ink: '#132A1E', muted: '#596C61', accent: '#14532D', accentInk: '#FDE68A', border: '#132A1E' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '4px', weight: 700, tracking: '-0.02em', tags: ['fitness', 'apparel', 'sports', 'hydration', 'bags'], audTags: ['youth', 'active', 'playful'], tone: [64, 72, 26, 70],
    pack: 'Ringer-stripe cartons with pennant sticker', photo: 'Warm grain film courts & tracks', mTone: 'Nostalgic, upbeat, clubby', social: 'Vintage scoreboard cards', promo: 'Team kit bundles', email: 'Club locker bulletin', headline: 'Classic club gear, remade.',
  },
  {
    id: 'h05-parchment-guild', name: 'Guild & Co.', cat: 'H', personality: 'Artisanal, proud, old-world', audience: 'Leather, stationery & watch collectors', angle: 'Workshop guild heritage & repair promise',
    logo: 'wordmark-serif', hero: 'magazine', nav: 'centered-brand', grid: 'editorial-2col', card: 'hairline', btn: 'outline-crisp', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'thin-line',
    palette: { bg: '#F6F0E6', surface: '#FFFDF9', ink: '#261C15', muted: '#746355', accent: '#6B4226', accentInk: '#FFFDF9', border: '#DCCFBA' },
    displayFont: F_PLAYFAIR, bodyFont: F_GEORGIA, radius: '2px', weight: 500, tracking: '-0.015em', tags: ['leather', 'watches', 'stationery', 'gifts', 'travel'], audTags: ['affluent', 'collectors'], tone: [88, 12, 20, 86],
    pack: 'Cotton drawstring & stamped warranty card', photo: 'Low warm workshop bench light', mTone: 'Respectful, craftsman-led, warm', social: 'Tool-to-table making sequences', promo: 'Monogram & care kits', email: 'Apprentice guild letter', headline: 'Hand-finished for decades ahead.',
  },
  {
    id: 'h06-diner-mint', name: 'Diner Mint', cat: 'H', personality: 'Retro-bright, charming, fun', audience: 'Kitchen, beverage & novelty gift fans', angle: '1950s pastel cheer modernized',
    logo: 'italic-accent', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#F0F9F7', surface: '#FFFFFF', ink: '#172A28', muted: '#597270', accent: '#D94650', accentInk: '#FFFFFF', border: '#CBE7E2' },
    displayFont: F_SERIF, bodyFont: F_JAKARTA, radius: '20px', weight: 600, tracking: '-0.015em', tags: ['kitchen', 'food', 'gifts', 'hydration', 'home'], audTags: ['playful', 'families'], tone: [52, 86, 12, 64],
    pack: 'Checkered tissue & pastel rigid boxes', photo: 'High-key playful chrome & pastel props', mTone: 'Cheeky, nostalgic, warm', social: 'Retro menu-card graphics', promo: 'Sweet pair bundles', email: 'Diner-special announcements', headline: 'Classic favorites with a wink.',
  },
  {
    id: 'h07-archive-naval', name: 'Naval Archive', cat: 'H', personality: 'Crisp, disciplined, enduring', audience: 'Menswear, rainwear & travel bags', angle: 'Maritime utility refined for cities',
    logo: 'stamp-seal', hero: 'split', nav: 'bordered-bar', grid: 'airy-3col', card: 'hairline', btn: 'solid-sharp', bgTx: 'solid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F5F6F8', surface: '#FFFFFF', ink: '#102136', muted: '#53657B', accent: '#102A43', accentInk: '#FFFFFF', border: '#D4DDE7' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '2px', weight: 500, tracking: '-0.02em', tags: ['travel', 'bags', 'menswear', 'outerwear', 'watches'], audTags: ['professionals', 'enthusiasts'], tone: [84, 16, 46, 74],
    pack: 'Wax-sealed navy parcel wraps', photo: 'Overcast harbor & canvas textures', mTone: 'Steady, exact, storied', social: 'Archival maritime diagrams', promo: 'Storm-ready kits', email: 'Ship-log styled newsletter', headline: 'Built tight for wet crossings.',
  },
  {
    id: 'h08-analog-film', name: 'Analog 400', cat: 'H', personality: 'Warm, grainy, creative', audience: 'Photography, audio & stationery fans', angle: '35mm nostalgia celebrating tactile tools',
    logo: 'bracket-tech', hero: 'grid-mosaic', nav: 'minimal-split', grid: 'editorial-2col', card: 'editorial-caption', btn: 'outline-crisp', bgTx: 'warm-paper', motion: 'editorial-glide', icon: 'sharp-geometric',
    palette: { bg: '#F7F3EB', surface: '#FFFFFF', ink: '#1F1B17', muted: '#6E665C', accent: '#C87D20', accentInk: '#FFFFFF', border: '#E2D8C7' },
    displayFont: F_MONO, bodyFont: F_INTER, radius: '2px', weight: 500, tracking: '-0.02em', tags: ['camera', 'audio', 'stationery', 'gifts', 'travel'], audTags: ['creators', 'design'], tone: [72, 42, 54, 88],
    pack: 'Film-canister inspired printed cartons', photo: 'Warm 400-speed grain contact sheets', mTone: 'Thoughtful, creative, unhurried', social: 'Contact-sheet carousels', promo: 'Film + pouch bundles', email: 'Frame-numbered issue mail', headline: 'Made for slower, sharper captures.',
  },
  {
    id: 'h09-library-cloth', name: 'Library Cloth', cat: 'H', personality: 'Scholarly, quiet, enduring', audience: 'Books, desk & intellectual gift buyers', angle: 'Hardcover calm and timeless binding',
    logo: 'wordmark-serif', hero: 'centered', nav: 'centered-brand', grid: 'editorial-2col', card: 'borderless', btn: 'underline-arrow', bgTx: 'warm-paper', motion: 'calm-fade', icon: 'none-typo',
    palette: { bg: '#F7F5EE', surface: '#FFFFFF', ink: '#1D221C', muted: '#656D62', accent: '#3B4A3F', accentInk: '#F7F5EE', border: '#DBD7C8' },
    displayFont: F_PLAYFAIR, bodyFont: F_GEORGIA, radius: '0px', weight: 400, tracking: '-0.015em', tags: ['books', 'stationery', 'office', 'gifts', 'home'], audTags: ['cultural', 'design'], tone: [86, 12, 16, 92],
    pack: 'Bookcloth-textured sleeves & bookmark insert', photo: 'Quiet reading-room shadows', mTone: 'Literary, measured, timeless', social: 'Spine-aligned shelf essays', promo: 'Collector editions', email: 'Library-card digest', headline: 'Timeless companions for quiet hours.',
  },
  {
    id: 'h10-racing-classic', name: 'Grand Touring', cat: 'H', personality: 'Crisp, fast, vintage-luxury', audience: 'Auto, watch & weekender buyers', angle: 'European road-trip heritage polished clean',
    logo: 'split-slash', hero: 'full-bleed', nav: 'utility-strip', grid: 'featured-lead', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'grain-dark', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#101614', surface: '#18211E', ink: '#F4F1E8', muted: '#99A39E', accent: '#D97706', accentInk: '#120D05', border: '#2A3631' },
    displayFont: F_SERIF, bodyFont: F_INTER, radius: '2px', weight: 500, tracking: '-0.02em', tags: ['travel', 'watches', 'leather', 'bags', 'menswear', 'auto'], audTags: ['affluent', 'enthusiasts'], tone: [92, 22, 56, 84],
    pack: 'Racing-green rigid case with brass latch icon', photo: 'Dashboard leather & alpine tarmac', mTone: 'Confident, dashing, mechanical', social: 'Classic route stories', promo: 'Touring set editions', email: 'Paddock bulletin', headline: 'Packed for the open pass.',
  },

  // ───────── I. EXPERIMENTAL & AVANT-GARDE (10) ─────────
  {
    id: 'i01-neo-brutalist', name: 'Raw Frame', cat: 'I', personality: 'Stark, playful, anti-corporate', audience: 'Designers, indie brands & Gen-Z', angle: 'Visible structure & crisp black borders',
    logo: 'monogram-boxed', hero: 'editorial-asymmetric', nav: 'bordered-bar', grid: 'compact-4col', card: 'sharp-frame', btn: 'outline-crisp', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#FAFAF7', surface: '#FFFFFF', ink: '#0A0A0A', muted: '#525252', accent: '#A3E635', accentInk: '#0A0A0A', border: '#0A0A0A' },
    displayFont: F_MONO, bodyFont: F_INTER, radius: '0px', weight: 600, tracking: '-0.04em', upper: true, tags: ['streetwear', 'art', 'tech', 'accessories', 'design', 'gifts'], audTags: ['youth', 'creators', 'design'], tone: [42, 76, 84, 88],
    pack: 'Stark black-and-lime tape on recycled boxes', photo: 'Hard direct flash, zero retouching feel', mTone: 'Self-aware, witty, raw', social: 'Framed sticker-sheet layouts', promo: 'Flat transparent pricing', email: 'Terminal-grid drop alert', headline: 'RAW UTILITY. ZERO GLOSS.',
  },
  {
    id: 'i02-acid-gallery', name: 'Acid Gallery', cat: 'I', personality: 'Electric, sculptural, daring', audience: 'Avant-garde fashion & music fans', angle: 'Museum minimalism disrupted by electric lime',
    logo: 'wide-tracked', hero: 'magazine', nav: 'minimal-split', grid: 'editorial-2col', card: 'borderless', btn: 'solid-sharp', bgTx: 'grain-dark', motion: 'editorial-glide', icon: 'none-typo',
    palette: { bg: '#050605', surface: '#0E120E', ink: '#F5F7F2', muted: '#8E998B', accent: '#CCFF00', accentInk: '#050605', border: '#212B1E' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '0px', weight: 300, tracking: '-0.04em', upper: true, tags: ['fashion', 'audio', 'art', 'eyewear', 'tech'], audTags: ['creators', 'youth', 'collectors'], tone: [76, 62, 78, 96],
    pack: 'Translucent matte grey zip bags with lime ink', photo: 'Sculptural neon-rim silhouettes', mTone: 'Cryptic, bold, museum-modern', social: 'Full-black slides with single lime glyph', promo: 'Invite drop codes', email: 'Minimal dark avant dispatch', headline: 'OBJECTS BETWEEN UTILITY & ART.',
  },
  {
    id: 'i03-paper-cut', name: 'Cutout Lab', cat: 'I', personality: 'Artistic, kinetic, offbeat', audience: 'Creative shoppers & gift collectors', angle: 'Tactile collage pacing & playful asymmetry',
    logo: 'split-slash', hero: 'grid-mosaic', nav: 'clean-row', grid: 'featured-lead', card: 'tinted-panel', btn: 'solid-pill', bgTx: 'warm-paper', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#F4F2EC', surface: '#E9E5D9', ink: '#1B1A1F', muted: '#666370', accent: '#FF4F00', accentInk: '#FFFFFF', border: '#1B1A1F' },
    displayFont: F_SERIF, bodyFont: F_JAKARTA, radius: '16px', weight: 600, tracking: '-0.03em', tags: ['art', 'gifts', 'stationery', 'fashion', 'home'], audTags: ['creators', 'design', 'playful'], tone: [62, 86, 36, 92],
    pack: 'Die-cut layered sleeves revealing color inside', photo: 'Paper-cut shadows & bold prop geometry', mTone: 'Playful, imaginative, crisp', social: 'Stop-motion collage loops', promo: 'Mix-and-match mystery packs', email: 'Zine-layout visual letter', headline: 'Everyday shapes, remixed.',
  },
  {
    id: 'i04-terminal-shop', name: 'Index 00', cat: 'I', personality: 'Deadpan, ultra-fast, nerdy', audience: 'Developers, engineers & cult buyers', angle: 'Storefront styled like a living directory',
    logo: 'bracket-tech', hero: 'spec-column', nav: 'utility-strip', grid: 'spec-list', card: 'hairline', btn: 'outline-crisp', bgTx: 'grain-dark', motion: 'minimal-static', icon: 'none-typo',
    palette: { bg: '#0A0B0A', surface: '#111311', ink: '#E2E8E2', muted: '#7A877A', accent: '#4ADE80', accentInk: '#061108', border: '#242D24' },
    displayFont: F_MONO, bodyFont: F_MONO, radius: '0px', weight: 400, tracking: '-0.01em', tags: ['tech', 'electronics', 'tools', 'office', 'travel', 'gaming'], audTags: ['tech', 'engineers'], tone: [58, 38, 99, 68],
    pack: 'Plain archival boxes with monospace manifest', photo: 'Stark top-down indexed hardware tiles', mTone: 'Deadpan, precise, zero fluff', social: 'Plaintext release announcements', promo: 'Batch commit pricing', email: 'Plaintext release notes', headline: 'INDEX // VERIFIED DAILY HARDWARE.',
  },
  {
    id: 'i05-chromatic-mist', name: 'Prism Veil', cat: 'I', personality: 'Dreamy, futuristic, luminous', audience: 'Beauty, fragrance & creator buyers', angle: 'Soft prismatic gradients & calm glass',
    logo: 'dot-prefix', hero: 'centered', nav: 'minimal-split', grid: 'airy-3col', card: 'borderless', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#F8F7FC', surface: '#FFFFFF', ink: '#1A1826', muted: '#6C6682', accent: '#7C3AED', accentInk: '#FFFFFF', border: '#E4DFF5' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '24px', weight: 300, tracking: '-0.035em', tags: ['fragrance', 'beauty', 'wellness', 'audio', 'art'], audTags: ['creators', 'youth', 'women'], tone: [82, 54, 48, 86],
    pack: 'Iridescent frosted sleeves with fine type', photo: 'Soft prism light dispersion on glass', mTone: 'Sensory, serene, modern', social: 'Slow iridescent light loops', promo: 'Discovery sample sets', email: 'Soft glowing visual cards', headline: 'Light, form, and quiet presence.',
  },
  {
    id: 'i06-split-monolith', name: 'Dual Tone', cat: 'I', personality: 'Architectural, polarizing, smart', audience: 'Design lovers & modern shoppers', angle: 'Sharp light/dark contrast divides hierarchy',
    logo: 'split-slash', hero: 'full-bleed', nav: 'bordered-bar', grid: 'editorial-2col', card: 'sharp-frame', btn: 'solid-sharp', bgTx: 'split-tone', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#FAFAFA', surface: '#FFFFFF', ink: '#0A0A0A', muted: '#595959', accent: '#0A0A0A', accentInk: '#FFFFFF', border: '#0A0A0A' },
    displayFont: F_INTER, bodyFont: F_INTER, radius: '0px', weight: 500, tracking: '-0.04em', tags: ['fashion', 'travel', 'architecture', 'bags', 'audio'], audTags: ['design', 'urban'], tone: [86, 20, 62, 92],
    pack: 'Half-black, half-white rigid slipcase', photo: 'Split backdrop shadow-line studio shots', mTone: 'Decisive, geometric, terse', social: '50/50 split comparison grids', promo: 'Contrast duo bundles', email: 'Bicolor vertical column', headline: 'Half form. Half pure utility.',
  },
  {
    id: 'i07-soft-utopia', name: 'Soft Utopia', cat: 'I', personality: 'Optimistic, sculptural, tactile', audience: 'Wellness, home & tech-life buyers', angle: 'Pillow-soft geometry & future calm',
    logo: 'lowercase-grotesk', hero: 'centered', nav: 'clean-row', grid: 'airy-3col', card: 'elevated-soft', btn: 'solid-pill', bgTx: 'radial-tint', motion: 'spring-tactile', icon: 'rounded-soft',
    palette: { bg: '#F4F8F2', surface: '#FFFFFF', ink: '#142117', muted: '#5B6D5F', accent: '#22C55E', accentInk: '#051A0B', border: '#DCECDD' },
    displayFont: F_JAKARTA, bodyFont: F_INTER, radius: '26px', weight: 400, tracking: '-0.03em', tags: ['wellness', 'home', 'tech', 'hydration', 'travel'], audTags: ['youth', 'design', 'creators'], tone: [72, 66, 56, 76],
    pack: 'Molded rounded biodegradable pulp clamshells', photo: 'Sculptural rounded daylight renders', mTone: 'Optimistic, calm, curious', social: 'Tactile object rotation loops', promo: 'Soft starter sets', email: 'Rounded green gradient cards', headline: 'Softer tools for brighter days.',
  },
  {
    id: 'i08-kinetic-type', name: 'Poster House', cat: 'I', personality: 'Expressive, loud, typographic', audience: 'Art, apparel & cultural buyers', angle: 'Giant display headlines drive every page',
    logo: 'wide-tracked', hero: 'magazine', nav: 'minimal-split', grid: 'featured-lead', card: 'editorial-caption', btn: 'underline-arrow', bgTx: 'solid', motion: 'editorial-glide', icon: 'none-typo',
    palette: { bg: '#FFFFFF', surface: '#F4F4F4', ink: '#0A0A0A', muted: '#606060', accent: '#1D4ED8', accentInk: '#FFFFFF', border: '#E0E0E0' },
    displayFont: F_PLAYFAIR, bodyFont: F_INTER, radius: '0px', weight: 700, tracking: '-0.04em', tags: ['art', 'fashion', 'books', 'music', 'gifts'], audTags: ['cultural', 'creators', 'design'], tone: [74, 58, 28, 98],
    pack: 'Poster-folded protective shipping wraps', photo: 'Cropped dramatic object fragments', mTone: 'Big-voiced, witty, cultural', social: 'Typographic poster slides', promo: 'Editioned poster + item sets', email: 'Full-width headline stack', headline: 'Carry less. Mean more.',
  },
  {
    id: 'i09-carbon-lime-grid', name: 'Grid Pulse', cat: 'I', personality: 'Analytical, kinetic, futuristic', audience: 'Performance & modern SaaS-era gear buyers', angle: 'Live grid rhythm with electric lime signal',
    logo: 'dot-prefix', hero: 'spec-column', nav: 'utility-strip', grid: 'compact-4col', card: 'hairline', btn: 'solid-pill', bgTx: 'subtle-grid', motion: 'crisp-snap', icon: 'sharp-geometric',
    palette: { bg: '#060906', surface: '#0E150F', ink: '#F2F9F1', muted: '#8CA38D', accent: '#B8FF00', accentInk: '#060906', border: '#1F3021' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '8px', weight: 400, tracking: '-0.035em', tags: ['tech', 'fitness', 'travel', 'electronics', 'gaming'], audTags: ['tech', 'active', 'creators'], tone: [74, 52, 95, 78],
    pack: 'Grid-etched black rigid sleeves', photo: 'Low-light studio grid reflections', mTone: 'Sharp, data-first, energetic', social: 'Motion spec sheets', promo: 'Release-wave bundles', email: 'High-contrast pulse digest', headline: 'Engineered rhythm for every route.',
  },
  {
    id: 'i10-gallery-wire', name: 'Sculpture Wire', cat: 'I', personality: 'Spare, sculptural, avant', audience: 'Collectors, architects & niche design fans', angle: 'Bare architectural lines frame real objects',
    logo: 'underline-mark', hero: 'editorial-asymmetric', nav: 'minimal-split', grid: 'editorial-2col', card: 'hairline', btn: 'outline-crisp', bgTx: 'solid', motion: 'calm-fade', icon: 'thin-line',
    palette: { bg: '#FBFBFB', surface: '#FFFFFF', ink: '#171717', muted: '#737373', accent: '#404040', accentInk: '#FFFFFF', border: '#D4D4D4' },
    displayFont: F_INTER, bodyFont: F_MONO, radius: '0px', weight: 200, tracking: '-0.03em', tags: ['art', 'home', 'lighting', 'jewelry', 'design'], audTags: ['design', 'collectors'], tone: [92, 12, 54, 96],
    pack: 'Unprinted rigid linen boxes with numbered tag', photo: 'Stark shadowless museum elevations', mTone: 'Whisper-thin, architectural, spare', social: 'Pure wireframe-framed photo plates', promo: 'Edition allocations', email: 'Thin-rule collector letter', headline: 'Form reduced to its quietest line.',
  },
];

function hydrateEntry(s: RawBrandSeed): BrandTaxonomyEntry {
  const layoutStyle: BrandDirection['layoutStyle'] =
    s.hero === 'editorial-asymmetric' || s.hero === 'magazine' || s.hero === 'full-bleed'
      ? 'editorial'
      : s.cat === 'D' || s.radius === '20px' || s.radius === '22px' || s.radius === '24px'
        ? 'bold-cards'
        : 'airy-grid';

  return {
    id: s.id,
    name: s.name,
    category: s.cat,
    categoryLabel: CAT_LABEL[s.cat],
    personality: s.personality,
    audience: s.audience,
    positioningAngle: s.angle,
    logoConcept: s.logo,
    heroLayout: s.hero,
    navStyle: s.nav,
    gridStyle: s.grid,
    cardStyle: s.card,
    buttonStyle: s.btn,
    bgTreatment: s.bgTx,
    motionStyle: s.motion,
    iconStyle: s.icon,
    displayWeight: s.weight,
    tracking: s.tracking,
    uppercaseTitles: Boolean(s.upper),
    packagingDirection: s.pack,
    photoDirection: s.photo,
    marketingTone: s.mTone,
    socialStyle: s.social,
    promoStyle: s.promo,
    emailStyle: s.email,
    palette: s.palette,
    typography: {
      displayFont: s.displayFont,
      bodyFont: s.bodyFont,
      radius: s.radius,
    },
    layoutStyle,
    industryTags: s.tags,
    audienceTags: s.audTags,
    toneScore: {
      premium: s.tone[0],
      playful: s.tone[1],
      technical: s.tone[2],
      editorial: s.tone[3],
    },
    sampleHeadlineSuffix: s.headline,
  };
}

export const BRAND_TAXONOMY: BrandTaxonomyEntry[] = RAW_SEEDS.map(hydrateEntry);

export function getBrandDirectionById(id: string | undefined): BrandTaxonomyEntry | undefined {
  if (!id) return undefined;
  return BRAND_TAXONOMY.find((d) => d.id === id);
}

function isDarkHex(hex: string): boolean {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return 0.299 * r + 0.587 * g + 0.114 * b < 110;
}

export interface BrandRecommendationInput {
  industry?: string;
  category?: string;
  prompt?: string;
  audience?: string;
  country?: string;
  modifier?: BrandModifier;
  excludeIds?: string[];
  count?: number;
  seed?: number;
}

function scoreDirection(d: BrandTaxonomyEntry, input: BrandRecommendationInput): number {
  const text = `${input.industry || ''} ${input.category || ''} ${input.prompt || ''} ${input.audience || ''}`.toLowerCase();
  let score = 40;

  // Match industry/product tags
  for (const tag of d.industryTags) {
    if (text.includes(tag)) score += 16;
  }
  for (const tag of d.audienceTags) {
    if (text.includes(tag)) score += 12;
  }

  // Honest anti-mismatch guardrail: never give playful kids/candy themes to technical/luxury briefs
  const isTechBrief = /tech|electron|hardware|camera|audio|gadget|engineer|spec|tactical|nomad/.test(text);
  const isLuxBrief = /luxury|premium|atelier|leather|watch|jewelry|fragrance|executive|bespoke/.test(text);
  const isKidsBrief = /kid|baby|toy|child|nursery|play/.test(text);

  if (isTechBrief && !isKidsBrief) {
    if (d.category === 'F') score += 28;
    if (d.toneScore.playful > 82 && d.toneScore.technical < 30) score -= 45;
  }
  if (isLuxBrief && !isKidsBrief) {
    if (d.category === 'A' || d.category === 'C') score += 26;
    if (d.toneScore.playful > 80 && d.toneScore.premium < 50) score -= 40;
  }
  if (isKidsBrief) {
    if (d.industryTags.includes('kids') || d.industryTags.includes('baby')) score += 32;
    if (d.id === 'a02-obsidian-maison' || d.id === 'i04-terminal-shop') score -= 40;
  }

  // Market nuance
  const ctry = (input.country || '').toUpperCase();
  if (ctry === 'DE' || ctry === 'CH' || ctry === 'AT') {
    if (d.category === 'B' || d.category === 'F' || d.category === 'A') score += 6;
  } else if (ctry === 'JP' || ctry === 'KR') {
    if (d.category === 'B' || d.category === 'C' || d.category === 'I') score += 6;
  } else if (ctry === 'IT' || ctry === 'FR') {
    if (d.category === 'A' || d.category === 'C' || d.category === 'H') score += 6;
  }

  // Modifier steering
  switch (input.modifier) {
    case 'more_premium':
      score += d.toneScore.premium * 0.65 - d.toneScore.playful * 0.35;
      break;
    case 'more_playful':
      score += d.toneScore.playful * 0.7 - d.toneScore.premium * 0.15;
      break;
    case 'more_technical':
      score += d.toneScore.technical * 0.75;
      break;
    case 'more_editorial':
      score += d.toneScore.editorial * 0.75;
      break;
    case 'change_audience':
      score += d.category === 'D' || d.category === 'E' || d.category === 'H' ? 22 : 6;
      break;
    case 'change_personality':
      score += isDarkHex(d.palette.bg) ? 24 : 8;
      break;
    default:
      break;
  }

  // Stable mild variety when regenerating
  if (input.seed) {
    const hash = Array.from(d.id).reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    score += ((hash * (input.seed + 7)) % 19) - 9;
  }

  return score;
}

/**
 * Selects genuinely distinct recommended directions — enforcing different categories,
 * distinct hero layouts, and varied background lightness so cards never feel like recolors.
 */
export function recommendBrandDirections(input: BrandRecommendationInput): BrandTaxonomyEntry[] {
  const count = Math.max(1, Math.min(12, input.count ?? 3));
  const excluded = new Set(input.excludeIds || []);
  const pool = BRAND_TAXONOMY.filter((d) => !excluded.has(d.id));
  const candidates = pool.length >= count ? pool : BRAND_TAXONOMY;

  const ranked = [...candidates]
    .map((entry) => ({ entry, score: scoreDirection(entry, input) }))
    .sort((a, b) => b.score - a.score);

  const picked: BrandTaxonomyEntry[] = [];
  const usedCats = new Set<BrandCategoryCode>();
  const usedHeroes = new Set<BrandKitSpec['heroLayout']>();
  let darkCount = 0;

  // Pass 1: maximize structural, category, and light/dark variety
  for (const { entry } of ranked) {
    if (picked.length >= count) break;
    if (count <= 6 && usedCats.has(entry.category)) continue;
    if (count <= 5 && usedHeroes.has(entry.heroLayout)) continue;
    const isDark = isDarkHex(entry.palette.bg);
    if (count === 3 && picked.length === 2 && darkCount === 0 && !isDark && ranked.some((r) => isDarkHex(r.entry.palette.bg) && !usedCats.has(r.entry.category))) {
      continue;
    }
    picked.push(entry);
    usedCats.add(entry.category);
    usedHeroes.add(entry.heroLayout);
    if (isDark) darkCount += 1;
  }

  // Pass 2: backfill cleanly if strict constraints fell short
  for (const { entry } of ranked) {
    if (picked.length >= count) break;
    if (picked.some((p) => p.id === entry.id)) continue;
    picked.push(entry);
  }

  return picked;
}

/**
 * Projects a selected taxonomy entry onto a store's BrandDirection slot AND config.brandKit
 * without touching products, supplier refs, SEO, orders, or legal drafts.
 */
export function buildDirectionFromTaxonomy(
  entry: BrandTaxonomyEntry,
  existing: CommerceBusiness,
  slot: BrandDirectionKey = existing.active_direction || 'minimal',
  overrides?: {
    audience?: string;
    personality?: string;
    brandName?: string;
  },
): {
  direction: BrandDirection;
  brandKit: BrandKitSpec;
  nextDirections: Record<BrandDirectionKey, BrandDirection>;
  nextConfig: StoreConfig;
} {
  const prevDir = existing.directions_json[slot] || existing.directions_json.minimal;
  const brandName = overrides?.brandName?.trim() || existing.brand_name || prevDir?.name || 'Brand';
  const brandKit: BrandKitSpec = {
    id: entry.id,
    name: entry.name,
    category: entry.category,
    categoryLabel: entry.categoryLabel,
    personality: overrides?.personality?.trim() || entry.personality,
    audience: overrides?.audience?.trim() || entry.audience,
    positioningAngle: entry.positioningAngle,
    logoConcept: entry.logoConcept,
    heroLayout: entry.heroLayout,
    navStyle: entry.navStyle,
    gridStyle: entry.gridStyle,
    cardStyle: entry.cardStyle,
    buttonStyle: entry.buttonStyle,
    bgTreatment: entry.bgTreatment,
    motionStyle: entry.motionStyle,
    iconStyle: entry.iconStyle,
    displayWeight: entry.displayWeight,
    tracking: entry.tracking,
    uppercaseTitles: entry.uppercaseTitles,
    packagingDirection: entry.packagingDirection,
    photoDirection: entry.photoDirection,
    marketingTone: entry.marketingTone,
    socialStyle: entry.socialStyle,
    promoStyle: entry.promoStyle,
    emailStyle: entry.emailStyle,
  };

  const direction: BrandDirection = {
    key: slot,
    label: entry.name,
    audience: brandKit.audience,
    angle: brandKit.positioningAngle,
    name: brandName,
    tagline: prevDir?.tagline || `${entry.personality}. Built for ${existing.market_city}.`,
    taglineDe: prevDir?.taglineDe || `${entry.name} für ${existing.market_city}.`,
    heroTitle: prevDir?.heroTitle || entry.sampleHeadlineSuffix,
    heroTitleDe: prevDir?.heroTitleDe || prevDir?.heroTitle || entry.sampleHeadlineSuffix,
    heroSubtitle: prevDir?.heroSubtitle || `${entry.positioningAngle}. Curated for ${existing.market_city} & beyond.`,
    heroSubtitleDe: prevDir?.heroSubtitleDe || `${entry.positioningAngle}.`,
    ctaLabel: prevDir?.ctaLabel || 'Explore collection',
    ctaLabelDe: prevDir?.ctaLabelDe || 'Kollektion ansehen',
    palette: { ...entry.palette },
    typography: { ...entry.typography },
    layoutStyle: entry.layoutStyle,
    brandKit,
  };

  const nextDirections = structuredClone(existing.directions_json);
  nextDirections[slot] = direction;

  // Clear stale accent override so the new direction's palette renders authentically
  const nextConfig: StoreConfig = {
    ...structuredClone(existing.config_json),
    customColors: undefined,
    brandKit,
  };

  return { direction, brandKit, nextDirections, nextConfig };
}

export const AUDIENCE_PRESETS = [
  'Design-conscious frequent travelers',
  'Practical everyday commuters',
  'Budget-smart value shoppers',
  'Eco-conscious slow-living buyers',
  'Tech-savvy remote professionals',
  'Gift buyers & families',
  'Youth & creator communities',
  'Collectors & design aficionados',
];
