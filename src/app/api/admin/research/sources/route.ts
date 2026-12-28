import { NextRequest, NextResponse } from 'next/server';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getDb } from '@/lib/db.ts';
import { listResearchSourceStates, updateResearchSourceConfig } from '@/lib/commerce/researchEngine.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  const db = await getDb();
  const sources = await listResearchSourceStates(db);
  const productCount = sources.filter((s) => s.domain === 'product_discovery').length;
  const marketCount = sources.filter((s) => s.domain === 'market_research').length;
  const configuredCount = sources.filter((s) => s.statusLabel === 'Configured').length;
  const readyPublicCount = sources.filter((s) => s.statusLabel === 'Ready (public/manual)').length;
  const disabledCount = sources.filter((s) => !s.enabled).length;

  return NextResponse.json({
    total: sources.length,
    productCount,
    marketCount,
    configuredCount,
    readyPublicCount,
    disabledCount,
    sources,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const sourceId = typeof body.sourceId === 'string' ? body.sourceId : '';
  if (!sourceId) {
    return NextResponse.json({ error: 'sourceId is required' }, { status: 400 });
  }

  const db = await getDb();
  const updated = await updateResearchSourceConfig(
    db,
    sourceId,
    {
      enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
      priority: typeof body.priority === 'number' ? body.priority : undefined,
      rateLimitPerMin: typeof body.rateLimitPerMin === 'number' ? body.rateLimitPerMin : undefined,
    },
    user?.email || 'admin',
  );
  if (!updated) {
    return NextResponse.json({ error: 'Unknown sourceId' }, { status: 404 });
  }
  return NextResponse.json({ source: updated });
}
