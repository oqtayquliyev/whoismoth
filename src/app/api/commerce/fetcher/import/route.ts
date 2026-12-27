import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, nowIso } from '@/lib/db.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { ensureIntelTables } from '@/lib/commerce/intelSchema.ts';
import { getBusinessForOwner, upsertBusinessProduct } from '@/lib/commerce/store.ts';
import { searchProductSources, validateSafeExternalUrl } from '@/lib/commerce/sourceAdapters.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const owner = await getOwnerContext();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const businessId = typeof body.businessId === 'string' ? body.businessId : '';
  const listingIds = Array.isArray(body.listingIds)
    ? body.listingIds.filter((x): x is string => typeof x === 'string').slice(0, 10)
    : typeof body.listingId === 'string'
      ? [body.listingId]
      : [];

  if (!businessId || listingIds.length === 0) {
    return NextResponse.json({ error: 'businessId and at least one listingId are required.' }, { status: 400 });
  }

  // Strictly verify store ownership before mutating products.
  const biz = await getBusinessForOwner(businessId, owner);
  if (!biz) {
    return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  }

  const db = await getDb();
  await ensureIntelTables(db);
  const catalog = await searchProductSources(db, { destinationCountry: biz.market_country || 'DE' }, owner);
  const byId = new Map(catalog.items.map((it) => [it.id, it]));

  const imported: Array<{ productId: string; title: string; permissionStatus: string; warning?: string }> = [];
  const errors: string[] = [];

  for (const lid of listingIds) {
    const item = byId.get(lid);
    if (!item) {
      errors.push(`Listing ${lid} not found.`);
      continue;
    }

    const safeSupplierUrl = item.listingUrl ? validateSafeExternalUrl(item.listingUrl) : { ok: true as const, url: '' };
    const supplierUrl = safeSupplierUrl.ok ? safeSupplierUrl.url : '';
    const rightsNote = `${item.imageRights.permissionStatus} · Source: ${item.sourceName} · ${item.imageRights.attributionNote}`;
    const imageApproved = item.imageRights.publishAllowed ? 1 : 0;

    const result = await upsertBusinessProduct(biz.id, owner, {
      title: item.title,
      title_de: item.title,
      description: item.description,
      description_de: item.description,
      category: item.category,
      image_url: item.imageUrl,
      image_approved: imageApproved,
      supplier_name: `${item.supplierName} (${item.sourceName})`,
      supplier_url: supplierUrl,
      supplier_cost_cents: item.unitPriceCents,
      shipping_cost_cents: item.shippingCents,
      retail_price_cents: item.landedCost.suggestedRetailCents,
      delivery_days_min: item.deliveryDaysMin,
      delivery_days_max: item.deliveryDaysMax,
      moq: item.moq,
      certificates: `Source: ${item.sourceName} · Basis: ${item.costBasis} · Rights: ${item.imageRights.permissionStatus}`,
      image_rights_note: rightsNote,
    });

    if (result.error || !result.product) {
      errors.push(result.error || `Failed to import ${item.title}`);
      continue;
    }

    await db.run(
      `INSERT INTO wm_import_history (id, business_id, product_id, listing_id, source_id, source_name, permission_status, imported_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        `imp_${crypto.randomBytes(6).toString('hex')}`,
        biz.id,
        result.product.id,
        item.id,
        item.sourceId,
        item.sourceName,
        item.imageRights.permissionStatus,
        owner.userId || owner.sessionKey || 'guest',
        nowIso(),
      ],
    );

    imported.push({
      productId: result.product.id,
      title: result.product.title,
      permissionStatus: item.imageRights.permissionStatus,
      warning: item.imageRights.publishAllowed
        ? undefined
        : 'Imported as draft image — confirm supplier rights or replace photo before publishing live.',
    });
  }

  return NextResponse.json({
    imported,
    errors,
    businessName: biz.brand_name,
  });
}
