import { NextRequest, NextResponse } from 'next/server';
import { findGlobalOpportunity } from '@/lib/commerce/opportunitiesData.ts';
import { getOwnerContext } from '@/lib/commerce/auth.ts';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const opp = findGlobalOpportunity(id);
  if (!opp) {
    return NextResponse.json({ error: 'Opportunity not found' }, { status: 404 });
  }
  const owner = await getOwnerContext();
  const hasFullAccess = Boolean(owner.userId);
  return NextResponse.json({
    opportunity: opp,
    access: {
      signedIn: hasFullAccess,
      unlockedSections: hasFullAccess ? ['demand', 'competition', 'suppliers', 'profit'] : [],
      lockedSections: hasFullAccess ? [] : ['competition_deep', 'supplier_contacts', 'historical_demand'],
    },
  });
}
