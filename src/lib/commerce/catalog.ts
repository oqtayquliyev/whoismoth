/* Scalable hierarchical Industry & Niche Catalogue (Master Prompt 03 — all 50 broad sectors)
   Honest labeling: taxonomy & illustrative niche seeds are labeled 'AI hypothesis' / 'Estimated'
   and never invent verified external search volume or live sales figures. */

export type DataBasis = 'Verified' | 'Estimated' | 'AI hypothesis' | 'Insufficient data';

export interface SubCategory {
  name: string;
  niches: string[];
}

export interface IndustrySector {
  id: string;
  name: string;
  group: 'Home & Lifestyle' | 'Tech & Work' | 'Mobility & Outdoor' | 'Care & Wellness' | 'Commerce & Craft';
  subcategories: SubCategory[];
  supplierAccess: 'Wide' | 'Moderate' | 'Specialized';
  seasonality: string;
  basis: DataBasis;
}

export const INDUSTRY_CATALOG: IndustrySector[] = [
  { id: 'home-living', name: 'Home and living', group: 'Home & Lifestyle', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Home organization', niches: ['Foldable shoe storage for small apartments', 'Under-bed fabric bins', 'Vertical closet dividers'] }, { name: 'Lighting', niches: ['Rechargeable reading clip lamps', 'Warm bedside ambient bars'] }] },
  { id: 'kitchen-dining', name: 'Kitchen and dining', group: 'Home & Lifestyle', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'Estimated', subcategories: [{ name: 'Food storage', niches: ['Reusable spice storage systems for small kitchens', 'Vacuum glass meal jars', 'Freezer cube trays'] }, { name: 'Coffee accessories', niches: ['Precision dosing funnels', 'Compact pour-over travel drippers'] }] },
  { id: 'bathroom', name: 'Bathroom', group: 'Home & Lifestyle', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Shower storage', niches: ['Drain-through corner trays', 'Refillable matte pump bottles'] }] },
  { id: 'gardening', name: 'Gardening', group: 'Home & Lifestyle', supplierAccess: 'Wide', seasonality: 'Peak Mar–Jun', basis: 'Estimated', subcategories: [{ name: 'Indoor plants', niches: ['Adjustable plant support clips for indoor gardeners', 'Self-watering ceramic stakes', 'Foldable potting mats'] }] },
  { id: 'outdoor-living', name: 'Outdoor living', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Peak Apr–Sep', basis: 'AI hypothesis', subcategories: [{ name: 'Balcony & patio', niches: ['Clamp-on balcony tables', 'Windproof tablecloth weights'] }] },
  { id: 'travel', name: 'Travel', group: 'Mobility & Outdoor', supplierAccess: 'Wide', seasonality: 'Peak May–Aug', basis: 'Estimated', subcategories: [{ name: 'Packing systems', niches: ['Compression packing cubes for frequent rail commuters', 'Flat garment folders', 'Leakproof toiletry bottles'] }] },
  { id: 'tourism', name: 'Tourism', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Seasonal', basis: 'Insufficient data', subcategories: [{ name: 'Day-trip essentials', niches: ['Foldable sling packs', 'Weatherproof map sleeves'] }] },
  { id: 'pet-supplies', name: 'Pet supplies', group: 'Care & Wellness', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'Estimated', subcategories: [{ name: 'Travel & feeding', niches: ['Compact pet travel water dispensers', 'Slow-feed ceramic bowls', 'Washable car seat barriers'] }] },
  { id: 'automotive', name: 'Automotive', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Cabin organization', niches: ['Magnetic storage accessories for camper vans', 'Headrest coat hooks', 'Vent-free phone mounts'] }] },
  { id: 'electronics-acc', name: 'Electronics accessories', group: 'Tech & Work', supplierAccess: 'Wide', seasonality: 'Peak Nov–Dec', basis: 'Estimated', subcategories: [{ name: 'Power & cables', niches: ['Braided right-angle charging cords', 'Hard-shell adapter cases'] }] },
  { id: 'computers', name: 'Computers', group: 'Tech & Work', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Ergonomics', niches: ['Low-profile laptop risers', 'Felt desk mats with cable pass-through'] }] },
  { id: 'gaming-acc', name: 'Gaming accessories', group: 'Tech & Work', supplierAccess: 'Moderate', seasonality: 'Peak Oct–Dec', basis: 'AI hypothesis', subcategories: [{ name: 'Controller & setup', niches: ['Wall-mounted headset stands', 'Dust-proof console sleeves'] }] },
  { id: 'mobile-acc', name: 'Mobile accessories', group: 'Tech & Work', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Mounts & protection', niches: ['Slim magnetic card wallets', 'Waterproof dry pouches'] }] },
  { id: 'fashion', name: 'Fashion', group: 'Care & Wellness', supplierAccess: 'Wide', seasonality: 'Seasonal', basis: 'AI hypothesis', subcategories: [{ name: 'Everyday accessories', niches: ['Structured canvas totes', 'Packable rain bucket hats'] }] },
  { id: 'jewelry', name: 'Jewelry', group: 'Care & Wellness', supplierAccess: 'Moderate', seasonality: 'Peak Feb & Dec', basis: 'AI hypothesis', subcategories: [{ name: 'Storage & care', niches: ['Anti-tarnish travel jewelry rolls', 'Compact ring display dishes'] }] },
  { id: 'beauty', name: 'Beauty', group: 'Care & Wellness', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Vanity tools', niches: ['Silicone brush drying mats', 'Refillable compact atomizers'] }] },
  { id: 'personal-care', name: 'Personal care', group: 'Care & Wellness', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'Estimated', subcategories: [{ name: 'Daily routines', niches: ['Contoured sleep masks', 'Travel razor hard cases'] }] },
  { id: 'fitness', name: 'Fitness', group: 'Care & Wellness', supplierAccess: 'Wide', seasonality: 'Peak Jan–Mar', basis: 'AI hypothesis', subcategories: [{ name: 'Home workout', niches: ['Fabric resistance band kits', 'Compact cork massage balls'] }] },
  { id: 'sports', name: 'Sports', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Seasonal', basis: 'AI hypothesis', subcategories: [{ name: 'Court & field', niches: ['Ventilated shoe bags', 'Quick-dry grip towels'] }] },
  { id: 'outdoor-rec', name: 'Outdoor recreation', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Peak Apr–Sep', basis: 'AI hypothesis', subcategories: [{ name: 'Marine & trail', niches: ['Waterproof document sleeves for boat owners', 'Carabiner gear loops'] }] },
  { id: 'baby-products', name: 'Baby products', group: 'Care & Wellness', supplierAccess: 'Specialized', seasonality: 'Year-round', basis: 'Insufficient data', subcategories: [{ name: 'Stroller gear', niches: ['Clip-on stroller organizers', 'Washable changing clutches'] }] },
  { id: 'parenting', name: 'Parenting', group: 'Care & Wellness', supplierAccess: 'Moderate', seasonality: 'Peak Aug–Sep', basis: 'AI hypothesis', subcategories: [{ name: 'Daily carry', niches: ['Insulated snack pods', 'Car backseat kick organizers'] }] },
  { id: 'education', name: 'Education', group: 'Tech & Work', supplierAccess: 'Moderate', seasonality: 'Peak Aug–Sep', basis: 'AI hypothesis', subcategories: [{ name: 'Study tools', niches: ['Minimal desk timers', 'Foldable textbook stands'] }] },
  { id: 'office', name: 'Office', group: 'Tech & Work', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'Estimated', subcategories: [{ name: 'Cable management', niches: ['Modular cable organizers for standing desks', 'Clamp power strip trays'] }] },
  { id: 'desk-acc', name: 'Desk accessories', group: 'Tech & Work', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'Estimated', subcategories: [{ name: 'Desktop order', niches: ['Walnut pen trays', 'Monitor light bar clips'] }] },
  { id: 'stationery', name: 'Stationery', group: 'Commerce & Craft', supplierAccess: 'Wide', seasonality: 'Peak Aug–Sep', basis: 'AI hypothesis', subcategories: [{ name: 'Notebooks & planning', niches: ['Lay-flat dot grid notebooks', 'Brass page markers'] }] },
  { id: 'crafts', name: 'Crafts', group: 'Commerce & Craft', supplierAccess: 'Moderate', seasonality: 'Peak Oct–Dec', basis: 'AI hypothesis', subcategories: [{ name: 'Sewing & fiber', niches: ['Ergonomic accessories for sewing enthusiasts', 'Magnetic pin bowls'] }] },
  { id: 'hobbies', name: 'Hobbies', group: 'Commerce & Craft', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Model & tabletop', niches: ['Modular paint bottle racks', 'Compact dice rolling trays'] }] },
  { id: 'photography', name: 'Photography', group: 'Tech & Work', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'Estimated', subcategories: [{ name: 'Camera carry', niches: ['Specialized camera strap organizers', 'Memory card hard cases'] }] },
  { id: 'music-acc', name: 'Music accessories', group: 'Commerce & Craft', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Instrument care', niches: ['Clip-on cable tidies for stands', 'Felt guitar wall hangers'] }] },
  { id: 'home-improvement', name: 'Home improvement', group: 'Home & Lifestyle', supplierAccess: 'Moderate', seasonality: 'Peak Mar–Sep', basis: 'AI hypothesis', subcategories: [{ name: 'Fixtures & care', niches: ['No-drill adhesive towel bars', 'Silicone furniture floor pads'] }] },
  { id: 'diy', name: 'DIY', group: 'Home & Lifestyle', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Tool storage', niches: ['Magnetic wristband screw holders', 'Roll-up canvas tool wraps'] }] },
  { id: 'professional-eq', name: 'Professional equipment', group: 'Tech & Work', supplierAccess: 'Specialized', seasonality: 'Year-round', basis: 'Insufficient data', subcategories: [{ name: 'Field cases', niches: ['Divided padded instrument bags'] }] },
  { id: 'restaurant-supplies', name: 'Restaurant supplies', group: 'Commerce & Craft', supplierAccess: 'Specialized', seasonality: 'Year-round', basis: 'Insufficient data', subcategories: [{ name: 'Table service', niches: ['Minimal bill presenters', 'Apron tool pockets'] }] },
  { id: 'hospitality', name: 'Hospitality', group: 'Commerce & Craft', supplierAccess: 'Specialized', seasonality: 'Seasonal', basis: 'Insufficient data', subcategories: [{ name: 'Guest rooms', niches: ['In-room luggage rack straps', 'Refillable soap caddies'] }] },
  { id: 'agriculture', name: 'Agriculture', group: 'Mobility & Outdoor', supplierAccess: 'Specialized', seasonality: 'Seasonal', basis: 'Insufficient data', subcategories: [{ name: 'Smallholder gear', niches: ['Heavy-duty harvesting aprons'] }] },
  { id: 'construction-acc', name: 'Construction accessories', group: 'Tech & Work', supplierAccess: 'Specialized', seasonality: 'Peak Apr–Oct', basis: 'Insufficient data', subcategories: [{ name: 'Site carry', niches: ['Reinforced pencil holsters', 'Compact tape measure clips'] }] },
  { id: 'industrial-supplies', name: 'Industrial supplies', group: 'Tech & Work', supplierAccess: 'Specialized', seasonality: 'Year-round', basis: 'Insufficient data', subcategories: [{ name: 'Bench order', niches: ['Color-coded hardware bins'] }] },
  { id: 'auto-maintenance', name: 'Automotive maintenance', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Peak Apr–Oct', basis: 'AI hypothesis', subcategories: [{ name: 'Detailing', niches: ['Edgeless microfiber wheel cloths', 'Foldable wash buckets'] }] },
  { id: 'cycling', name: 'Cycling', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Peak Apr–Sep', basis: 'Estimated', subcategories: [{ name: 'Commuter gear', niches: ['Slim top-tube frame pouches', 'Reflective trouser ankle straps'] }] },
  { id: 'camping', name: 'Camping', group: 'Mobility & Outdoor', supplierAccess: 'Wide', seasonality: 'Peak May–Sep', basis: 'AI hypothesis', subcategories: [{ name: 'Camp kitchen', niches: ['Ultralight titanium spork sets', 'Collapsible silicone kettles'] }] },
  { id: 'fishing', name: 'Fishing', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Peak Apr–Sep', basis: 'AI hypothesis', subcategories: [{ name: 'Tackle order', niches: ['Watertight lure divider boxes', 'Retractable line snippers'] }] },
  { id: 'hunting-eq', name: 'Hunting equipment', group: 'Mobility & Outdoor', supplierAccess: 'Specialized', seasonality: 'Peak Sep–Dec', basis: 'Insufficient data', subcategories: [{ name: 'Optics care', niches: ['Weather-sealed lens sleeves'] }] },
  { id: 'sustainable-alt', name: 'Sustainable alternatives', group: 'Home & Lifestyle', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'Estimated', subcategories: [{ name: 'Reusable swaps', niches: ['Beeswax food wrap rolls', 'Washable produce mesh bags'] }] },
  { id: 'food-pantry', name: 'Food and pantry', group: 'Home & Lifestyle', supplierAccess: 'Specialized', seasonality: 'Year-round', basis: 'Insufficient data', subcategories: [{ name: 'Pantry helpers', niches: ['Labelled airtight cereal canisters'] }] },
  { id: 'specialty-drinks', name: 'Specialty drinks', group: 'Home & Lifestyle', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Tea & matcha', niches: ['Travel matcha whisk sleeves', 'Infuser double-wall tumblers'] }] },
  { id: 'storage-org', name: 'Storage and organization', group: 'Home & Lifestyle', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'Estimated', subcategories: [{ name: 'Small spaces', niches: ['Over-door slim rack trays', 'Stackable drawer separators'] }] },
  { id: 'cleaning-products', name: 'Cleaning products', group: 'Home & Lifestyle', supplierAccess: 'Wide', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Surface care', niches: ['Crevice window track brushes', 'Refillable spray bottles'] }] },
  { id: 'safety-acc', name: 'Safety accessories', group: 'Mobility & Outdoor', supplierAccess: 'Moderate', seasonality: 'Year-round', basis: 'AI hypothesis', subcategories: [{ name: 'Night visibility', niches: ['Rechargeable backpack light clips', 'Reflective dog leash bands'] }] },
  { id: 'gifts-collectibles', name: 'Gifts and collectibles', group: 'Commerce & Craft', supplierAccess: 'Wide', seasonality: 'Peak Nov–Dec', basis: 'AI hypothesis', subcategories: [{ name: 'Display & packaging', niches: ['Acrylic pin display cases', 'Reusable linen gift wraps'] }] },
];

export const NATURAL_SEARCH_CHIPS = [
  'Low competition pet care',
  'Standing desk cable gear',
  'Rail commuter packing cubes',
  'Indoor plant clips',
  'Waterproof boat sleeves',
  'Small kitchen storage',
];

export interface SupplierSourceRow {
  platform: string;
  region: string;
  model: string;
  moq: string;
  delivery: string;
  privateLabel: string;
}

export const SUPPLIER_COMPARISON: SupplierSourceRow[] = [
  { platform: 'CJdropshipping', region: 'Global / EU / US hubs', model: 'Dropship & 3PL', moq: '1 unit', delivery: '5–12 days (warehouse)', privateLabel: 'Yes' },
  { platform: 'AliExpress via DSers', region: 'China / Regional', model: 'Dropship', moq: '1 unit', delivery: '7–20 days', privateLabel: 'Limited' },
  { platform: 'Alibaba', region: 'Global OEM', model: 'Wholesale', moq: '50–500 units', delivery: '14–35 days', privateLabel: 'Yes' },
  { platform: 'Faire / Local Wholesalers', region: 'EU / US / UK', model: 'Wholesale', moq: '6–24 units', delivery: '2–7 days', privateLabel: 'Varies' },
  { platform: 'Direct Brand Sample', region: 'Local market', model: 'Direct', moq: '1–5 samples', delivery: '3–10 days', privateLabel: 'Yes' },
];
