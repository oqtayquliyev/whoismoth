import type { Metadata } from 'next';
import { requireUser } from '@/lib/session.ts';
import { env } from '@/lib/env.ts';
import { getPricing } from '@/lib/settings.ts';
import { presetAmounts } from '@/lib/budget.ts';
import { getProfile } from '@/lib/users.ts';
import { SubmitWizard, type WizardInitial } from '@/components/SubmitWizard.tsx';
import { duplicateInput, getProductBySlug } from '@/lib/tables.ts';
import { isRole, cleanRoleLabel, type RoleKey } from '@/lib/roles.ts';
import { specializationTitles } from '@/lib/humanJobs.ts';

export const metadata: Metadata = { title: 'Put a product on the table' };
export const dynamic = 'force-dynamic';

export default async function SubmitPage({ searchParams }: { searchParams: Promise<{ from?: string; role?: string }> }) {
  const user = await requireUser('/submit');
  const { from, role } = await searchParams;
  const preRole = cleanRoleLabel(role) || undefined;
  const e = env();
  const rules = await getPricing(e);
  const profile = await getProfile(user.id);
  // "Duplicate this table": start from one of your own tables.
  let initial: WizardInitial | undefined;
  if (from) {
    const src = await getProductBySlug(from);
    const copy = src ? await duplicateInput(user.id, src.id) : null;
    if (copy) {
      const all = (copy.seats as { role: unknown; rewardCents: unknown; label?: unknown }[]).filter((s) => isRole(s.role));
      const seats = all.filter((s) => !s.label);
      const specials = all.filter((s) => typeof s.label === 'string' && s.label).map((s) => ({ label: String(s.label), role: s.role as RoleKey }));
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
        specials,
        workOrder: copy.workOrder === 'sequential' ? 'sequential' : 'parallel',
        budgetCents: Number(copy.budgetCents) || undefined,
      };
    }
  }
  return (
    <div className="wrap section" >
      {preRole ? <p className="notice notice-ok small" style={{ marginBottom: 18 }}>Added <b>{preRole}</b> to your table. Add at least two more roles: a table starts with three.</p> : null}
      {initial ? <p className="notice small" style={{ marginBottom: 18 }}>Started from your earlier table. Change anything you like; nothing is published until the last step.</p> : null}
      <SubmitWizard
        minCents={e.rewards.minCents}
        feeTiers={rules.feeTiers}
        minHourlyCents={e.rewards.minHourlyCents}
        rules={{ maxSeats: rules.maxSeats, presets: presetAmounts(rules), tiers: rules.tiers, hasCustom: Boolean(rules.custom), depositAboveCents: rules.depositAboveCents, depositPercent: rules.depositPercent }}
        country={profile?.country ?? ''}
        initial={initial}
        specs={specializationTitles().map((x) => x.title)}
        preRole={preRole}
      />
    </div>
  );
}
