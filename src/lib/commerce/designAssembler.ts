// Intelligent Design Assembly Engine (server-only).
// Deterministically selects coordinated, brand-matched components from the 400-variant
// hidden library while avoiding repetition across generated stores.
import crypto from 'node:crypto';
import type { Db } from '../db.ts';
import { nowIso } from '../db.ts';
import { ensureIntelTables } from './intelSchema.ts';
import {
  getManagedComponentLibrary,
  type BrandStyleTag,
  type ComponentFamily,
  type ManagedComponentRecord,
} from './componentLibrary.ts';
import type { AssembledDesignRecipe, BrandKitSpec } from './types.ts';

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(a: number): () => number {
  let t = a >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

function inferStyleTags(input: {
  prompt?: string;
  category?: string;
  brandKit?: BrandKitSpec;
}): BrandStyleTag[] {
  const hay = `${input.prompt || ''} ${input.category || ''} ${input.brandKit?.personality || ''} ${input.brandKit?.categoryLabel || ''}`.toLowerCase();
  const tags = new Set<BrandStyleTag>();
  if (/luxur|atelier|heritage|silk|leather|cashmere|fine/.test(hay)) tags.add('luxury');
  if (/minimal|quiet|nordic|clean|scandi|calm|mono/.test(hay)) tags.add('minimal');
  if (/editorial|magazine|journal|gallery|art|ceramic|book/.test(hay)) tags.add('editorial');
  if (/playful|fun|kid|pet|dog|cat|candy|gift|bright|pop/.test(hay)) tags.add('playful');
  if (/tech|gear|gadget|electronic|cable|audio|spec|hardware|smart/.test(hay)) tags.add('technical');
  if (/organic|botan|plant|garden|eco|linen|natural/.test(hay)) tags.add('organic');
  if (/wellness|skin|spa|beauty|serum|care|tea/.test(hay)) tags.add('wellness');
  if (/industrial|workshop|tool|utility|modular|steel/.test(hay)) tags.add('industrial');
  if (/street|urban|skate|bold|drop|poster/.test(hay)) tags.add('street');
  if (/dark|noir|midnight|obsidian|cyber|night/.test(hay)) tags.add('dark');
  if (/classic|timeless|tailor|vintage/.test(hay)) tags.add('classic');
  if (tags.size === 0) {
    tags.add('minimal');
    tags.add('editorial');
  }
  return Array.from(tags);
}

function pickWeighted(
  pool: ManagedComponentRecord[],
  targetTags: BrandStyleTag[],
  rng: () => number,
  avoidKeys: Set<string> = new Set(),
): ManagedComponentRecord {
  const enabled = pool.filter((c) => c.enabled);
  const candidates = enabled.length > 0 ? enabled : pool;

  const scored = candidates.map((c) => {
    const overlap = c.brandStyles.filter((t) => targetTags.includes(t)).length;
    const tagBoost = overlap > 0 ? 1 + overlap * 1.4 : 0.45;
    const repeatPenalty = avoidKeys.has(c.structureKey) || avoidKeys.has(c.id) ? 0.3 : 1;
    const w = Math.max(1, c.weight * tagBoost * repeatPenalty * (c.perfScore / 95));
    return { c, w };
  });

  const total = scored.reduce((s, x) => s + x.w, 0);
  let draw = rng() * total;
  for (const item of scored) {
    draw -= item.w;
    if (draw <= 0) return item.c;
  }
  return scored[0].c;
}

const SECTION_ORDERS: AssembledDesignRecipe['sectionOrder'][] = [
  ['hero', 'trust', 'collection', 'story', 'faq', 'footer'],
  ['hero', 'collection', 'story', 'trust', 'faq', 'footer'],
  ['hero', 'story', 'collection', 'specs', 'faq', 'footer'],
  ['hero', 'trust', 'collection', 'specs', 'story', 'faq', 'footer'],
];

export async function assembleUniqueStoreDesign(
  db: Db,
  input: {
    businessId: string;
    prompt?: string;
    category?: string;
    brandKit?: BrandKitSpec;
    seed?: string;
    previousRecipe?: AssembledDesignRecipe;
    regenerateSection?: 'hero' | 'header' | 'collection' | 'story' | 'footer' | 'button' | 'all';
  },
): Promise<AssembledDesignRecipe> {
  await ensureIntelTables(db);
  const seed = input.seed || `${input.businessId}:${Date.now()}`;
  const rng = mulberry32(hashSeed(seed));
  const tags = inferStyleTags(input);

  const all = await getManagedComponentLibrary(db);
  const byFamily = (f: ComponentFamily) => all.filter((c) => c.family === f);

  // Pull last 12 signature hashes to avoid repeating identical hero+card+nav combos
  const recent = await db.all<{ recipe_json: string }>(
    'SELECT recipe_json FROM wm_assembled_designs ORDER BY created_at DESC LIMIT 12',
  );
  const avoidKeys = new Set<string>();
  for (const r of recent) {
    try {
      const rec = JSON.parse(r.recipe_json) as Partial<AssembledDesignRecipe>;
      if (rec.buttonStyleKey) avoidKeys.add(rec.buttonStyleKey);
      if (rec.heroComposition) avoidKeys.add(rec.heroComposition);
    } catch {
      // ignore
    }
  }

  const prev = input.previousRecipe;
  const target = input.regenerateSection || 'all';

  const pickBtn = () => pickWeighted(byFamily('buttons'), tags, rng, target === 'button' && prev ? new Set([prev.buttonStyleKey]) : avoidKeys);
  const pickNav = () => pickWeighted(byFamily('navigation'), tags, rng, target === 'header' && prev ? new Set([prev.navLayout]) : avoidKeys);
  const pickHero = () => pickWeighted(byFamily('hero'), tags, rng, target === 'hero' && prev ? new Set([prev.heroComposition]) : avoidKeys);
  const pickCard = () => pickWeighted(byFamily('cards'), tags, rng, target === 'collection' && prev ? new Set([prev.cardVariant]) : avoidKeys);
  const pickGallery = () => pickWeighted(byFamily('galleries'), tags, rng, target === 'collection' && prev ? new Set([prev.galleryStyle]) : avoidKeys);
  const pickFooter = () => pickWeighted(byFamily('footers'), tags, rng, target === 'footer' && prev ? new Set([prev.footerStyle]) : avoidKeys);
  const pickAnim = () => pickWeighted(byFamily('animations'), tags, rng);

  const btn = target === 'all' || target === 'button' || !prev ? pickBtn() : null;
  const nav = target === 'all' || target === 'header' || !prev ? pickNav() : null;
  const hero = target === 'all' || target === 'hero' || !prev ? pickHero() : null;
  const card = target === 'all' || target === 'collection' || !prev ? pickCard() : null;
  const gallery = target === 'all' || target === 'collection' || !prev ? pickGallery() : null;
  const footer = target === 'all' || target === 'footer' || !prev ? pickFooter() : null;
  const anim = target === 'all' || !prev ? pickAnim() : null;

  const order =
    target === 'story' || target === 'all' || !prev
      ? SECTION_ORDERS[Math.floor(rng() * SECTION_ORDERS.length)]
      : prev.sectionOrder;

  const recipe: AssembledDesignRecipe = {
    seed,
    version: (prev?.version || 0) + 1,
    buttonStyleKey: btn?.id || prev?.buttonStyleKey || 'BTN-07',
    buttonShape: btn?.recipePatch.buttonShape || prev?.buttonShape || 'pill',
    buttonEffect: btn?.recipePatch.buttonEffect || prev?.buttonEffect || 'floating-arrow',
    navLayout: nav?.recipePatch.navLayout || prev?.navLayout || 'clean-row',
    heroComposition: hero?.recipePatch.heroComposition || prev?.heroComposition || 'split',
    cardVariant: card?.recipePatch.cardVariant || prev?.cardVariant || 'borderless',
    galleryStyle: gallery?.recipePatch.galleryStyle || prev?.galleryStyle || 'grid',
    footerStyle: footer?.recipePatch.footerStyle || prev?.footerStyle || 'columns',
    motionProfile: anim?.recipePatch.motionProfile || prev?.motionProfile || 'calm',
    sectionOrder: order,
    assembledAt: nowIso(),
  };

  const signature = `${recipe.heroComposition}|${recipe.navLayout}|${recipe.cardVariant}|${recipe.buttonStyleKey}|${recipe.footerStyle}`;
  const signatureHash = crypto.createHash('sha256').update(signature).digest('hex').slice(0, 16);

  await db.run(
    `INSERT INTO wm_assembled_designs (id, business_id, seed, signature_hash, recipe_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      `dsn_${crypto.randomBytes(6).toString('hex')}`,
      input.businessId,
      seed.slice(0, 120),
      signatureHash,
      JSON.stringify(recipe),
      recipe.assembledAt,
    ],
  );

  return recipe;
}
