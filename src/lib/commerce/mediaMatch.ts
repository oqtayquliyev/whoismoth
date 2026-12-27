// Client-safe product media matcher using ONLY authorized local preview assets in /public/images/.
// Never fabricates supplier photography or scrapes third-party URLs.

export interface MatchedMedia {
  url: string;
  alt: string;
  source: string;
  rights: string;
  isAi: boolean;
}

const LOCAL_PREVIEW_MEDIA: { keywords: string[]; media: MatchedMedia }[] = [
  {
    keywords: ['weekender', 'duffel', 'carry-on', 'bag', 'luggage', 'backpack', 'tote', 'cabin'],
    media: {
      url: '/images/travel_weekender_bag.jpg',
      alt: 'Weekender travel bag preview',
      source: 'Whoismoth local catalog preview',
      rights: 'Local preview asset',
      isAi: false,
    },
  },
  {
    keywords: ['packing', 'cube', 'compression', 'organizer set', 'wardrobe', 'garment', 'closet', 'storage'],
    media: {
      url: '/images/travel_packing_cubes.jpg',
      alt: 'Compression packing cubes preview',
      source: 'Whoismoth local catalog preview',
      rights: 'Local preview asset',
      isAi: false,
    },
  },
  {
    keywords: ['tech', 'cable', 'charger', 'adapter', 'electronics', 'cord', 'desk', 'commuter'],
    media: {
      url: '/images/travel_tech_organizer.jpg',
      alt: 'Tech cable organizer pouch preview',
      source: 'Whoismoth local catalog preview',
      rights: 'Local preview asset',
      isAi: false,
    },
  },
  {
    keywords: ['wallet', 'rfid', 'passport', 'card', 'sleeve', 'document', 'slim', 'leather', 'pouch'],
    media: {
      url: '/images/travel_rfid_wallet.jpg',
      alt: 'RFID slim travel wallet preview',
      source: 'Whoismoth local catalog preview',
      rights: 'Local preview asset',
      isAi: false,
    },
  },
  {
    keywords: ['bottle', 'flask', 'water', 'insulated', 'thermos', 'hydration', 'tumbler', 'outdoor', 'coffee'],
    media: {
      url: '/images/travel_insulated_bottle.jpg',
      alt: 'Insulated travel bottle preview',
      source: 'Whoismoth local catalog preview',
      rights: 'Local preview asset',
      isAi: false,
    },
  },
];

export function matchProductMedia(queryText: string): MatchedMedia | null {
  const q = queryText.toLowerCase();
  for (const entry of LOCAL_PREVIEW_MEDIA) {
    if (entry.keywords.some((kw) => q.includes(kw))) {
      return entry.media;
    }
  }
  return null;
}

export function matchAllProductMedia(queryText: string): MatchedMedia[] {
  const q = queryText.toLowerCase();
  return LOCAL_PREVIEW_MEDIA.filter((entry) => entry.keywords.some((kw) => q.includes(kw))).map((e) => e.media);
}
