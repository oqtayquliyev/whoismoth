// Hidden Design Component Database — 400 distinct, reusable interface variations
// across 8 families (50 each): Buttons, Navigation, Hero, Product Cards, Galleries,
// Content Sections, Footers, and Animations/Interactions.
// Server/Admin-only registry: NEVER imported into public storefront bundles!
import type { Db } from '../db.ts';
import { nowIso } from '../db.ts';
import { ensureIntelTables } from './intelSchema.ts';
import type { AssembledDesignRecipe } from './types.ts';

export type ComponentFamily =
  | 'buttons'
  | 'navigation'
  | 'hero'
  | 'cards'
  | 'galleries'
  | 'sections'
  | 'footers'
  | 'animations';

export type BrandStyleTag =
  | 'luxury'
  | 'minimal'
  | 'editorial'
  | 'playful'
  | 'technical'
  | 'organic'
  | 'bold'
  | 'street'
  | 'wellness'
  | 'industrial'
  | 'classic'
  | 'dark';

export interface HiddenComponentRecord {
  id: string;
  family: ComponentFamily;
  name: string;
  structureKey: string;
  description: string;
  brandStyles: BrandStyleTag[];
  screens: Array<'desktop' | 'tablet' | 'mobile'>;
  animationType: string;
  tokenCompatible: boolean;
  perfScore: number; // 0-100 Lighthouse/render impact estimate
  defaultWeight: number; // 1-100 selection weight
  recipePatch: Partial<AssembledDesignRecipe>;
}

export interface ManagedComponentRecord extends HiddenComponentRecord {
  enabled: boolean;
  weight: number;
  customName: string;
  customTags: string[];
  notes: string;
  usageCount: number;
}

/** 50 Distinct CTA & Button Variations (Part 4A) */
const BUTTON_DEFINITIONS: Array<
  [string, AssembledDesignRecipe['buttonShape'], AssembledDesignRecipe['buttonEffect'], BrandStyleTag[], string, number]
> = [
  ['Glassmorphism CTA', 'pill', 'glass', ['minimal', 'technical', 'dark'], 'translucent-blur', 94],
  ['Frosted Glass CTA', 'rounded', 'frosted', ['minimal', 'wellness', 'luxury'], 'soft-backdrop', 93],
  ['Gradient Capsule', 'capsule', 'gradient-capsule', ['bold', 'playful', 'technical'], 'hover-lift', 96],
  ['Neon Border CTA', 'rounded', 'neon-border', ['dark', 'technical', 'street'], 'border-glow', 91],
  ['Liquid Gradient CTA', 'capsule', 'liquid', ['playful', 'bold', 'wellness'], 'gradient-shift', 88],
  ['Magnetic Cursor Button', 'pill', 'solid-clean', ['editorial', 'minimal', 'luxury'], 'magnetic', 92],
  ['Floating Arrow Button', 'pill', 'floating-arrow', ['minimal', 'editorial', 'technical'], 'arrow-glide', 97],
  ['Circular Arrow CTA', 'pill', 'floating-arrow', ['editorial', 'luxury', 'classic'], 'circle-slide', 96],
  ['Split Icon Button', 'split', 'split-color', ['technical', 'industrial', 'bold'], 'icon-snap', 95],
  ['Animated Arrow Button', 'rounded', 'floating-arrow', ['minimal', 'technical', 'editorial'], 'arrow-push', 97],
  ['Sliding Label CTA', 'rounded', 'sweep', ['editorial', 'bold', 'minimal'], 'label-slide', 94],
  ['Expanding CTA', 'pill', 'solid-clean', ['playful', 'bold', 'organic'], 'width-expand', 93],
  ['Glow Hover CTA', 'capsule', 'outline-glow', ['dark', 'technical', 'luxury'], 'soft-glow', 92],
  ['Metallic CTA', 'rounded', 'metallic', ['luxury', 'industrial', 'classic'], 'sheen', 94],
  ['Chrome CTA', 'pill', 'chrome', ['luxury', 'street', 'technical'], 'specular', 90],
  ['Soft Shadow CTA', 'rounded', 'soft-shadow', ['wellness', 'minimal', 'organic'], 'elevation-lift', 97],
  ['Floating Pill CTA', 'pill', 'soft-shadow', ['minimal', 'playful', 'wellness'], 'float-idle', 96],
  ['Gradient Outline CTA', 'capsule', 'outline-glow', ['technical', 'bold', 'minimal'], 'stroke-glow', 95],
  ['Animated Gradient CTA', 'rounded', 'liquid', ['bold', 'playful', 'dark'], 'gradient-pan', 88],
  ['Glass Bubble CTA', 'capsule', 'glass', ['playful', 'wellness', 'organic'], 'bubble-pop', 91],
  ['Transparent Blur CTA', 'rounded', 'frosted', ['editorial', 'luxury', 'dark'], 'blur-in', 94],
  ['Liquid Fill CTA', 'rounded', 'sweep', ['organic', 'wellness', 'playful'], 'fill-rise', 91],
  ['Elastic CTA', 'pill', 'solid-clean', ['playful', 'bold'], 'spring-press', 95],
  ['Morphing CTA', 'rounded', 'gradient-capsule', ['bold', 'technical', 'playful'], 'radius-morph', 92],
  ['Animated Underline CTA', 'sharp', 'underline', ['editorial', 'luxury', 'minimal', 'classic'], 'line-draw', 99],
  ['Circular Progress CTA', 'pill', 'solid-clean', ['technical', 'industrial'], 'ring-progress', 93],
  ['Button to Progress Bar', 'rounded', 'sweep', ['technical', 'minimal', 'bold'], 'progress-morph', 93],
  ['Hold to Confirm Button', 'rounded', 'outline-glow', ['industrial', 'technical', 'luxury'], 'hold-fill', 92],
  ['Magnetic Icon CTA', 'pill', 'floating-arrow', ['minimal', 'editorial', 'dark'], 'magnetic-icon', 94],
  ['Dual Action CTA', 'split', 'split-color', ['technical', 'editorial', 'bold'], 'split-hover', 95],
  ['Floating Icon CTA', 'pill', 'soft-shadow', ['wellness', 'playful', 'organic'], 'icon-bob', 95],
  ['Soft 3D CTA', 'rounded', 'soft-3d', ['playful', 'bold', 'wellness'], 'tactile-press', 96],
  ['Perspective Hover CTA', 'rounded', 'metallic', ['technical', 'luxury', 'dark'], 'tilt-3d', 90],
  ['Split Colour CTA', 'split', 'split-color', ['bold', 'street', 'playful'], 'dual-slide', 96],
  ['Text Reveal CTA', 'sharp', 'sweep', ['editorial', 'minimal', 'classic'], 'mask-reveal', 96],
  ['Gradient Sweep CTA', 'rounded', 'sweep', ['bold', 'technical', 'luxury'], 'diagonal-sweep', 94],
  ['Light Reflection CTA', 'capsule', 'chrome', ['luxury', 'dark', 'technical'], 'specular-pass', 91],
  ['Animated Border CTA', 'rounded', 'neon-border', ['dark', 'technical', 'bold'], 'border-trace', 90],
  ['Minimal Typography CTA', 'sharp', 'underline', ['minimal', 'editorial', 'classic'], 'subtle-fade', 99],
  ['Editorial CTA', 'sharp', 'solid-clean', ['editorial', 'luxury', 'classic'], 'calm-shift', 99],
  ['Industrial CTA', 'sharp', 'split-color', ['industrial', 'technical', 'street'], 'crisp-snap', 98],
  ['Organic CTA', 'organic', 'soft-shadow', ['organic', 'wellness', 'playful'], 'soft-bloom', 97],
  ['Floating Glass CTA', 'capsule', 'glass', ['minimal', 'luxury', 'dark'], 'glass-float', 92],
  ['Neon Pill CTA', 'pill', 'neon-border', ['dark', 'street', 'playful'], 'neon-pulse', 89],
  ['Sliding Circle CTA', 'pill', 'floating-arrow', ['editorial', 'bold', 'playful'], 'circle-wipe', 94],
  ['Arrow Expansion CTA', 'rounded', 'floating-arrow', ['minimal', 'technical', 'editorial'], 'arrow-expand', 96],
  ['Gradient Orb CTA', 'capsule', 'gradient-capsule', ['wellness', 'playful', 'dark'], 'orb-glow', 91],
  ['Blur Transition CTA', 'rounded', 'frosted', ['editorial', 'minimal', 'wellness'], 'blur-shift', 93],
  ['Elastic Press CTA', 'organic', 'soft-3d', ['playful', 'organic', 'bold'], 'bounce-press', 96],
  ['Custom Brand Signature CTA', 'organic', 'gradient-capsule', ['luxury', 'editorial', 'bold', 'minimal'], 'brand-adaptive', 97],
];

const NAV_NAMES: Array<[string, AssembledDesignRecipe['navLayout'], BrandStyleTag[]]> = [
  ['Minimal Single Row', 'clean-row', ['minimal', 'editorial', 'classic']],
  ['Floating Pill Nav', 'floating-pill', ['minimal', 'playful', 'wellness']],
  ['Transparent Glass Overlay', 'glass-overlay', ['luxury', 'dark', 'editorial']],
  ['Editorial Masthead Nav', 'centered-brand', ['editorial', 'luxury', 'classic']],
  ['Split Flanking Navigation', 'minimal-split', ['luxury', 'minimal', 'editorial']],
  ['Centered Logo Navigation', 'centered-brand', ['classic', 'wellness', 'luxury']],
  ['Left Aligned Utility Nav', 'clean-row', ['technical', 'industrial', 'minimal']],
  ['Dark Obsidian Bar', 'dark-bar', ['dark', 'street', 'technical']],
  ['Frosted Glass Sticky Bar', 'glass-overlay', ['minimal', 'wellness', 'dark']],
  ['Bordered Blueprint Bar', 'bordered-bar', ['industrial', 'technical', 'editorial']],
  ['Mega Category Bar', 'utility-strip', ['technical', 'bold', 'classic']],
  ['Compact Mobile First Nav', 'clean-row', ['playful', 'minimal', 'organic']],
  ['Animated Tab Rail', 'floating-pill', ['technical', 'bold', 'playful']],
  ['Sliding Active Indicator Nav', 'clean-row', ['minimal', 'technical', 'wellness']],
  ['Full Screen Index Trigger', 'minimal-split', ['editorial', 'luxury', 'dark']],
  ['Capsule Island Header', 'floating-pill', ['bold', 'playful', 'dark']],
  ['Sidebar Index Header', 'bordered-bar', ['editorial', 'industrial', 'technical']],
  ['Bottom Mobile Dock Mirror', 'floating-pill', ['playful', 'street', 'minimal']],
  ['Category Strip Header', 'utility-strip', ['classic', 'organic', 'technical']],
  ['Search First Header', 'utility-strip', ['technical', 'minimal', 'industrial']],
  ['Hairline Ruled Header', 'bordered-bar', ['editorial', 'minimal', 'classic']],
  ['Mono Index Bar', 'bordered-bar', ['industrial', 'technical', 'dark']],
  ['Atelier Wordmark Bar', 'centered-brand', ['luxury', 'editorial', 'classic']],
  ['Soft Tinted Ribbon', 'clean-row', ['wellness', 'organic', 'playful']],
  ['High Contrast Ticker Bar', 'dark-bar', ['street', 'bold', 'industrial']],
  ['Dual Deck Header', 'utility-strip', ['classic', 'luxury', 'editorial']],
  ['Floating Glass Capsule', 'glass-overlay', ['luxury', 'minimal', 'dark']],
  ['Quiet Nordic Row', 'clean-row', ['minimal', 'organic', 'wellness']],
  ['Split Utility Header', 'minimal-split', ['technical', 'minimal', 'classic']],
  ['Asymmetric Brand Header', 'minimal-split', ['editorial', 'bold', 'street']],
  ['Archival Masthead', 'centered-brand', ['classic', 'editorial', 'luxury']],
  ['Compact Pill Switcher', 'floating-pill', ['wellness', 'minimal', 'playful']],
  ['Neon Edge Dark Bar', 'dark-bar', ['dark', 'street', 'technical']],
  ['Framed Gallery Header', 'bordered-bar', ['editorial', 'luxury', 'minimal']],
  ['Clean Catalog Header', 'utility-strip', ['industrial', 'technical', 'classic']],
  ['Botanical Soft Header', 'clean-row', ['organic', 'wellness']],
  ['Studio Command Bar', 'dark-bar', ['technical', 'dark', 'minimal']],
  ['Editorial Split Serif', 'minimal-split', ['editorial', 'classic', 'luxury']],
  ['Rounded Friendly Bar', 'floating-pill', ['playful', 'organic', 'wellness']],
  ['Bold Block Header', 'dark-bar', ['bold', 'street']],
  ['Ultra-Thin Line Header', 'bordered-bar', ['minimal', 'luxury', 'editorial']],
  ['Backdrop Blur Header', 'glass-overlay', ['minimal', 'wellness', 'luxury']],
  ['Grid-Aligned Nav Bar', 'bordered-bar', ['technical', 'industrial', 'minimal']],
  ['Floating Center Crest', 'centered-brand', ['luxury', 'classic']],
  ['Expressive Color Bar', 'utility-strip', ['playful', 'bold']],
  ['Minimal Text Only Nav', 'minimal-split', ['minimal', 'editorial', 'classic']],
  ['Precision Spec Header', 'utility-strip', ['technical', 'industrial']],
  ['Curated Shopper Header', 'clean-row', ['luxury', 'wellness', 'classic']],
  ['Midnight Gallery Bar', 'dark-bar', ['dark', 'luxury', 'editorial']],
  ['Adaptive Token Header', 'floating-pill', ['minimal', 'editorial', 'bold', 'luxury']],
];

const HERO_NAMES: Array<[string, AssembledDesignRecipe['heroComposition'], BrandStyleTag[]]> = [
  ['Full Bleed Photography', 'full-bleed', ['luxury', 'editorial', 'dark']],
  ['Split Image & Copy', 'split', ['minimal', 'classic', 'wellness']],
  ['Editorial Typography Lead', 'editorial-asymmetric', ['editorial', 'luxury', 'minimal']],
  ['Centered Minimal Canvas', 'centered', ['minimal', 'wellness', 'classic']],
  ['Floating Product Showcase', 'floating-product', ['technical', 'minimal', 'playful']],
  ['Cutout Object Stage', 'floating-product', ['bold', 'technical', 'playful']],
  ['Full Screen Product Feature', 'full-bleed', ['luxury', 'dark', 'technical']],
  ['Asymmetric Image Grid', 'grid-mosaic', ['editorial', 'playful', 'organic']],
  ['Curated Collage Hero', 'collage', ['playful', 'street', 'organic']],
  ['Magazine Cover Hero', 'magazine', ['editorial', 'luxury', 'classic']],
  ['Ambient Motion Backdrop', 'dark-cinematic', ['dark', 'luxury', 'technical']],
  ['Product Sequence Hero', 'grid-mosaic', ['bold', 'playful', 'technical']],
  ['Dark Cinematic Spotlight', 'dark-cinematic', ['dark', 'luxury', 'street']],
  ['Organic Curved Field', 'centered', ['organic', 'wellness', 'playful']],
  ['Gradient Type Statement', 'centered', ['bold', 'technical', 'playful']],
  ['Layered Frame Composition', 'collage', ['editorial', 'wellness', 'luxury']],
  ['Technical Spec Lead', 'spec-column', ['technical', 'industrial', 'minimal']],
  ['Lifestyle Atmosphere Hero', 'full-bleed', ['wellness', 'organic', 'classic']],
  ['Elevated Pedestal Hero', 'floating-product', ['luxury', 'minimal', 'technical']],
  ['Interactive Spotlight Hero', 'dark-cinematic', ['technical', 'dark', 'bold']],
  ['Oversized Headline Poster', 'magazine', ['bold', 'street', 'editorial']],
  ['Offset Asymmetric Split', 'editorial-asymmetric', ['editorial', 'minimal', 'luxury']],
  ['Diagonal Cut Split', 'split', ['bold', 'street', 'technical']],
  ['Framed Gallery Opening', 'editorial-asymmetric', ['luxury', 'classic', 'editorial']],
  ['Immersive Story Opening', 'magazine', ['organic', 'wellness', 'editorial']],
  ['Two-Up Mosaic Showcase', 'grid-mosaic', ['minimal', 'classic', 'editorial']],
  ['Triple Column Index Hero', 'spec-column', ['industrial', 'technical', 'minimal']],
  ['Soft Paper Atelier Hero', 'split', ['organic', 'wellness', 'classic']],
  ['High Contrast Manifesto', 'dark-cinematic', ['bold', 'street', 'dark']],
  ['Blueprint Grid Opening', 'spec-column', ['technical', 'industrial']],
  ['Centerpiece Card Hero', 'floating-product', ['minimal', 'wellness', 'playful']],
  ['Quiet Monochrome Opening', 'centered', ['minimal', 'luxury', 'classic']],
  ['Playful Color Block Hero', 'split', ['playful', 'bold']],
  ['Journal Issue Cover', 'magazine', ['editorial', 'classic', 'luxury']],
  ['Craft Process Split', 'split', ['organic', 'classic', 'editorial']],
  ['Product Trio Stage', 'grid-mosaic', ['minimal', 'playful', 'classic']],
  ['Vertical Split Lookbook', 'editorial-asymmetric', ['luxury', 'editorial', 'dark']],
  ['Expressive Sticker Collage', 'collage', ['playful', 'street']],
  ['Precision Hardware Hero', 'spec-column', ['technical', 'dark', 'industrial']],
  ['Botanical Soft Wash', 'full-bleed', ['organic', 'wellness']],
  ['Dual CTA Launchpad', 'split', ['bold', 'technical', 'classic']],
  ['Editorial Quote Opener', 'centered', ['editorial', 'luxury', 'wellness']],
  ['Lookbook Strip Collage', 'collage', ['street', 'editorial', 'luxury']],
  ['Horizon Wide Showcase', 'full-bleed', ['luxury', 'minimal', 'dark']],
  ['Side Rail Spec Hero', 'spec-column', ['industrial', 'technical']],
  ['Floating Glass Card Hero', 'floating-product', ['dark', 'minimal', 'technical']],
  ['Heritage Crest Centered', 'centered', ['classic', 'luxury']],
  ['Bold Poster Split', 'editorial-asymmetric', ['bold', 'street', 'playful']],
  ['Soft Daylight Mosaic', 'grid-mosaic', ['wellness', 'organic', 'minimal']],
  ['Adaptive Signature Hero', 'split', ['minimal', 'editorial', 'luxury', 'bold']],
];

const CARD_NAMES: Array<[string, AssembledDesignRecipe['cardVariant'], BrandStyleTag[]]> = [
  ['Minimal Borderless Card', 'borderless', ['minimal', 'editorial', 'classic']],
  ['Editorial Caption Card', 'editorial-caption', ['editorial', 'luxury', 'classic']],
  ['Floating Object Card', 'elevated-soft', ['minimal', 'technical', 'wellness']],
  ['Full Bleed Photo Card', 'overlay-card', ['luxury', 'dark', 'editorial']],
  ['Glass Surface Card', 'glass-card', ['dark', 'minimal', 'technical']],
  ['Overlay Action Card', 'overlay-card', ['bold', 'street', 'luxury']],
  ['Horizontal Spec Card', 'horizontal-spec', ['technical', 'industrial', 'minimal']],
  ['Asymmetric Offset Card', 'editorial-caption', ['editorial', 'playful', 'street']],
  ['Split Image Info Card', 'horizontal-spec', ['classic', 'technical', 'wellness']],
  ['Technical Specification Card', 'horizontal-spec', ['technical', 'industrial']],
  ['Luxury Framed Card', 'luxury-framed', ['luxury', 'classic', 'editorial']],
  ['Lifestyle Atmosphere Card', 'overlay-card', ['wellness', 'organic', 'luxury']],
  ['Hover Reveal Detail Card', 'tinted-panel', ['minimal', 'bold', 'technical']],
  ['Quick Add Utility Card', 'hairline', ['classic', 'technical', 'playful']],
  ['Comparison Metric Card', 'hairline', ['technical', 'industrial', 'minimal']],
  ['Clean Studio Cutout Card', 'borderless', ['minimal', 'wellness', 'playful']],
  ['Soft Rounded Card', 'elevated-soft', ['playful', 'wellness', 'organic']],
  ['Label Tag Index Card', 'sharp-frame', ['street', 'industrial', 'technical']],
  ['Compact Catalog Card', 'hairline', ['classic', 'industrial', 'minimal']],
  ['Large Showcase Card', 'luxury-framed', ['luxury', 'editorial', 'bold']],
  ['Hairline Grid Cell Card', 'hairline', ['editorial', 'minimal', 'industrial']],
  ['Tinted Surface Tile', 'tinted-panel', ['wellness', 'organic', 'playful']],
  ['Sharp Architectural Frame', 'sharp-frame', ['industrial', 'minimal', 'luxury']],
  ['Bottom Strip Editorial', 'editorial-caption', ['editorial', 'classic', 'minimal']],
  ['Dark Glass Showcase', 'glass-card', ['dark', 'luxury', 'technical']],
  ['Muted Atelier Card', 'tinted-panel', ['luxury', 'wellness', 'classic']],
  ['Double Border Heritage', 'luxury-framed', ['classic', 'luxury']],
  ['Inline Metric Row Card', 'horizontal-spec', ['technical', 'minimal', 'industrial']],
  ['Bold Block Footer Card', 'sharp-frame', ['bold', 'street', 'playful']],
  ['Quiet Paper Tile', 'borderless', ['organic', 'wellness', 'minimal']],
  ['Spotlight Glow Card', 'glass-card', ['dark', 'technical', 'bold']],
  ['Pill Tag Soft Card', 'elevated-soft', ['playful', 'organic', 'wellness']],
  ['Editorial Numbered Card', 'editorial-caption', ['editorial', 'industrial', 'minimal']],
  ['Full Bleed Dark Overlay', 'overlay-card', ['dark', 'street', 'luxury']],
  ['Ruled Spec Sheet Card', 'sharp-frame', ['technical', 'industrial']],
  ['Soft Lift Shadow Card', 'elevated-soft', ['wellness', 'minimal', 'classic']],
  ['Minimal Price-Right Card', 'borderless', ['minimal', 'luxury', 'editorial']],
  ['Swatch Ready Card', 'tinted-panel', ['classic', 'playful', 'wellness']],
  ['Floating Glass Pill Card', 'glass-card', ['minimal', 'dark', 'luxury']],
  ['High Contrast Brutal Card', 'sharp-frame', ['street', 'bold', 'industrial']],
  ['Botanical Frame Card', 'luxury-framed', ['organic', 'wellness']],
  ['Compact Spec List Item', 'horizontal-spec', ['technical', 'industrial', 'classic']],
  ['Poster Title Card', 'overlay-card', ['bold', 'playful', 'street']],
  ['Fine Rule Gallery Card', 'hairline', ['editorial', 'minimal', 'luxury']],
  ['Elevated Capsule Card', 'elevated-soft', ['playful', 'bold', 'wellness']],
  ['Soft Tinted Borderless', 'tinted-panel', ['minimal', 'organic', 'wellness']],
  ['Atelier Portrait Card', 'luxury-framed', ['luxury', 'editorial', 'classic']],
  ['Dark Slate Metric Card', 'glass-card', ['dark', 'technical']],
  ['Crisp Split Detail Card', 'horizontal-spec', ['minimal', 'editorial', 'technical']],
  ['Adaptive Signature Card', 'hairline', ['minimal', 'editorial', 'luxury', 'bold']],
];

const GALLERY_STYLES: AssembledDesignRecipe['galleryStyle'][] = [
  'grid', 'masonry', 'asymmetric', 'slider', 'sticky-lead',
];

const FOOTER_STYLES: AssembledDesignRecipe['footerStyle'][] = [
  'columns', 'minimal-row', 'dark-editorial', 'centered-brand',
];

const MOTION_PROFILES: AssembledDesignRecipe['motionProfile'][] = [
  'calm', 'crisp', 'glide', 'spring', 'static',
];

const GALLERY_LABELS = [
  'Masonry Grid', 'Asymmetric Editorial Grid', 'Horizontal Slider', 'Vertical Thumbnail Rail', 'Full Screen Showcase',
  'Sticky Product Lead', 'Layered Print Collage', 'Curated Studio Spread', 'Split Gallery Pair', 'Detail Zoom Frame',
  'Interactive Angle Stage', 'Touch Swipe Rail', 'Bottom Thumbnail Strip', 'Lifestyle Sequence', 'Variation Swatch Grid',
  'Two-Column Lookbook', 'Three-Column Archive', 'Offset Magazine Spread', 'Hero Plus Duo Grid', 'Minimal Square Matrix',
  'Panoramic Strip Gallery', 'Framed Exhibit Wall', 'Dark Spotlight Carousel', 'Compact Catalog Rail', 'Edge-to-Edge Stream',
  'Staggered Masonry Duo', 'Balanced Quartet Grid', 'Detail Macro Band', 'Clean Lightbox Rail', 'Dual Aspect Gallery',
  'Editorial Feature Pair', 'Floating Stack Gallery', 'Pinned Spec Gallery', 'Vertical Story Scroll', 'Wide Bleed Diptych',
  'Grid With Captions', 'Minimal White Space Wall', 'Rounded Tile Stream', 'Sharp Architectural Grid', 'Tinted Card Showcase',
  'Mono Indexed Gallery', 'High Contrast Sequence', 'Organic Soft Collage', 'Tech Spec Image Matrix', 'Heritage Album Layout',
  'Street Lookbook Strip', 'Luxury Atelier Spread', 'Product Trio Feature', 'Split Story Gallery', 'Adaptive Token Gallery',
];

const SECTION_LABELS = [
  'Featured Products Row', 'Spotlight Collection Split', 'Editorial Brand Story', 'Customer Review Wall', 'Minimal Testimonial Quote',
  'Benefits Icon Strip', 'Technical Spec Matrix', 'Side-by-Side Comparison', 'Clean Accordion FAQ', 'Newsletter Quiet Band',
  'Promotional Launch Banner', 'Trust Metrics Bar', 'Category Chip Navigator', 'Storytelling Chapter', 'Image & Copy Alternating',
  'Curated Bundle Showcase', 'Cross-Sell Compact Rail', 'Related Products Trio', 'Shipping & Returns Strip', 'Craft Material Breakdown',
  'Asymmetric Lookbook Band', 'Problem/Solution Split', 'Value Proposition Trio', 'Founder Note Editorial', 'Press & Mention Bar',
  'Seasonal Edit Banner', 'Best Sellers Ranked List', 'Sparkline Trend Summary', 'Quick Compare Matrix', 'FAQ Two-Column Grid',
  'Dark Contrast Feature', 'Centered Statement Callout', 'Process Steps 01-03', 'Sustainability Ledger', 'Packaging Preview Band',
  'Warranty & Care Card', 'Delivery Timeline Strip', 'Gift Guide Grid', 'New Arrivals Carousel', 'Local Market Highlights',
  'Social Proof Strip', 'Rating Breakdown Panel', 'Bundle Savings Table', 'Material Origin Map Note', 'Minimal Text Manifesto',
  'Split Testimonial Photo', 'Compact Trust Footer Band', 'Interactive Spec Tabs', 'Curated Pairings Row', 'Adaptive Section Block',
];

const FOOTER_LABELS = [
  'Four Column Classic', 'Minimal Single Row', 'Dark Editorial Masthead', 'Centered Brand Crest', 'Split Newsletter Footer',
  'Hairline Ruled Index', 'Compact Legal Strip', 'Atelier Oversized Wordmark', 'Two Column Balanced', 'Obsidian Glow Footer',
  'Grid Matrix Footer', 'Soft Tinted Base', 'Utility Links Row', 'Monospace Archive Footer', 'Bold Contrast Slab',
  'Organic Quiet Footer', 'Three Column Clean', 'Newsletter First Footer', 'Catalog Index Footer', 'Minimal Copyright Line',
  'Floating Card Footer', 'Split Contact & Social', 'Dual Deck Legal Footer', 'Bordered Blueprint Footer', 'Editorial Issue Signoff',
  'High Contrast Ticker End', 'Centered Pill Nav Footer', 'Compact Mobile Stack', 'Structured Compliance Base', 'Soft Shadow Panel End',
  'Dark Slate Columns', 'Nordic Minimal Base', 'Expressive Color Slab', 'Archival Stamp Footer', 'Precision Spec Base',
  'Studio Command Footer', 'Botanical Soft Base', 'Heritage Centered Base', 'Asymmetric Brand Base', 'Full Bleed Dark End',
  'Multi-Region Picker Base', 'Quiet Paper Signoff', 'Split Map & Links', 'Curated Collections End', 'Minimal Serif End',
  'Industrial Ruled Base', 'Rounded Friendly Base', 'Glass Overlay Base', 'Compact Store Directory', 'Adaptive Signature Footer',
];

const ANIMATION_LABELS = [
  'Magnetic Button', 'Liquid Button', 'Elastic Input', 'Cursor Spotlight', 'Text Scramble Reveal',
  'Staggered Card Entrance', 'Scroll Reveal', 'Parallax Image', 'Image Mask Reveal', 'Morphing Navigation',
  'Sliding Tabs', 'Animated Underline', 'Number Counter Roll', 'Progress Ring', 'Liquid Loading',
  'Skeleton Shimmer', 'Expandable Search', 'Origin Aware Menu', 'Gravity Dropdown', 'Perspective Card Tilt',
  'Drag and Snap', 'Image Zoom Reveal', 'Scroll Linked Animation', 'Floating Product Image', 'Accordion Compression',
  'Swipe Resistance', 'Button Ripple Morph', 'Tab Pill Glide', 'Toggle Squash', 'Hold to Confirm',
  'Notification Stack', 'Smooth Carousel Transition', 'Image Crossfade', 'Gradient Movement', 'Animated Icon Transition',
  'Product Image Parallax', 'Liquid Progress', 'Magnetic Menu', 'Morphing Checkbox', 'Card Flip',
  'Scroll Progress', 'Floating Tooltip', 'Staggered List', 'Expanding Modal', 'Elastic Dropdown',
  'Image Perspective', 'Floating Badge', 'Animated Border Light', 'Text Highlight Reveal', 'Contextual Mascot Interaction',
];

const STYLE_CYCLE: BrandStyleTag[][] = [
  ['minimal', 'editorial'],
  ['luxury', 'classic'],
  ['technical', 'industrial'],
  ['playful', 'bold'],
  ['organic', 'wellness'],
  ['dark', 'street'],
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const HIDDEN_COMPONENT_LIBRARY: HiddenComponentRecord[] = [
  ...BUTTON_DEFINITIONS.map(([name, shape, effect, styles, anim, perf], i) => ({
    id: `BTN-${pad2(i + 1)}`,
    family: 'buttons' as ComponentFamily,
    name,
    structureKey: `${shape}:${effect}`,
    description: `${shape} geometry with ${effect} surface treatment (${anim}).`,
    brandStyles: styles,
    screens: ['desktop', 'tablet', 'mobile'] as Array<'desktop' | 'tablet' | 'mobile'>,
    animationType: anim,
    tokenCompatible: true,
    perfScore: perf,
    defaultWeight: 60 + (i % 5) * 6,
    recipePatch: {
      buttonStyleKey: `BTN-${pad2(i + 1)}`,
      buttonShape: shape,
      buttonEffect: effect,
    },
  })),
  ...NAV_NAMES.map(([name, navLayout, styles], i) => ({
    id: `NAV-${pad2(i + 1)}`,
    family: 'navigation' as ComponentFamily,
    name,
    structureKey: navLayout,
    description: `Responsive ${navLayout.replace(/-/g, ' ')} header structure.`,
    brandStyles: styles,
    screens: ['desktop', 'tablet', 'mobile'] as Array<'desktop' | 'tablet' | 'mobile'>,
    animationType: i % 3 === 0 ? 'sticky-glide' : 'calm-fade',
    tokenCompatible: true,
    perfScore: 93 + (i % 6),
    defaultWeight: 55 + (i % 6) * 5,
    recipePatch: { navLayout },
  })),
  ...HERO_NAMES.map(([name, heroComposition, styles], i) => ({
    id: `HERO-${pad2(i + 1)}`,
    family: 'hero' as ComponentFamily,
    name,
    structureKey: heroComposition,
    description: `${heroComposition.replace(/-/g, ' ')} opening hero layout.`,
    brandStyles: styles,
    screens: ['desktop', 'tablet', 'mobile'] as Array<'desktop' | 'tablet' | 'mobile'>,
    animationType: i % 4 === 0 ? 'image-mask-reveal' : 'stagger-fade',
    tokenCompatible: true,
    perfScore: 90 + (i % 9),
    defaultWeight: 58 + (i % 5) * 7,
    recipePatch: { heroComposition },
  })),
  ...CARD_NAMES.map(([name, cardVariant, styles], i) => ({
    id: `CARD-${pad2(i + 1)}`,
    family: 'cards' as ComponentFamily,
    name,
    structureKey: cardVariant,
    description: `${cardVariant.replace(/-/g, ' ')} product card layout.`,
    brandStyles: styles,
    screens: ['desktop', 'tablet', 'mobile'] as Array<'desktop' | 'tablet' | 'mobile'>,
    animationType: i % 3 === 0 ? 'hover-lift' : 'image-zoom',
    tokenCompatible: true,
    perfScore: 94 + (i % 5),
    defaultWeight: 60 + (i % 5) * 6,
    recipePatch: { cardVariant },
  })),
  ...GALLERY_LABELS.map((name, i) => ({
    id: `GAL-${pad2(i + 1)}`,
    family: 'galleries' as ComponentFamily,
    name,
    structureKey: GALLERY_STYLES[i % GALLERY_STYLES.length],
    description: `${GALLERY_STYLES[i % GALLERY_STYLES.length].replace(/-/g, ' ')} product gallery presentation.`,
    brandStyles: STYLE_CYCLE[i % STYLE_CYCLE.length],
    screens: ['desktop', 'tablet', 'mobile'] as Array<'desktop' | 'tablet' | 'mobile'>,
    animationType: i % 2 === 0 ? 'crossfade' : 'parallax-soft',
    tokenCompatible: true,
    perfScore: 91 + (i % 8),
    defaultWeight: 52 + (i % 6) * 5,
    recipePatch: { galleryStyle: GALLERY_STYLES[i % GALLERY_STYLES.length] },
  })),
  ...SECTION_LABELS.map((name, i) => ({
    id: `SEC-${pad2(i + 1)}`,
    family: 'sections' as ComponentFamily,
    name,
    structureKey: `section-pattern-${(i % 10) + 1}`,
    description: `Reusable storefront content section variation (${name.toLowerCase()}).`,
    brandStyles: STYLE_CYCLE[(i + 1) % STYLE_CYCLE.length],
    screens: ['desktop', 'tablet', 'mobile'] as Array<'desktop' | 'tablet' | 'mobile'>,
    animationType: i % 3 === 0 ? 'scroll-reveal' : 'none',
    tokenCompatible: true,
    perfScore: 95 + (i % 4),
    defaultWeight: 50 + (i % 5) * 6,
    recipePatch: {},
  })),
  ...FOOTER_LABELS.map((name, i) => ({
    id: `FTR-${pad2(i + 1)}`,
    family: 'footers' as ComponentFamily,
    name,
    structureKey: FOOTER_STYLES[i % FOOTER_STYLES.length],
    description: `${FOOTER_STYLES[i % FOOTER_STYLES.length].replace(/-/g, ' ')} footer layout.`,
    brandStyles: STYLE_CYCLE[(i + 2) % STYLE_CYCLE.length],
    screens: ['desktop', 'tablet', 'mobile'] as Array<'desktop' | 'tablet' | 'mobile'>,
    animationType: 'none',
    tokenCompatible: true,
    perfScore: 99,
    defaultWeight: 54 + (i % 5) * 5,
    recipePatch: { footerStyle: FOOTER_STYLES[i % FOOTER_STYLES.length] },
  })),
  ...ANIMATION_LABELS.map((name, i) => ({
    id: `ANIM-${pad2(i + 1)}`,
    family: 'animations' as ComponentFamily,
    name,
    structureKey: MOTION_PROFILES[i % MOTION_PROFILES.length],
    description: `Reusable ${MOTION_PROFILES[i % MOTION_PROFILES.length]} interaction pattern honoring reduced motion.`,
    brandStyles: STYLE_CYCLE[(i + 3) % STYLE_CYCLE.length],
    screens: ['desktop', 'tablet', 'mobile'] as Array<'desktop' | 'tablet' | 'mobile'>,
    animationType: name.toLowerCase().replace(/\s+/g, '-'),
    tokenCompatible: true,
    perfScore: 92 + (i % 7),
    defaultWeight: 55 + (i % 4) * 8,
    recipePatch: { motionProfile: MOTION_PROFILES[i % MOTION_PROFILES.length] },
  })),
];

export const COMPONENT_FAMILY_COUNTS: Record<ComponentFamily, number> = {
  buttons: BUTTON_DEFINITIONS.length,
  navigation: NAV_NAMES.length,
  hero: HERO_NAMES.length,
  cards: CARD_NAMES.length,
  galleries: GALLERY_LABELS.length,
  sections: SECTION_LABELS.length,
  footers: FOOTER_LABELS.length,
  animations: ANIMATION_LABELS.length,
};

export async function getManagedComponentLibrary(
  db: Db,
  filter?: { family?: ComponentFamily | 'all'; q?: string },
): Promise<ManagedComponentRecord[]> {
  await ensureIntelTables(db);
  const overrides = await db.all<{
    component_id: string;
    enabled: number;
    weight: number;
    tags_json: string;
    custom_name: string;
    notes: string;
  }>('SELECT component_id, enabled, weight, tags_json, custom_name, notes FROM wm_component_overrides');
  const overrideMap = new Map(overrides.map((o) => [o.component_id, o]));

  // Count usage from assembled recipes
  const usageRows = await db.all<{ recipe_json: string }>(
    'SELECT recipe_json FROM wm_assembled_designs ORDER BY created_at DESC LIMIT 200',
  );
  const usageCounts = new Map<string, number>();
  for (const r of usageRows) {
    try {
      const rec = JSON.parse(r.recipe_json) as Partial<AssembledDesignRecipe>;
      if (rec.buttonStyleKey) usageCounts.set(rec.buttonStyleKey, (usageCounts.get(rec.buttonStyleKey) || 0) + 1);
    } catch {
      // skip malformed rows
    }
  }

  const q = (filter?.q || '').trim().toLowerCase();
  return HIDDEN_COMPONENT_LIBRARY
    .filter((c) => (!filter?.family || filter.family === 'all' ? true : c.family === filter.family))
    .filter((c) => {
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.name.toLowerCase().includes(q) ||
        c.structureKey.toLowerCase().includes(q) ||
        c.brandStyles.some((t) => t.includes(q))
      );
    })
    .map((c) => {
      const ov = overrideMap.get(c.id);
      let customTags: string[] = [];
      if (ov?.tags_json) {
        try {
          customTags = JSON.parse(ov.tags_json) as string[];
        } catch {
          customTags = [];
        }
      }
      return {
        ...c,
        enabled: ov ? Number(ov.enabled) === 1 : true,
        weight: ov ? Number(ov.weight) : c.defaultWeight,
        customName: ov?.custom_name || '',
        customTags,
        notes: ov?.notes || '',
        usageCount: usageCounts.get(c.id) || 0,
      };
    });
}

export async function saveComponentOverride(
  db: Db,
  componentId: string,
  patch: {
    enabled?: boolean;
    weight?: number;
    customName?: string;
    customTags?: string[];
    notes?: string;
  },
): Promise<boolean> {
  const exists = HIDDEN_COMPONENT_LIBRARY.some((c) => c.id === componentId);
  if (!exists) return false;
  await ensureIntelTables(db);
  const existing = await db.get<{
    enabled: number;
    weight: number;
    tags_json: string;
    custom_name: string;
    notes: string;
  }>('SELECT * FROM wm_component_overrides WHERE component_id = ?', [componentId]);

  const enabled = patch.enabled !== undefined ? (patch.enabled ? 1 : 0) : existing ? Number(existing.enabled) : 1;
  const weight = patch.weight !== undefined ? Math.max(1, Math.min(100, Math.round(patch.weight))) : existing ? Number(existing.weight) : 60;
  const tagsJson = patch.customTags !== undefined ? JSON.stringify(patch.customTags.slice(0, 12)) : existing?.tags_json || '[]';
  const customName = patch.customName !== undefined ? patch.customName.slice(0, 80) : existing?.custom_name || '';
  const notes = patch.notes !== undefined ? patch.notes.slice(0, 240) : existing?.notes || '';

  await db.run(
    `INSERT INTO wm_component_overrides (component_id, enabled, weight, tags_json, custom_name, notes, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(component_id) DO UPDATE SET
       enabled = excluded.enabled,
       weight = excluded.weight,
       tags_json = excluded.tags_json,
       custom_name = excluded.custom_name,
       notes = excluded.notes,
       updated_at = excluded.updated_at`,
    [componentId, enabled, weight, tagsJson, customName, notes, nowIso()],
  );
  return true;
}
