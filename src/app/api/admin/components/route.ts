import { NextRequest, NextResponse } from 'next/server';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getDb } from '@/lib/db.ts';
import {
  COMPONENT_FAMILY_COUNTS,
  getManagedComponentLibrary,
  saveComponentOverride,
  type ComponentFamily,
} from '@/lib/commerce/componentLibrary.ts';

export const dynamic = 'force-dynamic';

const VALID_FAMILIES = new Set<string>([
  'all', 'buttons', 'navigation', 'hero', 'cards', 'galleries', 'sections', 'footers', 'animations',
]);

export async function GET(req: NextRequest) {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  const famRaw = req.nextUrl.searchParams.get('family') || 'all';
  const family = (VALID_FAMILIES.has(famRaw) ? famRaw : 'all') as ComponentFamily | 'all';
  const q = req.nextUrl.searchParams.get('q') || '';
  const db = await getDb();
  const items = await getManagedComponentLibrary(db, { family, q });
  const totalCount = Object.values(COMPONENT_FAMILY_COUNTS).reduce((a, b) => a + b, 0);

  return NextResponse.json({
    totalCount,
    counts: COMPONENT_FAMILY_COUNTS,
    items,
  });
}

export async function PATCH(req: NextRequest) {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const componentId = typeof body.componentId === 'string' ? body.componentId : '';
  if (!componentId) {
    return NextResponse.json({ error: 'componentId is required' }, { status: 400 });
  }
  const db = await getDb();
  const ok = await saveComponentOverride(db, componentId, {
    enabled: typeof body.enabled === 'boolean' ? body.enabled : undefined,
    weight: typeof body.weight === 'number' ? body.weight : undefined,
    customName: typeof body.customName === 'string' ? body.customName : undefined,
    customTags: Array.isArray(body.customTags)
      ? body.customTags.filter((t): t is string => typeof t === 'string')
      : undefined,
    notes: typeof body.notes === 'string' ? body.notes : undefined,
  });
  if (!ok) {
    return NextResponse.json({ error: 'Component not found' }, { status: 404 });
  }
  return NextResponse.json({ ok: true, componentId });
}
