import { NextRequest, NextResponse } from 'next/server';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getDb } from '@/lib/db.ts';
import { runStoreResearchWorkflow } from '@/lib/commerce/researchEngine.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const prompt = typeof body.prompt === 'string' && body.prompt.trim()
    ? body.prompt.trim().slice(0, 220)
    : 'Portable travel accessories';
  const category = typeof body.category === 'string' && body.category.trim()
    ? body.category.trim().slice(0, 60)
    : 'Travel accessories';
  const targetCountry = typeof body.targetCountry === 'string' && body.targetCountry.trim()
    ? body.targetCountry.trim().toUpperCase().slice(0, 4)
    : 'DE';
  const triggerType = body.triggerType === 'retry' ? 'retry' : 'manual_admin';

  const db = await getDb();
  const result = await runStoreResearchWorkflow(db, {
    businessId: typeof body.businessId === 'string' ? body.businessId.slice(0, 80) : '',
    owner: { userId: user?.id || null, sessionKey: '' },
    triggerType,
    prompt,
    category,
    targetCountry,
  });

  return NextResponse.json({
    run: result.run,
    matchedCount: result.matchedListings.length,
  });
}
