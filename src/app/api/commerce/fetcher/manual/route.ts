import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, nowIso } from '@/lib/db.ts';
import { attachGuestCookie, ensureOwnerContext } from '@/lib/commerce/auth.ts';
import { ensureIntelTables } from '@/lib/commerce/intelSchema.ts';
import {
  calculateLandedCost,
  getAllSourceAdapters,
  validateSafeExternalUrl,
  type ImagePermissionStatus,
  type ImageRightsRecord,
} from '@/lib/commerce/sourceAdapters.ts';

export const dynamic = 'force-dynamic';

const VALID_PERMS = new Set<ImagePermissionStatus>([
  'Authorized preview',
  'Supplier approved',
  'User uploaded',
  'Restricted - preview only',
  'AI concept',
]);

export async function POST(req: NextRequest) {
  const { owner, setGuestCookie } = await ensureOwnerContext();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : '';
  if (!title) {
    return NextResponse.json({ error: 'Product title is required.' }, { status: 400 });
  }

  const listingUrlCheck = validateSafeExternalUrl(typeof body.listingUrl === 'string' ? body.listingUrl : '');
  if (!listingUrlCheck.ok) {
    return NextResponse.json({ error: listingUrlCheck.error }, { status: 400 });
  }

  const imageUrlRaw = typeof body.imageUrl === 'string' ? body.imageUrl.trim() : '';
  let imageUrl = '/images/travel_tech_organizer.jpg';
  if (imageUrlRaw.startsWith('/images/')) {
    imageUrl = imageUrlRaw;
  } else if (imageUrlRaw) {
    const imgCheck = validateSafeExternalUrl(imageUrlRaw);
    if (!imgCheck.ok) {
      return NextResponse.json({ error: `Image URL invalid: ${imgCheck.error}` }, { status: 400 });
    }
    imageUrl = imgCheck.url;
  }

  const adapters = getAllSourceAdapters();
  const sourceId = typeof body.sourceId === 'string' ? body.sourceId : 'manufacturer_direct';
  const adapter = adapters.find((a) => a.id === sourceId) || adapters[adapters.length - 3];

  const unitPriceCents = Math.max(0, Math.round(Number(body.unitPriceEur || 0) * 100));
  const shippingCents = Math.max(0, Math.round(Number(body.shippingEur || 0) * 100));
  const supplierCountry = (typeof body.supplierCountry === 'string' ? body.supplierCountry : 'DE').toUpperCase().slice(0, 4);
  const destinationCountry = (typeof body.destinationCountry === 'string' ? body.destinationCountry : 'DE').toUpperCase().slice(0, 4);
  const supplierName = (typeof body.supplierName === 'string' ? body.supplierName.trim() : 'Direct Supplier').slice(0, 90);
  const category = (typeof body.category === 'string' ? body.category.trim() : 'Travel accessories').slice(0, 48);
  const description = (typeof body.description === 'string' ? body.description.trim() : '').slice(0, 500);
  const moq = Math.max(1, Math.min(100000, Math.round(Number(body.moq || 1))));
  const deliveryDaysMin = Math.max(1, Math.min(180, Math.round(Number(body.deliveryDaysMin || 5))));
  const deliveryDaysMax = Math.max(deliveryDaysMin, Math.min(180, Math.round(Number(body.deliveryDaysMax || 14))));
  const dropship = Boolean(body.dropshipSupported);
  const privateLabel = Boolean(body.privateLabelSupported);
  const permRaw = typeof body.permissionStatus === 'string' ? body.permissionStatus : 'Restricted - preview only';
  const permissionStatus: ImagePermissionStatus = VALID_PERMS.has(permRaw as ImagePermissionStatus)
    ? (permRaw as ImagePermissionStatus)
    : 'Restricted - preview only';
  const publishAllowed = permissionStatus === 'Supplier approved' || permissionStatus === 'User uploaded';

  const landed = calculateLandedCost({
    unitPriceCents,
    shippingCents,
    supplierCountry,
    destinationCountry,
    basis: body.costBasis === 'quoted' ? 'quoted' : 'estimated',
  });

  const now = nowIso();
  const id = `src_${crypto.randomBytes(8).toString('hex')}`;
  const rights: ImageRightsRecord = {
    source: adapter.name,
    originalUrl: imageUrl,
    supplier: supplierName,
    productId: id,
    retrievedAt: now,
    permissionStatus,
    attributionNote: publishAllowed
      ? 'Seller confirmed image usage rights.'
      : 'Preview only — replace or obtain written supplier approval before live publishing.',
    publishAllowed,
  };

  const variants = typeof body.variants === 'string'
    ? body.variants.split(',').map((v) => v.trim()).filter(Boolean).slice(0, 12)
    : [];
  const specs: Record<string, string> = {
    Source: adapter.name,
    'Cost basis': body.costBasis === 'quoted' ? 'Supplier quote' : 'Manual estimate',
  };
  if (listingUrlCheck.url) specs['Original link'] = 'Saved with provenance';

  const db = await getDb();
  await ensureIntelTables(db);
  await db.run(
    `INSERT INTO wm_source_listings
     (id, user_id, session_key, source_id, source_name, external_id, title, description, category, supplier_name, supplier_country, listing_url, image_url, image_rights_json, unit_price_cents, shipping_cents, duties_cents, tax_cents, currency, moq, delivery_days_min, delivery_days_max, dropship_supported, private_label_supported, variants_json, specs_json, cost_basis, is_demo, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'EUR', ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    [
      id,
      owner.userId,
      owner.sessionKey,
      adapter.id,
      adapter.name,
      id,
      title,
      description,
      category,
      supplierName,
      supplierCountry,
      listingUrlCheck.url,
      imageUrl,
      JSON.stringify(rights),
      unitPriceCents,
      shippingCents,
      landed.dutiesCents,
      landed.taxCents,
      moq,
      deliveryDaysMin,
      deliveryDaysMax,
      dropship ? 1 : 0,
      privateLabel ? 1 : 0,
      JSON.stringify(variants),
      JSON.stringify(specs),
      body.costBasis === 'quoted' ? 'quoted' : 'estimated',
      now,
      now,
    ],
  );

  const res = NextResponse.json({
    id,
    saved: true,
    rights,
    landedCost: landed,
  }, { status: 201 });
  return attachGuestCookie(res, setGuestCookie);
}
