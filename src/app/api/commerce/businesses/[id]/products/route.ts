import { NextRequest, NextResponse } from 'next/server';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import {
  deleteBusinessProduct,
  listBusinessProducts,
  upsertBusinessProduct,
} from '@/lib/commerce/store.ts';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const products = await listBusinessProducts(id, owner);
  if (!products) return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  return NextResponse.json({ products });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const result = await upsertBusinessProduct(id, owner, body);
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: result.error === 'not_found' ? 404 : 400 });
  }
  return NextResponse.json({ product: result.product }, { status: 201 });
}

export async function PATCH(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  if (typeof body.id !== 'string' || !body.id) {
    return NextResponse.json({ error: 'Product id is required' }, { status: 400 });
  }
  const result = await upsertBusinessProduct(id, owner, body as { id: string });
  if (result.error) {
    return NextResponse.json({ error: result.error }, { status: 404 });
  }
  return NextResponse.json({ product: result.product });
}

export async function DELETE(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const productId = req.nextUrl.searchParams.get('productId') || '';
  if (!productId) return NextResponse.json({ error: 'productId is required' }, { status: 400 });
  const ok = await deleteBusinessProduct(id, productId, owner);
  if (!ok) return NextResponse.json({ error: 'Product not found or access denied' }, { status: 404 });
  return NextResponse.json({ deleted: true });
}
