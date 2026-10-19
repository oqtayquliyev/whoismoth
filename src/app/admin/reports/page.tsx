import Link from 'next/link';
import { requireAdminPage } from '@/lib/adminPage.ts';
import { listReports } from '@/lib/admin.ts';
import { AdminShell, td, th, when } from '@/components/AdminShell.tsx';

export const dynamic = 'force-dynamic';

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function AdminReports({ searchParams }: { searchParams: SP }) {
  const user = await requireAdminPage();
  const sp = await searchParams;
  const f = { q: one(sp.q), status: one(sp.status), purchase: one(sp.purchase), from: one(sp.from), to: one(sp.to) };
  const rows = await listReports(f);
  return (
    <AdminShell email={user.email} active="/admin/reports">
      <form method="get" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] lg:items-end">
        <div>
          <label className="label" htmlFor="q">Username or report ID</label>
          <input id="q" name="q" defaultValue={f.q} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="status">Analysis status</label>
          <select id="status" name="status" defaultValue={f.status} className="field">
            <option value="">Any</option>
            <option value="collecting">Collecting</option>
            <option value="complete">Complete</option>
            <option value="failed">Failed</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="purchase">Payment</label>
          <select id="purchase" name="purchase" defaultValue={f.purchase} className="field">
            <option value="">Any</option>
            <option value="free">Free</option>
            <option value="pending">Pending</option>
            <option value="paid">Paid</option>
            <option value="refunded">Refunded</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="from">From</label>
          <input id="from" name="from" type="date" defaultValue={f.from} className="field" />
        </div>
        <div>
          <label className="label" htmlFor="to">To</label>
          <input id="to" name="to" type="date" defaultValue={f.to} className="field" />
        </div>
        <button className="btn-quiet">Filter</button>
      </form>

      <p className="mt-6 text-sm text-ivory-faint">{rows.length} {rows.length === 1 ? 'report' : 'reports'}{rows.length === 100 ? ' (first 100)' : ''}</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[56rem] border-collapse">
          <thead>
            <tr>
              <th className={th}>Created</th>
              <th className={th}>Target</th>
              <th className={th}>Status</th>
              <th className={th}>Observations</th>
              <th className={th}>Results</th>
              <th className={th}>Scoring version</th>
              <th className={th}>Payment</th>
              <th className={th}>Report ID</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className="hover:bg-white/[0.02]">
                <td className={td}>{when(r.created_at)}</td>
                <td className={td}>@{r.target_username}</td>
                <td className={td}>{r.status}{r.failure_code ? ` (${r.failure_code})` : ''}</td>
                <td className={`${td} tabular-nums`}>{r.observation_count} in {r.session_count || '–'} sets</td>
                <td className={`${td} tabular-nums`}>{r.result_count}</td>
                <td className={td}>{r.scoring_version ?? '—'}</td>
                <td className={td}>{r.purchase_status}</td>
                <td className={td}>
                  <Link className="link font-mono text-xs" href={`/admin/reports/${r.id}`}>{r.id}</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
