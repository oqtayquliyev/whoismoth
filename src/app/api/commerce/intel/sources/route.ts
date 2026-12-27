import { NextResponse } from 'next/server';
import { getExternalIntelSources } from '@/lib/commerce/intelSchema.ts';
import { nowIso } from '@/lib/db.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const sources = getExternalIntelSources();
  const connectedCount = sources.filter((s) => s.connected).length;
  return NextResponse.json({
    checkedAt: nowIso(),
    connectedCount,
    totalCount: sources.length,
    sources,
    disclaimer: 'Only sources marked Active or Configured supply live signals. Unconnected APIs never produce fabricated live metrics.',
  });
}
