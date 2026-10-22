import type { Metadata } from 'next';
import { requireUser } from '@/lib/session.ts';
import { env, paymentsConfigured } from '@/lib/env.ts';
import { SubmitWizard, type WizardInitial } from '@/components/SubmitWizard.tsx';
import { duplicateInput, getProductBySlug } from '@/lib/tables.ts';
import { trustFor } from '@/lib/trust.ts';
import { isRole, type RoleKey } from '@/lib/roles.ts';

export const metadata: Metadata = { title: 'Put a product on the table' };
export const dynamic = 'force-dynamic';

export default async function SubmitPage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const user = await requireUser('/submit');
  const { from } = await searchParams;
  const e = env();
  const trust = await trustFor(user.id);
  // "Duplicate this table": start from one of your own tables.
  let initial: WizardInitial | undefined;
  if (from) {
    const src = await getProductBySlug(from);
    const copy = src ? await duplicateInput(user.id, src.id) : null;
    if (copy) {
      const seats = (copy.seats as { role: unknown; rewardCents: unknown }[]).filter((s) => isRole(s.role));
      initial = {
        draft: {
          name: String(copy.name),
          tagline: String(copy.tagline),
          url: String(copy.url ?? ''),
          description: String(copy.description),
          category: String(copy.category),
          audience: String(copy.audience),
          stage: String(copy.stage),
          question: String(copy.question),
          instructions: String(copy.instructions ?? ''),
          competitors: String(copy.competitors ?? ''),
          testScope: String(copy.testScope ?? ''),
          deadlineDays: 7,
          visibility: copy.visibility === 'private' ? 'private' : 'public',
          anonymous: Boolean(copy.anonymous),
        },
        roles: seats.map((s) => s.role as RoleKey),
        cents: seats.map((s) => Number(s.rewardCents) || 0),
        workOrder: copy.workOrder === 'sequential' ? 'sequential' : 'parallel',
      };
    }
  }
  return (
    <div className="wrap section" style={{ maxWidth: 860 }}>
      {initial ? <p className="notice small" style={{ marginBottom: 18 }}>Started from your earlier table. Change anything you like; nothing is published until the last step.</p> : null}
      <SubmitWizard paidAllowed={paymentsConfigured(e)} minCents={e.rewards.minCents} maxCents={e.rewards.maxCents} feePercent={e.rewards.feePercent} minHourlyCents={e.rewards.minHourlyCents} newSeatCapCents={trust.limits.maxSeatCents} initial={initial} />
    </div>
  );
}
