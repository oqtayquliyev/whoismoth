import { NextResponse } from 'next/server';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getAdminPlatformOverview } from '@/lib/commerce/store.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
  }
  const overview = await getAdminPlatformOverview();
  return NextResponse.json(overview);
}
