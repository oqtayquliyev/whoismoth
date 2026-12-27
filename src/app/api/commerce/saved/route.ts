import { NextRequest, NextResponse } from 'next/server';
import { getDb, nowIso } from '@/lib/db.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { ensureIntelTables } from '@/lib/commerce/intelSchema.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const owner = await getOwnerContext();
  if (!owner.userId) {
    return NextResponse.json({ savedIds: [], persisted: false });
  }
  try {
    const db = await getDb();
    await ensureIntelTables(db);
    const rows = await db.all<{ opportunity_id: string }>(
      'SELECT opportunity_id FROM wm_saved_opportunities WHERE user_id = ? ORDER BY saved_at DESC',
      [owner.userId],
    );
    return NextResponse.json({
      savedIds: rows.map((r) => String(r.opportunity_id)),
      persisted: true,
    });
  } catch {
    return NextResponse.json({ savedIds: [], persisted: false });
  }
}

export async function POST(req: NextRequest) {
  const owner = await getOwnerContext();
  if (!owner.userId) {
    return NextResponse.json({ saved: false, persisted: false, reason: 'guest' });
  }

  let body: { opportunityId?: string; saved?: boolean } = {};
  try {
    body = (await req.json()) as { opportunityId?: string; saved?: boolean };
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const opportunityId = typeof body.opportunityId === 'string' ? body.opportunityId.trim().slice(0, 120) : '';
  if (!opportunityId) {
    return NextResponse.json({ error: 'opportunityId is required' }, { status: 400 });
  }

  try {
    const db = await getDb();
    await ensureIntelTables(db);
    const existing = await db.get<{ opportunity_id: string }>(
      'SELECT opportunity_id FROM wm_saved_opportunities WHERE user_id = ? AND opportunity_id = ?',
      [owner.userId, opportunityId],
    );
    const shouldSave = typeof body.saved === 'boolean' ? body.saved : !existing;

    if (shouldSave && !existing) {
      await db.run(
        'INSERT INTO wm_saved_opportunities (user_id, opportunity_id, note, saved_at) VALUES (?, ?, ?, ?)',
        [owner.userId, opportunityId, '', nowIso()],
      );
    } else if (!shouldSave && existing) {
      await db.run(
        'DELETE FROM wm_saved_opportunities WHERE user_id = ? AND opportunity_id = ?',
        [owner.userId, opportunityId],
      );
    }

    const rows = await db.all<{ opportunity_id: string }>(
      'SELECT opportunity_id FROM wm_saved_opportunities WHERE user_id = ? ORDER BY saved_at DESC',
      [owner.userId],
    );

    return NextResponse.json({
      opportunityId,
      saved: shouldSave,
      persisted: true,
      savedIds: rows.map((r) => String(r.opportunity_id)),
    });
  } catch {
    return NextResponse.json({ error: 'Could not update saved opportunities' }, { status: 500 });
  }
}
