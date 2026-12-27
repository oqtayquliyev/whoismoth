import { NextRequest, NextResponse } from 'next/server';
import { getPublicBusinessBySlug } from '@/lib/commerce/store.ts';

export const dynamic = 'force-dynamic';

export async function GET(_req: NextRequest, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  const store = await getPublicBusinessBySlug(slug);
  if (!store) return new NextResponse('Not found', { status: 404 });
  const base = (process.env.APP_URL || 'https://whoismoth.com').replace(/\/+$/, '');
  const urls = [`${base}/s/${slug}`, ...store.products.map((p) => `${base}/s/${slug}#${p.slug}`)];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls
    .map((u) => `  <url><loc>${u}</loc><changefreq>weekly</changefreq></url>`)
    .join('\n')}\n</urlset>`;
  return new NextResponse(xml, {
    headers: { 'Content-Type': 'application/xml; charset=utf-8' },
  });
}
