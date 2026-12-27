import { NextRequest, NextResponse } from 'next/server';
import { getPublicBusinessBySlug, recordStoreEvent } from '@/lib/commerce/store.ts';

export const dynamic = 'force-dynamic';

const VALID = new Set(['visit', 'product_view', 'add_to_cart', 'checkout_start', 'purchase']);

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: slugOrId } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const eventType = String(body.eventType || '');
  const consentGranted = Boolean(body.consentGranted);
  if (!VALID.has(eventType)) {
    return NextResponse.json({ error: 'Invalid eventType' }, { status: 400 });
  }
  const store = await getPublicBusinessBySlug(slugOrId);
  if (!store) return NextResponse.json({ ok: false }, { status: 404 });

  await recordStoreEvent({
    businessId: store.business.id,
    eventType: eventType as 'visit' | 'product_view' | 'add_to_cart' | 'checkout_start' | 'purchase',
    productId: typeof body.productId === 'string' ? body.productId : '',
    sessionId: typeof body.sessionId === 'string' ? body.sessionId.slice(0, 64) : '',
    consentGranted,
  });
  return NextResponse.json({ ok: true, tracked: consentGranted });
}
