import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { getDb, nowIso } from '@/lib/db.ts';
import { PLANS, type PlanKey } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

function verifySignature(raw: string, header: string | null, secret: string): boolean {
  if (!header || !secret) return false;
  const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(header), Buffer.from(expected));
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  const secret = process.env.WHOP_WEBHOOK_SECRET || '';
  if (!secret) {
    return NextResponse.json({ error: 'WHOP_WEBHOOK_SECRET is not configured yet.' }, { status: 503 });
  }
  const raw = await req.text();
  const sig = req.headers.get('x-whop-signature') || req.headers.get('webhook-signature');
  if (!verifySignature(raw, sig, secret)) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 401 });
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const eventType = String(payload.action || payload.type || '');
  const data = (payload.data && typeof payload.data === 'object' ? payload.data : {}) as Record<string, unknown>;
  const metadata = (data.metadata && typeof data.metadata === 'object' ? data.metadata : {}) as Record<string, unknown>;
  const userId = String(metadata.user_id || data.user_id || '');
  const email = String(data.email || '');
  const productId = String(data.product_id || '');
  const membershipId = String(data.id || '');

  const db = await getDb();
  let resolvedUserId = userId;
  if (!resolvedUserId && email) {
    const u = await db.get<{ id: string }>('SELECT id FROM users WHERE LOWER(email) = LOWER(?)', [email]);
    resolvedUserId = u?.id || '';
  }
  if (!resolvedUserId) {
    return NextResponse.json({ received: true, ignored: 'No matching user found' });
  }

  const plan: PlanKey =
    productId && productId === process.env.WHOP_PRODUCT_AGENCY
      ? 'agency'
      : productId && productId === process.env.WHOP_PRODUCT_GROWTH
        ? 'growth'
        : 'starter';
  const def = PLANS.find((p) => p.key === plan) || PLANS[1];
  const active = !eventType.includes('invalid') && !eventType.includes('cancel') && !eventType.includes('terminate');
  const status = active ? 'active' : 'canceled';

  await db.run(
    `INSERT INTO wm_subscriptions (id, user_id, plan, status, whop_membership_id, whop_product_id, store_limit, ai_budget_monthly, ai_used_monthly, period_end, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
     ON CONFLICT(user_id) DO UPDATE SET
     plan = excluded.plan, status = excluded.status, whop_membership_id = excluded.whop_membership_id,
     whop_product_id = excluded.whop_product_id, store_limit = excluded.store_limit,
     ai_budget_monthly = excluded.ai_budget_monthly, period_end = excluded.period_end, updated_at = excluded.updated_at`,
    [
      `sub_${crypto.randomBytes(6).toString('hex')}`,
      resolvedUserId,
      plan,
      status,
      membershipId,
      productId,
      def.storeLimit,
      def.aiBudgetMonthly,
      typeof data.renewal_period_end === 'string' ? data.renewal_period_end : null,
      nowIso(),
    ],
  );

  return NextResponse.json({ received: true, userId: resolvedUserId, plan, status });
}
