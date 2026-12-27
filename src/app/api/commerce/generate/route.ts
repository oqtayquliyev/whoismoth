import { NextRequest, NextResponse } from 'next/server';
import { attachGuestCookie, ensureOwnerContext, getOwnerContext } from '@/lib/commerce/auth.ts';
import { createAndGenerateBusiness, retryGenerationJob } from '@/lib/commerce/store.ts';
import type { BrandDirectionKey, EntryMode } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const entryMode: EntryMode =
      body.entryMode === 'discover' || body.entryMode === 'product' ? body.entryMode : 'build';
    const country = typeof body.country === 'string' && body.country.trim() ? body.country.trim() : 'WW';
    const region = typeof body.region === 'string' && body.region.trim() ? body.region.trim() : 'Global';
    const city = typeof body.city === 'string' && body.city.trim() ? body.city.trim() : 'Global';
    const opportunityId = typeof body.opportunityId === 'string' ? body.opportunityId : '';
    const preferredDirection: BrandDirectionKey =
      body.preferredDirection === 'premium' || body.preferredDirection === 'playful'
        ? body.preferredDirection
        : 'minimal';

    const { owner, setGuestCookie } = await ensureOwnerContext();
    const result = await createAndGenerateBusiness({
      owner,
      prompt: prompt || `Modern online store for ${city === 'Global' ? 'customers worldwide' : city}`,
      entryMode,
      country,
      region,
      city,
      opportunityId,
      preferredDirection,
    });

    const res = NextResponse.json(result, { status: 201 });
    return attachGuestCookie(res, setGuestCookie);
  } catch (err) {
    console.error('[api/commerce/generate] failed:', err);
    return NextResponse.json({ error: 'Could not generate store preview.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const businessId = typeof body.businessId === 'string' ? body.businessId : '';
  if (!businessId) {
    return NextResponse.json({ error: 'businessId is required' }, { status: 400 });
  }
  const owner = await getOwnerContext();
  const job = await retryGenerationJob(businessId, owner);
  if (!job) {
    return NextResponse.json({ error: 'Job not found or access denied' }, { status: 404 });
  }
  return NextResponse.json({ job });
}
