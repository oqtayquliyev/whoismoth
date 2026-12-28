import { NextRequest, NextResponse } from 'next/server';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getDb } from '@/lib/db.ts';
import { listRecentResearchRuns } from '@/lib/commerce/researchEngine.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  const limit = Number(req.nextUrl.searchParams.get('limit') || 30);
  const db = await getDb();
  const runs = await listRecentResearchRuns(db, limit);
  return NextResponse.json({ runs });
}
