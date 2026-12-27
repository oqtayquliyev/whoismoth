import { NextResponse } from 'next/server';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { getSubscriptionForUser } from '@/lib/commerce/store.ts';
import { PLANS } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const owner = await getOwnerContext();
  const subscription = await getSubscriptionForUser(owner.userId);
  return NextResponse.json({
    subscription,
    plans: PLANS,
    requiredEnvVars: [
      'WHOP_CHECKOUT_STARTER_URL',
      'WHOP_CHECKOUT_GROWTH_URL',
      'WHOP_CHECKOUT_AGENCY_URL',
      'WHOP_WEBHOOK_SECRET',
    ],
  });
}
