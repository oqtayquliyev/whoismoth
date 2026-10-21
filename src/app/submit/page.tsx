import type { Metadata } from 'next';
import { requireUser } from '@/lib/session.ts';
import { env, paymentsConfigured } from '@/lib/env.ts';
import { SubmitWizard } from '@/components/SubmitWizard.tsx';

export const metadata: Metadata = { title: 'Put a product on the table' };
export const dynamic = 'force-dynamic';

export default async function SubmitPage() {
  await requireUser('/submit');
  const e = env();
  return (
    <div className="wrap section" style={{ maxWidth: 860 }}>
      <SubmitWizard paidAllowed={paymentsConfigured(e)} minCents={e.rewards.minCents} maxCents={e.rewards.maxCents} feePercent={e.rewards.feePercent} />
    </div>
  );
}
