import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, nowIso } from '@/lib/db.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { ensureIntelTables } from '@/lib/commerce/intelSchema.ts';
import { getBusinessForOwner } from '@/lib/commerce/store.ts';
import {
  BRAND_CATEGORIES,
  BRAND_TAXONOMY,
  recommendBrandDirections,
  type BrandModifier,
} from '@/lib/commerce/brandEngine.ts';

export const dynamic = 'force-dynamic';

const VALID_MODIFIERS = new Set<BrandModifier>([
  'default',
  'more_premium',
  'more_playful',
  'more_technical',
  'more_editorial',
  'change_audience',
  'change_personality',
  'generate_more',
]);

export async function GET(req: NextRequest) {
  const category = req.nextUrl.searchParams.get('category') || 'ALL';
  const list = category === 'ALL' ? BRAND_TAXONOMY : BRAND_TAXONOMY.filter((d) => d.category === category);
  return NextResponse.json({
    total: BRAND_TAXONOMY.length,
    categories: BRAND_CATEGORIES,
    directions: list,
  });
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const owner = await getOwnerContext();
  const businessId = typeof body.businessId === 'string' ? body.businessId : '';
  const modifierRaw = typeof body.modifier === 'string' ? body.modifier : 'default';
  const modifier: BrandModifier = VALID_MODIFIERS.has(modifierRaw as BrandModifier)
    ? (modifierRaw as BrandModifier)
    : 'default';

  let industry = typeof body.industry === 'string' ? body.industry : '';
  let category = typeof body.category === 'string' ? body.category : '';
  let prompt = typeof body.prompt === 'string' ? body.prompt : '';
  let audience = typeof body.audience === 'string' ? body.audience : '';
  let country = typeof body.country === 'string' ? body.country : 'DE';
  let bizName = 'Your Brand';
  let verifiedBusinessId = '';

  if (businessId) {
    const biz = await getBusinessForOwner(businessId, owner);
    if (!biz) {
      return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
    }
    verifiedBusinessId = biz.id;
    bizName = biz.brand_name;
    category = category || biz.category;
    prompt = prompt || biz.prompt;
    country = country || biz.market_country;
    industry = industry || biz.category;
  }

  const excludeIds = Array.isArray(body.excludeIds)
    ? body.excludeIds.filter((x): x is string => typeof x === 'string').slice(0, 80)
    : [];
  const count = Math.max(1, Math.min(12, Number(body.count) || 3));
  const seed = Number(body.seed) || Math.floor(Math.random() * 100);

  const recommended = recommendBrandDirections({
    industry,
    category,
    prompt,
    audience,
    country,
    modifier,
    excludeIds,
    count,
    seed,
  });

  if (verifiedBusinessId) {
    const db = await getDb();
    await ensureIntelTables(db);
    const now = nowIso();
    for (const d of recommended) {
      const id = `bk_${crypto.randomBytes(6).toString('hex')}`;
      await db.run(
        `INSERT INTO wm_brand_kits (id, business_id, direction_id, category_code, brand_name, kit_json, applied, created_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
        [id, verifiedBusinessId, d.id, d.category, bizName, JSON.stringify(d), now],
      );
    }
  }

  return NextResponse.json({
    modifier,
    totalTaxonomySize: BRAND_TAXONOMY.length,
    categories: BRAND_CATEGORIES,
    directions: recommended,
  });
}
