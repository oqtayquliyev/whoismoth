import { NextRequest, NextResponse } from 'next/server';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { generateMarketingAsset, listMarketingAssets } from '@/lib/commerce/store.ts';
import type { LocaleCode } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const assets = await listMarketingAssets(id, owner);
  if (!assets) return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  return NextResponse.json({ assets });
}

export async function POST(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const owner = await getOwnerContext();
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const allowed = new Set(['launch_plan', 'social_post', 'email', 'ad_angle', 'seo_meta']);
  const kind = allowed.has(String(body.kind)) ? (String(body.kind) as 'launch_plan' | 'social_post' | 'email' | 'ad_angle' | 'seo_meta') : 'social_post';
  const locale: LocaleCode = body.locale === 'de' ? 'de' : 'en';
  const asset = await generateMarketingAsset(id, owner, kind, locale);
  if (!asset) return NextResponse.json({ error: 'Store not found or access denied' }, { status: 404 });
  return NextResponse.json({ asset }, { status: 201 });
}
