// AI business generator for Whoismoth.
// Uses @google/genai Interactions API ('gemini-helium') when GEMINI_API_KEY is configured server-side,
// and falls back transparently to a structured Demo generator labeled 'demo'.
import { GoogleGenAI } from '@google/genai';
import type {
  BrandDirection,
  BrandDirectionKey,
  CommerceBusiness,
  EntryMode,
  LegalDrafts,
  StoreConfig,
  StoreIdentity,
  StoreSeo,
} from './types.ts';
import { slugify } from './types.ts';
import { recommendBrandDirections } from './brandEngine.ts';

export interface GeneratedProductSeed {
  slug: string;
  title: string;
  title_de: string;
  description: string;
  description_de: string;
  category: string;
  image_url: string;
  supplier_name: string;
  supplier_url: string;
  supplier_cost_cents: number;
  shipping_cost_cents: number;
  retail_price_cents: number;
  ad_cost_cents: number;
  delivery_days_min: number;
  delivery_days_max: number;
  moq: number;
  certificates: string;
}

export interface GeneratedBusinessBundle {
  brandName: string;
  tagline: string;
  slug: string;
  aiProvider: 'gemini' | 'demo';
  directions: Record<BrandDirectionKey, BrandDirection>;
  config: StoreConfig;
  seo: StoreSeo;
  legalDrafts: LegalDrafts;
  identity: StoreIdentity;
  products: GeneratedProductSeed[];
}

const TRAVEL_CATALOG_SEEDS: GeneratedProductSeed[] = [
  {
    slug: 'weekender-cabin-bag',
    title: 'Nordic Weekender Cabin Bag',
    title_de: 'Nordic Kabinen-Weekender',
    description: 'Water-resistant matte nylon duffle sized for European airline overhead bins, with cognac trim and luggage pass-through.',
    description_de: 'Wasserabweisende Weekender-Tasche in mattem Navy-Nylon für europäisches Handgepäck, mit Trolley-Lasche.',
    category: 'Bags',
    image_url: '/images/travel_weekender_bag.jpg',
    supplier_name: 'EU Demo Wholesaler (Verify before launch)',
    supplier_url: '',
    supplier_cost_cents: 2450,
    shipping_cost_cents: 590,
    retail_price_cents: 7900,
    ad_cost_cents: 950,
    delivery_days_min: 4,
    delivery_days_max: 7,
    moq: 1,
    certificates: 'Request REACH fabric declaration',
  },
  {
    slug: 'structured-tech-organizer',
    title: 'Structured Tech Organizer',
    title_de: 'Strukturierter Tech-Organizer',
    description: 'Clamshell ballistic nylon pouch with elastic loops for USB-C chargers, adapters, earbuds, and portable power banks.',
    description_de: 'Aufklappbare Kabel- und Ladegeräte-Tasche aus robustem Nylon mit Fächern für Adapter und Powerbanks.',
    category: 'Tech',
    image_url: '/images/travel_tech_organizer.jpg',
    supplier_name: 'EU Demo Wholesaler (Verify before launch)',
    supplier_url: '',
    supplier_cost_cents: 1090,
    shipping_cost_cents: 390,
    retail_price_cents: 3900,
    ad_cost_cents: 550,
    delivery_days_min: 3,
    delivery_days_max: 6,
    moq: 1,
    certificates: 'Request GPSR supplier sheet',
  },
  {
    slug: 'compression-packing-cubes',
    title: 'Compression Packing Cubes (Set of 3)',
    title_de: 'Kompressions-Packwürfel (3er-Set)',
    description: 'Double-zipper ripstop compression cubes in navy, slate blue, and sand that reduce cabin volume by up to a third.',
    description_de: 'Doppelreißverschluss-Packwürfel in Navy, Schieferblau und Sand – spart Platz im Handgepäck.',
    category: 'Packing',
    image_url: '/images/travel_packing_cubes.jpg',
    supplier_name: 'EU Demo Wholesaler (Verify before launch)',
    supplier_url: '',
    supplier_cost_cents: 980,
    shipping_cost_cents: 390,
    retail_price_cents: 3400,
    ad_cost_cents: 500,
    delivery_days_min: 3,
    delivery_days_max: 6,
    moq: 1,
    certificates: 'Request OEKO-TEX / REACH proof',
  },
  {
    slug: 'rfid-passport-wallet',
    title: 'RFID Leather Passport Holder',
    title_de: 'RFID-Reisepasshülle aus Leder',
    description: 'Slim saddle-brown full-grain leather folio holding passport, boarding passes, and up to four travel cards.',
    description_de: 'Schlanke Reisepasshülle aus sattelbraunem Leder mit Platz für Pass, Bordkarte und bis zu vier Karten.',
    category: 'Wallets',
    image_url: '/images/travel_rfid_wallet.jpg',
    supplier_name: 'EU Demo Wholesaler (Verify before launch)',
    supplier_url: '',
    supplier_cost_cents: 1240,
    shipping_cost_cents: 350,
    retail_price_cents: 4400,
    ad_cost_cents: 580,
    delivery_days_min: 3,
    delivery_days_max: 6,
    moq: 1,
    certificates: 'Request leather origin & dye statement',
  },
  {
    slug: 'insulated-travel-flask',
    title: 'Matte Cobalt Insulated Flask (600 ml)',
    title_de: 'Isolierflasche Matt-Kobalt (600 ml)',
    description: 'Double-wall stainless steel water bottle with leak-proof loop cap designed for side pockets and train tray tables.',
    description_de: 'Doppelwandige Edelstahlflasche mit auslaufsicherem Deckel für Rucksäcke, ICE-Tische und Tagesausflüge.',
    category: 'Hydration',
    image_url: '/images/travel_insulated_bottle.jpg',
    supplier_name: 'EU Demo Wholesaler (Verify before launch)',
    supplier_url: '',
    supplier_cost_cents: 890,
    shipping_cost_cents: 490,
    retail_price_cents: 2900,
    ad_cost_cents: 480,
    delivery_days_min: 4,
    delivery_days_max: 8,
    moq: 1,
    certificates: 'LFGB / EU 1935/2004 food-contact report required',
  },
];

function extractBrandName(prompt: string, city: string): string {
  const clean = prompt.toLowerCase();
  if (clean.includes('munich') || clean.includes('münchen') || city.toLowerCase() === 'munich') return 'Isarline';
  if (clean.includes('berlin')) return 'SpreePack';
  if (clean.includes('hamburg')) return 'ElbeCarry';
  if (clean.includes('cologne') || clean.includes('köln')) return 'RheinKit';
  if (clean.includes('frankfurt')) return 'MainTransit';
  return 'Bahn & Pack';
}

function buildDirections(baseName: string, city: string): Record<BrandDirectionKey, BrandDirection> {
  return {
    premium: {
      key: 'premium',
      label: 'Premium',
      audience: 'Design-conscious frequent flyers & rail travelers in Germany',
      angle: 'Quiet luxury materials without logo noise',
      name: `${baseName} Atelier`,
      tagline: `Tailored travel essentials designed around ${city}.`,
      taglineDe: `Durchdachte Reise-Essentials inspiriert von ${city}.`,
      heroTitle: 'Travel lighter, without compromising craft.',
      heroTitleDe: 'Leichter reisen. Ohne Kompromisse.',
      heroSubtitle: 'Structured cabin bags, organizers, and leather staples priced honestly in EUR.',
      heroSubtitleDe: 'Strukturierte Kabinentaschen, Organizer und Leder-Basics – fair in EUR kalkuliert.',
      ctaLabel: 'Explore collection',
      ctaLabelDe: 'Kollektion ansehen',
      palette: {
        bg: '#FAF9F6',
        surface: '#FFFFFF',
        ink: '#0B1F3A',
        muted: '#5B6472',
        accent: '#0B1F3A',
        accentInk: '#FFFFFF',
        border: '#E5E2DC',
      },
      typography: {
        displayFont: "'Fraunces', Georgia, serif",
        bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
        radius: '6px',
      },
      layoutStyle: 'editorial',
    },
    playful: {
      key: 'playful',
      label: 'Playful',
      audience: 'Weekend city-breakers & young European commuters',
      angle: 'Packing made effortless, colorful, and stress-free',
      name: `${baseName} Go`,
      tagline: `Pack smart. Catch the train in ${city}.`,
      taglineDe: `Clever packen. Stressfrei ab ${city} starten.`,
      heroTitle: 'Zero suitcase chaos. Ready for every weekend.',
      heroTitleDe: 'Kein Koffer-Chaos. Bereit für jedes Wochenende.',
      heroSubtitle: 'Smart compression sets, leak-proof flasks, and cable kits made for quick hops.',
      heroSubtitleDe: 'Kompressionssets, auslaufsichere Flaschen und Kabel-Kits für Kurztrips.',
      ctaLabel: 'Shop weekend kits',
      ctaLabelDe: 'Wochenend-Sets entdecken',
      palette: {
        bg: '#F0F6FF',
        surface: '#FFFFFF',
        ink: '#0F172A',
        muted: '#475569',
        accent: '#1D4ED8',
        accentInk: '#FFFFFF',
        border: '#BFDBFE',
      },
      typography: {
        displayFont: "'Plus Jakarta Sans', system-ui, sans-serif",
        bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
        radius: '20px',
      },
      layoutStyle: 'bold-cards',
    },
    minimal: {
      key: 'minimal',
      label: 'Minimal',
      audience: 'Practical minimalist travelers seeking durable everyday basics',
      angle: 'Fewer objects, clearer utility, transparent pricing',
      name: baseName,
      tagline: `Essential travel gear. Built for ${city} and beyond.`,
      taglineDe: `Essenzielle Reisebegleiter für ${city} und Europa.`,
      heroTitle: 'Every trip, packed cleanly.',
      heroTitleDe: 'Jede Reise. Aufgeräumt gepackt.',
      heroSubtitle: 'Five core travel objects. 19% VAT included. Clear EU delivery windows.',
      heroSubtitleDe: 'Fünf durchdachte Reisebegleiter. Inkl. 19 % MwSt. und klarer EU-Lieferzeit.',
      ctaLabel: 'Shop essentials',
      ctaLabelDe: 'Essentials ansehen',
      palette: {
        bg: '#FFFFFF',
        surface: '#F8FAFC',
        ink: '#0B1F3A',
        muted: '#64748B',
        accent: '#1D4ED8',
        accentInk: '#FFFFFF',
        border: '#E2E8F0',
      },
      typography: {
        displayFont: "'Fraunces', Georgia, serif",
        bodyFont: "'Plus Jakarta Sans', system-ui, sans-serif",
        radius: '12px',
      },
      layoutStyle: 'airy-grid',
    },
  };
}

function buildDraftLegal(brandName: string, city: string): LegalDrafts {
  return {
    impressumConfirmed: false,
    impressumText: `DRAFT — NOT LEGAL ADVICE. Review with a German legal professional before publishing.\n\nAngaben gemäß § 5 DDG:\n[Legal Entity / Full Name]\n[Street & Number]\n[Postal Code] ${city}, Germany\n\nKontakt:\nE-Mail: [hello@example.de]\nTelefon: [+49 ...]\n\nUmsatzsteuer-ID gemäß § 27 a UStG:\n[DE000000000 or Kleinunternehmer § 19 UStG note]\n\nMarke: ${brandName}`,
    privacyConfirmed: false,
    privacyText: `DRAFT — NOT LEGAL ADVICE.\n\nDatenschutzerklärung (DSGVO / GDPR) placeholder for ${brandName}.\n\nReplace this text with a lawyer-reviewed notice naming your exact hosting provider, payment processor, shipping carriers, cookie consent categories, and data retention schedule.`,
    termsConfirmed: false,
    termsText: `DRAFT — NOT LEGAL ADVICE.\n\nAllgemeine Geschäftsbedingungen (AGB) placeholder for ${brandName}.\n\nInclude contract conclusion steps, prices including statutory VAT (19% in Germany), shipping costs, delivery timeframes, payment methods, and warranty rights.`,
    withdrawalConfirmed: false,
    withdrawalText: `DRAFT — NOT LEGAL ADVICE.\n\nWiderrufsbelehrung (14-Day EU Right of Withdrawal):\nConsumers in the EU have 14 days to withdraw from distance contracts. Insert your verified return address, return shipping cost rule, and model withdrawal form.`,
    cookieBannerEnabled: true,
    gpsrChecked: false,
    verpackgChecked: false,
    vatRegistered: false,
  };
}

async function tryGeminiEnrichment(prompt: string, city: string, country: string): Promise<{ brandName?: string; heroTitle?: string; heroSubtitle?: string; aboutEn?: string } | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  try {
    const ai = new GoogleGenAI({ apiKey });
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: [
        'Return ONLY valid JSON with keys: brandName (1-2 words, no trademarked names), heroTitle (max 7 words), heroSubtitle (max 14 words), aboutEn (2 short honest sentences).',
        `Context: User wants an online store in ${city}, ${country} (EUR, travel accessories category).`,
        `Idea: ${prompt.slice(0, 300)}`,
        'Do not invent statistics, reviews, certifications, or fake addresses.',
      ].join('\n'),
    });
    const raw = interaction as unknown as {
      output?: Array<{ text?: string }>;
      outputs?: Array<{ text?: string }>;
      text?: string;
    };
    const parts = raw.output ?? raw.outputs ?? [];
    const text = (
      typeof raw.text === 'string' && raw.text
        ? raw.text
        : parts.map((o) => (typeof o?.text === 'string' ? o.text : '')).join('')
    ).trim();
    if (!text) return null;
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (!jsonMatch) return null;
    const parsed = JSON.parse(jsonMatch[0]) as Record<string, unknown>;
    return {
      brandName: typeof parsed.brandName === 'string' ? parsed.brandName.slice(0, 36).trim() : undefined,
      heroTitle: typeof parsed.heroTitle === 'string' ? parsed.heroTitle.slice(0, 90).trim() : undefined,
      heroSubtitle: typeof parsed.heroSubtitle === 'string' ? parsed.heroSubtitle.slice(0, 140).trim() : undefined,
      aboutEn: typeof parsed.aboutEn === 'string' ? parsed.aboutEn.slice(0, 300).trim() : undefined,
    };
  } catch (err) {
    console.warn('[commerce] Gemini enrichment skipped, using Demo generator:', err instanceof Error ? err.message : String(err));
    return null;
  }
}

export async function generateBusinessBundle(input: {
  prompt: string;
  entryMode: EntryMode;
  country?: string;
  region?: string;
  city?: string;
  preferredDirection?: BrandDirectionKey;
  existingSlugCheck?: (slug: string) => Promise<boolean>;
}): Promise<GeneratedBusinessBundle> {
  const country = (input.country || 'DE').toUpperCase();
  const region = input.region || 'Bavaria';
  const city = input.city || 'Munich';
  const prompt = input.prompt.trim() || `Affordable premium travel accessories in ${city}`;

  const gemini = await tryGeminiEnrichment(prompt, city, country);
  const aiProvider: 'gemini' | 'demo' = gemini ? 'gemini' : 'demo';

  const brandName = gemini?.brandName || extractBrandName(prompt, city);
  const directions = buildDirections(brandName, city);

  // Assign 3 genuinely distinct, prompt-matched directions from the 100-direction Brand Engine
  const picked = recommendBrandDirections({
    industry: 'travel accessories',
    category: 'travel',
    prompt,
    country,
    count: 3,
  });
  const slots: BrandDirectionKey[] = ['premium', 'playful', 'minimal'];
  picked.forEach((entry, idx) => {
    const slot = slots[idx];
    if (!slot) return;
    directions[slot] = {
      ...directions[slot],
      label: entry.name,
      audience: entry.audience,
      angle: entry.positioningAngle,
      heroTitle: entry.sampleHeadlineSuffix,
      palette: { ...entry.palette },
      typography: { ...entry.typography },
      layoutStyle: entry.layoutStyle,
      brandKit: {
        id: entry.id,
        name: entry.name,
        category: entry.category,
        categoryLabel: entry.categoryLabel,
        personality: entry.personality,
        audience: entry.audience,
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
      },
    };
  });

  if (gemini?.heroTitle) directions.minimal.heroTitle = gemini.heroTitle;
  if (gemini?.heroSubtitle) directions.minimal.heroSubtitle = gemini.heroSubtitle;

  let baseSlug = slugify(brandName);
  if (input.existingSlugCheck && (await input.existingSlugCheck(baseSlug))) {
    baseSlug = `${baseSlug}-${Math.random().toString(36).slice(2, 6)}`;
  }

  const config: StoreConfig = {
    aboutEn:
      gemini?.aboutEn ||
      `${brandName} curates a focused set of up to 10 practical travel accessories priced transparently in EUR for customers in ${city} and across Germany.`,
    aboutDe: `${brandName} bietet eine fokussierte Auswahl von bis zu 10 praktischen Reisebegleitern – transparent in EUR kalkuliert für Kundinnen und Kunden in ${city} und ganz Deutschland.`,
    contactNoteEn: 'Replace with your verified business email and response hours before launch.',
    contactNoteDe: 'Vor dem Livegang durch Ihre echte geschäftliche E-Mail-Adresse und Servicezeiten ersetzen.',
    announcementEn: 'All prices include 19% German VAT · Free preview checkout in Demo mode',
    announcementDe: 'Alle Preise inkl. 19 % MwSt. · Vorschau-Checkout im Demo-Modus',
    showAnnouncement: true,
    domainCheckNote: `Preliminary note: Check ${baseSlug}.de / ${baseSlug}.com availability and DPMA/EUIPO trademarks. This is not legal clearance.`,
    brandKit: directions[input.preferredDirection || 'minimal'].brandKit,
    trustHighlights: [
      { label: 'Prices include 19% VAT', labelDe: 'Preise inkl. 19 % MwSt.' },
      { label: '14-day EU withdrawal draft', labelDe: '14 Tage Widerrufsrecht (Entwurf)' },
      { label: 'Tracked DE/EU shipping', labelDe: 'Sendungsverfolgung DE/EU' },
    ],
    faqs: [
      {
        q: 'How long does shipping inside Germany take?',
        a: 'Typical estimated delivery is 4–8 business days once live fulfilment is connected. Confirm exact lead times after sampling your supplier.',
        qDe: 'Wie lange dauert der Versand innerhalb Deutschlands?',
        aDe: 'Die geschätzte Lieferzeit beträgt 4–8 Werktage. Bitte prüfen Sie reale Lieferzeiten nach der Musterbestellung.',
      },
      {
        q: 'Are prices inclusive of VAT?',
        a: 'Yes. All consumer prices displayed on the storefront include 19% German VAT.',
        qDe: 'Sind die Preise inklusive Mehrwertsteuer?',
        aDe: 'Ja. Alle angezeigten Endpreise enthalten 19 % deutsche Mehrwertsteuer.',
      },
      {
        q: 'Is this checkout live?',
        a: 'Storefronts stay in Demo mode until the seller completes the DE/EU launch readiness checklist and connects a live payment provider.',
        qDe: 'Ist der Checkout bereits live?',
        aDe: 'Bis zur Freigabe der Checkliste und Anbindung eines Zahlungsanbieters läuft der Checkout im Demo-Modus.',
      },
    ],
  };

  const seo: StoreSeo = {
    titleEn: `${brandName} — Travel Accessories in ${city}, Germany`,
    descriptionEn: `Minimal cabin bags, packing cubes, tech organizers, and RFID wallets priced in EUR with clear shipping across Germany.`,
    titleDe: `${brandName} — Reisezubehör für ${city} & Deutschland`,
    descriptionDe: `Kompakte Weekender, Kompressions-Packwürfel, Tech-Organizer und RFID-Geldbörsen – inkl. 19 % MwSt. in EUR.`,
    keywords: ['travel accessories germany', `${city.toLowerCase()} travel gear`, 'packing cubes eur', 'cabin bag'],
  };

  const identity: StoreIdentity = {
    legalName: '',
    ownerName: '',
    address: '',
    email: '',
    phone: '',
    vatId: '',
    registerNumber: '',
    shippingCarrier: 'DHL Paket (Manual)',
    shippingFlatEur: 4.9,
    freeShippingAboveEur: 65,
    deliveryWindow: '4–8 business days (DE)',
  };

  return {
    brandName,
    tagline: directions[input.preferredDirection || 'minimal'].tagline,
    slug: baseSlug,
    aiProvider,
    directions,
    config,
    seo,
    legalDrafts: buildDraftLegal(brandName, city),
    identity,
    products: TRAVEL_CATALOG_SEEDS,
  };
}

/**
 * Applies a plain-English (or German) store edit command to a business configuration.
 * Never executes arbitrary code — strictly updates approved schema fields.
 */
export function applyPlainEnglishCommand(
  biz: CommerceBusiness,
  command: string,
): {
  summary: string;
  patch: Partial<Pick<CommerceBusiness, 'brand_name' | 'tagline' | 'active_direction' | 'active_locale' | 'directions_json' | 'config_json'>>;
} {
  const cmd = command.trim();
  const lower = cmd.toLowerCase();
  const nextDirs = structuredClone(biz.directions_json);
  const nextConfig = structuredClone(biz.config_json);
  let activeDirection = biz.active_direction;
  let activeLocale = biz.active_locale;
  let brandName = biz.brand_name;
  let tagline = biz.tagline;
  const notes: string[] = [];

  if (lower.includes('premium') || lower.includes('luxury') || lower.includes('luxus') || lower.includes('editorial')) {
    activeDirection = 'premium';
    notes.push('Switched brand direction to Premium');
  } else if (lower.includes('playful') || lower.includes('bold') || lower.includes('friendly') || lower.includes('verspielt')) {
    activeDirection = 'playful';
    notes.push('Switched brand direction to Playful');
  } else if (lower.includes('minimal') || lower.includes('clean') || lower.includes('schlicht')) {
    activeDirection = 'minimal';
    notes.push('Switched brand direction to Minimal');
  }

  if (lower.includes('german') || lower.includes('deutsch') || lower.includes(' de ')) {
    activeLocale = 'de';
    notes.push('Switched storefront language to German (DE)');
  } else if (lower.includes('english') || lower.includes('englisch')) {
    activeLocale = 'en';
    notes.push('Switched storefront language to English (EN)');
  }

  if (lower.includes('hide announcement') || lower.includes('remove banner')) {
    nextConfig.showAnnouncement = false;
    notes.push('Hid the top announcement bar');
  } else if (lower.includes('show announcement') || lower.includes('add banner')) {
    nextConfig.showAnnouncement = true;
    notes.push('Enabled the top announcement bar');
  }

  const renameMatch = cmd.match(/(?:rename (?:brand|store) to|call it)\s+["']?([A-Za-z0-9ÄÖÜäöüß&\-\s]{2,32})["']?/i);
  if (renameMatch) {
    brandName = renameMatch[1].trim();
    for (const k of ['premium', 'playful', 'minimal'] as BrandDirectionKey[]) {
      nextDirs[k].name = k === 'premium' ? `${brandName} Atelier` : k === 'playful' ? `${brandName} Go` : brandName;
    }
    notes.push(`Renamed brand to "${brandName}"`);
  }

  const headlineMatch = cmd.match(/(?:headline|title)\s+(?:to|:)\s+["']?([^"'\n]{4,90})["']?/i);
  if (headlineMatch) {
    const newTitle = headlineMatch[1].trim();
    if (activeLocale === 'de') {
      nextDirs[activeDirection].heroTitleDe = newTitle;
    } else {
      nextDirs[activeDirection].heroTitle = newTitle;
    }
    notes.push(`Updated ${activeDirection} hero headline to "${newTitle}"`);
  }

  if (lower.includes('darker') || lower.includes('navy')) {
    nextConfig.customColors = { ...(nextConfig.customColors || {}), accent: '#0B1F3A', accentInk: '#FFFFFF' };
    notes.push('Updated accent color to Deep Navy (#0B1F3A)');
  } else if (lower.includes('blue') || lower.includes('blau')) {
    nextConfig.customColors = { ...(nextConfig.customColors || {}), accent: '#1D4ED8', accentInk: '#FFFFFF' };
    notes.push('Updated accent color to Vivid Blue (#1D4ED8)');
  }

  if (notes.length === 0) {
    // Sensible safe update: tighten tagline without destroying content.
    tagline = cmd.length <= 90 ? cmd : `${cmd.slice(0, 87)}...`;
    if (activeLocale === 'de') nextDirs[activeDirection].heroSubtitleDe = tagline;
    else nextDirs[activeDirection].heroSubtitle = tagline;
    notes.push(`Applied copy update to ${activeDirection} subtitle`);
  }

  return {
    summary: notes.join(' · '),
    patch: {
      brand_name: brandName,
      tagline,
      active_direction: activeDirection,
      active_locale: activeLocale,
      directions_json: nextDirs,
      config_json: nextConfig,
    },
  };
}
