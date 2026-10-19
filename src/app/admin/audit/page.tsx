import { requireAdminPage } from '@/lib/adminPage.ts';
import { listAudit } from '@/lib/admin.ts';
import { providerStatuses } from '@/lib/providers/index.ts';
import { SUGGESTION_BLOCKER } from '@/lib/providers/suggestions.ts';
import { env } from '@/lib/env.ts';
import { getSettings } from '@/lib/settings.ts';
import { AdminShell, td, th, when } from '@/components/AdminShell.tsx';
import { PurgeButton } from '@/components/AdminActions.tsx';

export const dynamic = 'force-dynamic';

export default async function AdminAudit() {
  const user = await requireAdminPage();
  const events = await listAudit();
  const retention = (await getSettings()).retentionDays;
  return (
    <AdminShell email={user.email} active="/admin/audit">
      <section className="grid gap-8 md:grid-cols-2">
        <div>
          <h2 className="font-display text-lg">Retention</h2>
          <p className="mt-2 text-sm text-ivory-muted">
            Reports, their observations and results are deleted {retention} days after creation. Expired data is purged automatically during normal traffic; you can also purge now. Verified payment records are kept for bookkeeping without their report link once the report is deleted.
          </p>
          <div className="mt-4"><PurgeButton /></div>
          <p className="mt-4 text-sm text-ivory-muted">To delete a specific person’s data on request, find the report under Analyses and use “Delete report data”.</p>
        </div>
        <div>
          <h2 className="font-display text-lg">Data sources</h2>
          <p className="mt-2 text-sm text-ivory-faint">Automatic suggestion retrieval is blocked: {SUGGESTION_BLOCKER}</p>
          <ul className="mt-2 space-y-3 text-sm">
            {providerStatuses(env()).map((p) => (
              <li key={p.id}>
                <p className="text-ivory">{p.name}: {p.supported && p.authorized && p.available ? 'in use' : 'not used'}</p>
                <p className="text-ivory-faint">{p.notes}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <h2 className="mt-12 font-display text-lg">Audit log</h2>
      <p className="mt-1 text-sm text-ivory-faint">Administrative changes and security events. Metadata is kept minimal and never includes tokens or secrets.</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse">
          <thead>
            <tr>
              <th className={th}>Time</th>
              <th className={th}>Action</th>
              <th className={th}>Administrator</th>
              <th className={th}>Details</th>
            </tr>
          </thead>
          <tbody>
            {events.length === 0 && <tr><td className={`${td} text-ivory-muted`} colSpan={4}>No events yet.</td></tr>}
            {events.map((e) => (
              <tr key={e.id}>
                <td className={td}>{when(e.created_at)}</td>
                <td className={td}>{e.action}</td>
                <td className={td}>{e.email ?? 'system'}</td>
                <td className={`${td} font-mono text-xs text-ivory-muted`}>{e.metadata_json === '{}' ? '' : e.metadata_json}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
