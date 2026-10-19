import type { Metadata } from 'next';
import { requireAdminPage } from '@/lib/adminPage.ts';
import { getOverview } from '@/lib/admin.ts';
import { getSettings } from '@/lib/settings.ts';
import { AdminShell, Metric, money } from '@/components/AdminShell.tsx';

export const metadata: Metadata = { title: 'Admin', robots: { index: false } };
export const dynamic = 'force-dynamic';

const pct = (num: number, den: number) => (den > 0 ? `${((num / den) * 100).toFixed(1)}%` : 'n/a');

export default async function AdminOverview() {
  const user = await requireAdminPage();
  const o = await getOverview();
  const retention = (await getSettings()).retentionDays;
  const max = Math.max(1, ...o.analysesByDay.map((d) => d.count));
  return (
    <AdminShell email={user.email} active="/admin">
      <p className="max-w-prose text-sm text-ivory-muted">
        Report counts cover reports still within the {retention}-day retention window; deleted reports are not counted. Payment figures come from verified Gumroad sales, which are kept for bookkeeping, and exclude test purchases.
      </p>
      <div className="mt-6 grid gap-px border border-rule bg-rule sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Analyses" value={o.analysesTotal} note="Reports analyzed at least once" />
        <Metric label="Analyses today" value={o.analysesToday} note="UTC day" />
        <Metric label="Reports started" value={o.reportsCreated} />
        <Metric label="Browsers with a report" value={o.reportOwners} note="Distinct anonymous report owners" />
        <Metric label="Completed purchases" value={o.completedPurchases} note={o.testPurchases ? `${o.testPurchases} test purchases excluded` : undefined} />
        <Metric label="Gross revenue" value={money(o.grossRevenueCents)} note="Before Gumroad fees and refunds" />
        <Metric label="Refunds and disputes" value={o.refundedPurchases} note={money(o.refundedCents)} />
        <Metric label="Net of refunds" value={money(o.grossRevenueCents - o.refundedCents)} />
        <Metric label="Analysis to purchase" value={pct(o.paidReports, o.analysesTotal)} note="Paid reports ÷ analyzed reports" />
        <Metric label="Free to paid" value={pct(o.paidReports, o.reportsWithResults)} note="Paid reports ÷ reports with at least one result" />
        <Metric label="Failed analyses" value={o.failed} />
        <Metric label="Never analyzed" value={o.neverAnalyzed} note="Started but not analyzed" />
      </div>

      <section className="mt-10">
        <h2 className="font-display text-lg">Analyses, last 14 days</h2>
        <div className="mt-4 flex h-36 items-end gap-1.5 border-b border-rule" role="img" aria-label={`Analyses per day: ${o.analysesByDay.map((d) => `${d.day} ${d.count}`).join(', ')}`}>
          {o.analysesByDay.map((d) => (
            <div key={d.day} className="flex flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[11px] tabular-nums text-ivory-faint">{d.count || ''}</span>
              <div className="w-full max-w-[28px] rounded-t-[2px] bg-lavender/70" style={{ height: `${(d.count / max) * 100}px`, minHeight: d.count ? 2 : 0 }} />
            </div>
          ))}
        </div>
        <div className="mt-1.5 flex justify-between text-[11px] text-ivory-faint">
          <span>{o.analysesByDay[0].day}</span>
          <span>{o.analysesByDay[o.analysesByDay.length - 1].day}</span>
        </div>
      </section>

      <p className="mt-10 max-w-prose text-sm text-ivory-faint">
        Page visitors are not tracked. WhoIsMoth has no analytics script, so visitor totals are not shown; “browsers with a report” is the closest reliable measure.
      </p>
    </AdminShell>
  );
}
