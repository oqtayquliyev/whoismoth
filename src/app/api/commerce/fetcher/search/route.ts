import { NextRequest, NextResponse } from 'next/server';
import { getDb } from '@/lib/db.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { searchProductSources, type SearchListingsFilters } from '@/lib/commerce/sourceAdapters.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const filters: SearchListingsFilters = {
    query: sp.get('q') || '',
    sourceId: sp.get('source') || 'all',
    supplierCountry: sp.get('country') || 'ALL',
    category: sp.get('category') || 'All',
    maxPriceCents: Number(sp.get('maxPriceCents') || 0) || undefined,
    maxMoq: Number(sp.get('maxMoq') || 0) || undefined,
    dropshipOnly: sp.get('dropship') === '1',
    privateLabelOnly: sp.get('privateLabel') === '1',
    destinationCountry: sp.get('dest') || 'DE',
  };
  const owner = await getOwnerContext();
  const db = await getDb();
  const result = await searchProductSources(db, filters, owner);
  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const filters: SearchListingsFilters = {
    query: typeof body.query === 'string' ? body.query.slice(0, 120) : '',
    sourceId: typeof body.sourceId === 'string' ? body.sourceId : 'all',
    supplierCountry: typeof body.supplierCountry === 'string' ? body.supplierCountry : 'ALL',
    category: typeof body.category === 'string' ? body.category : 'All',
    maxPriceCents: Number(body.maxPriceCents || 0) || undefined,
    maxMoq: Number(body.maxMoq || 0) || undefined,
    dropshipOnly: Boolean(body.dropshipOnly),
    privateLabelOnly: Boolean(body.privateLabelOnly),
    destinationCountry: typeof body.destinationCountry === 'string' ? body.destinationCountry : 'DE',
  };
  const owner = await getOwnerContext();
  const db = await getDb();
  const result = await searchProductSources(db, filters, owner);
  return NextResponse.json(result);
}
