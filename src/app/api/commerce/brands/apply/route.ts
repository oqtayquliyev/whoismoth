import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, nowIso } from '@/lib/db.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { ensureIntelTables } from '@/lib/commerce/intelSchema.ts';
import { getBusinessForOwner, updateBusiness } from '@/lib/commerce/store.ts';
import { buildDirectionFromTaxonomy, getBrandDirectionById } from '@/lib/commerce/brandEngine.ts';
import type { BrandDirectionKey } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const businessId = typeof body.businessId === 'string' ? body.businessId : '';
  const directionId = typeof body.directionId === 'string' ? body.directionId : '';

  if (!businessId || !directionId) {
    return NextResponse.json({ error: 'businessId and directionId are required.' }, { status: 400 });
  }

  const owner = await getOwnerContext();
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) {
    return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  }

  const entry = getBrandDirectionById(directionId);
  if (!entry) {
    return NextResponse.json({ error: 'Brand direction not found in library.' }, { status: 404 });
  }

  const slot: BrandDirectionKey =
    body.slot === 'premium' || body.slot === 'playful' || body.slot === 'minimal'
      ? body.slot
      : biz.active_direction || 'minimal';

  const audience = typeof body.audience === 'string' ? body.audience.slice(0, 120) : undefined;
  const personality = typeof body.personality === 'string' ? body.personality.slice(0, 120) : undefined;
  const brandName = typeof body.brandName === 'string' ? body.brandName.slice(0, 60) : undefined;

  const built = buildDirectionFromTaxonomy(entry, biz, slot, { audience, personality, brandName });

  // Preserves all products, supplier references, orders, SEO, and legal drafts intact.
  const updated = await updateBusiness(
    biz.id,
    owner,
    {
      brand_name: brandName?.trim() || biz.brand_name,
      active_direction: slot,
      directions_json: built.nextDirections,
      config_json: built.nextConfig,
    },
    `Applied brand kit: ${entry.name} (${entry.categoryLabel})`,
  );

  const db = await getDb();
  await ensureIntelTables(db);
  await db.run(
    `INSERT INTO wm_brand_kits (id, business_id, direction_id, category_code, brand_name, kit_json, applied, created_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?)`,
    [
      `bk_${crypto.randomBytes(6).toString('hex')}`,
      biz.id,
      entry.id,
      entry.category,
      brandName?.trim() || biz.brand_name,
      JSON.stringify(built.brandKit),
      nowIso(),
    ],
  );

  return NextResponse.json({
    business: updated,
    brandKit: built.brandKit,
    summary: `Applied ${entry.name} (${entry.categoryLabel}) — products & SEO kept intact`,
  });
}
