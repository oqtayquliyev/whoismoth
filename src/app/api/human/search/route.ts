// GET /api/human/search?q=&k=role,capability,industry,future,family — suggestions for every search box in the
// Human Advantage section (popular items when q is empty). Same answer for everyone, so it is cached.
import { budget } from '@/lib/human/store.ts';
import { G_KINDS, type GKind } from '@/lib/human/graph.ts';
import { cachedSearch } from '@/lib/human/cache.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const u = new URL(req.url);
  const q = (u.searchParams.get('q') ?? '').slice(0, 60);
  const k = (u.searchParams.get('k') ?? '').split(',').filter((x): x is GKind => (G_KINDS as string[]).includes(x));
  const per = Math.max(2, Math.min(12, Number(u.searchParams.get('n')) || 5));
  try {
    const hits = await budget('search api', cachedSearch(q, k.join(','), per), 6000);
    if (!hits) return Response.json({ error: 'Taking longer than usual.' }, { status: 503 });
    return Response.json({ hits }, { headers: { 'Cache-Control': 'public, max-age=60, s-maxage=600, stale-while-revalidate=86400' } });
  } catch {
    return Response.json({ error: 'Search failed.' }, { status: 500 });
  }
}
