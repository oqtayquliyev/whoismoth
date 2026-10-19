import { notFound } from 'next/navigation';
import { requireAdminPage } from '@/lib/adminPage.ts';
import { reportDetail } from '@/lib/admin.ts';
import { AdminShell, money, td, th, when } from '@/components/AdminShell.tsx';
import { DeleteReportButton } from '@/components/AdminActions.tsx';
import type { AccountEvidence } from '@/lib/scoring/engine.ts';

export const dynamic = 'force-dynamic';

export default async function AdminReportDetail({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireAdminPage();
  const { id } = await params;
  const d = await reportDetail(id);
  if (!d) notFound();
  const { report, results, sources, payments } = d;
  return (
    <AdminShell email={user.email} active="/admin/reports">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="display text-2xl">@{report.target_username}</h1>
          <p className="mt-1 font-mono text-xs text-ivory-faint">{report.id}</p>
        </div>
        <DeleteReportButton id={report.id} />
      </div>
      <dl className="mt-6 grid gap-x-8 gap-y-3 text-sm sm:grid-cols-3">
        {[
          ['Created', when(report.created_at)],
          ['Analyzed', when(report.analyzed_at)],
          ['Expires', when(report.expires_at)],
          ['Status', report.status],
          ['Payment', report.purchase_status],
          ['Scoring version', report.scoring_version ?? '—'],
          ['Captures', `${report.session_count} current, ${report.observation_count} recorded entries`],
          ['Results', String(report.result_count)],
          ['Set aside', String(report.excluded_count)],
        ].map(([k, v]) => (
          <div key={k}>
            <dt className="text-ivory-faint">{k}</dt>
            <dd className="mt-0.5">{v}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10 font-display text-lg">Data sources</h2>
      <ul className="mt-2 text-sm text-ivory-muted">
        {sources.length === 0 && <li>No captures recorded.</li>}
        {sources.map((s) => (
          <li key={s.source_type + s.provenance}>
            {s.source_type}, method {s.provenance}: {Number(s.n)} current captures ({Number(s.versions)} versions stored, including corrections and removals)
          </li>
        ))}
      </ul>

      <h2 className="mt-10 font-display text-lg">Scoring</h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[48rem] border-collapse">
          <thead>
            <tr>
              <th className={th}>Rank</th>
              <th className={th}>Account</th>
              <th className={th}>Score</th>
              <th className={th}>Completeness</th>
              <th className={th}>Explanation</th>
            </tr>
          </thead>
          <tbody>
            {results.map((r) => {
              const e = JSON.parse(r.explanation_json) as Partial<AccountEvidence>;
              return (
                <tr key={r.rank}>
                  <td className={td}>{r.rank}</td>
                  <td className={td}>@{r.candidate_username}</td>
                  <td className={`${td} tabular-nums`}>{r.score}</td>
                  <td className={`${td} tabular-nums`}>{Math.round(r.completeness * 100)}%</td>
                  <td className={`${td} text-xs text-ivory-muted`}>
                    <p>Components: {Object.entries(e.components ?? {}).map(([k, v]) => `${k} ${v ?? 'n/a'}`).join(', ')}. Appeared {r.appearances} of {e.validCaptures ?? '?'} captures, trend {e.trend ?? 'n/a'}.</p>
                    {(e.missing?.length ?? 0) > 0 && <p className="mt-1 text-ivory-faint">Missing: {e.missing!.join(' ')}</p>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 font-display text-lg">Payments</h2>
      {payments.length === 0 ? (
        <p className="mt-2 text-sm text-ivory-muted">No verified payments.</p>
      ) : (
        <ul className="mt-2 text-sm text-ivory-muted">
          {payments.map((p) => (
            <li key={p.id}>
              {when(p.created_at)}: sale <span className="font-mono">{p.external_sale_id}</span>, {money(p.amount_cents, p.currency)}, verified via {p.verification_method}, refund status {p.refund_status}
              {p.is_test ? ', test purchase' : ''}
            </li>
          ))}
        </ul>
      )}
    </AdminShell>
  );
}
