import { NextRequest, NextResponse } from 'next/server';
import { matchAllProductMedia } from '@/lib/commerce/mediaMatch.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  let body: { query?: string } = {};
  try {
    body = (await req.json()) as { query?: string };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const query = typeof body.query === 'string' ? body.query.trim().slice(0, 160) : '';
  if (!query) {
    return NextResponse.json({ error: 'query is required' }, { status: 400 });
  }

  const matches = matchAllProductMedia(query);
  if (matches.length === 0) {
    return NextResponse.json({
      query,
      status: 'needs_approved_photo',
      label: 'Needs approved photo',
      matches: [],
      note: 'No authorized local preview image matched this niche. Upload a real supplier or product photo before publishing.',
    });
  }

  return NextResponse.json({
    query,
    status: 'matched',
    label: 'Authorized preview asset',
    matches,
    note: 'Matched from Whoismoth local preview assets. Verify product-specific rights before live storefront publishing.',
  });
}
