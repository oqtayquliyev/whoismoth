import { NextRequest, NextResponse } from 'next/server';
import { getDb, nowIso } from '@/lib/db.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { getBusinessForOwner } from '@/lib/commerce/store.ts';
import { assembleUniqueStoreDesign } from '@/lib/commerce/designAssembler.ts';

export const dynamic = 'force-dynamic';

const VALID_SECTIONS = new Set(['hero', 'header', 'collection', 'story', 'footer', 'button', 'all']);

/**
 * Owner-verified single-section design refresh.
 * Deliberately returns only the visual recipe tokens — never exposing the hidden
 * component library, internal IDs, or weights to customers.
 */
export async function POST(req: NextRequest) {
  const owner = await getOwnerContext();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const businessId = typeof body.businessId === 'string' ? body.businessId : '';
  const sectionRaw = typeof body.section === 'string' ? body.section : 'all';
  const section = (VALID_SECTIONS.has(sectionRaw) ? sectionRaw : 'all') as
    | 'hero' | 'header' | 'collection' | 'story' | 'footer' | 'button' | 'all';

  if (!businessId) {
    return NextResponse.json({ error: 'businessId is required' }, { status: 400 });
  }

  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) {
    return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  }

  const db = await getDb();
  const nextRecipe = await assembleUniqueStoreDesign(db, {
    businessId: biz.id,
    prompt: biz.prompt,
    category: biz.category,
    brandKit: biz.config_json?.brandKit,
    seed: `${biz.id}:${section}:${Date.now()}`,
    previousRecipe: biz.config_json?.assembledDesign,
    regenerateSection: section,
  });

  const updatedConfig = {
    ...biz.config_json,
    assembledDesign: nextRecipe,
  };

  await db.run(
    'UPDATE wm_businesses SET config_json = ?, updated_at = ? WHERE id = ?',
    [JSON.stringify(updatedConfig), nowIso(), biz.id],
  );

  // Return sanitized client-safe style spec (strip internal buttonStyleKey)
  const { buttonStyleKey: _internalKey, ...publicRecipe } = nextRecipe;
  void _internalKey;
  return NextResponse.json({
    ok: true,
    section,
    design: publicRecipe,
  });
}
