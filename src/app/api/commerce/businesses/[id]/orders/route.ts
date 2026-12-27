import { NextRequest, NextResponse } from 'next/server';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import {
  createPublicStoreOrder,
  listBusinessOrders,
  updateOrderFulfilment,
} from '@/lib/commerce/store.ts';
import type { FulfilmentStatus, PaymentStatus } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const orders = await listBusinessOrders(id, owner);
  if (!orders) return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  return NextResponse.json({ orders });
}

/** Public storefront checkout endpoint (accepts store slug in [id]). */
export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id: slug } = await ctx.params;
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const customerName = typeof body.customerName === 'string' ? body.customerName : '';
  const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail : '';
  const address = (body.address && typeof body.address === 'object' ? body.address : {}) as {
    street?: string;
    city?: string;
    postalCode?: string;
    country?: string;
  };
  const items = Array.isArray(body.items) ? (body.items as { product_id: string; qty: number }[]) : [];

  const result = await createPublicStoreOrder({
    slug,
    customerName,
    customerEmail,
    address: {
      street: String(address.street || ''),
      city: String(address.city || ''),
      postalCode: String(address.postalCode || ''),
      country: String(address.country || 'DE'),
    },
    items,
  });

  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }
  return NextResponse.json({ order: result.order }, { status: 201 });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const orderId = typeof body.orderId === 'string' ? body.orderId : '';
  if (!orderId) return NextResponse.json({ error: 'orderId is required' }, { status: 400 });

  const order = await updateOrderFulfilment(id, orderId, owner, {
    fulfilment_status: body.fulfilment_status as FulfilmentStatus | undefined,
    payment_status: body.payment_status as PaymentStatus | undefined,
    tracking_number: typeof body.tracking_number === 'string' ? body.tracking_number.slice(0, 80) : undefined,
    carrier: typeof body.carrier === 'string' ? body.carrier.slice(0, 60) : undefined,
    notes: typeof body.notes === 'string' ? body.notes.slice(0, 400) : undefined,
  });
  if (!order) return NextResponse.json({ error: 'Order not found or access denied' }, { status: 404 });
  return NextResponse.json({ order });
}
