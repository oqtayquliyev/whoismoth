import Link from 'next/link';
import { adminUsers } from '@/lib/admin.ts';
import { banAction } from '@/app/actions/admin.ts';
import { shortDate } from '@/components/ui.tsx';

export default async function AdminUsers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q = '' } = await searchParams;
  const users = await adminUsers(q.slice(0, 80));
  return (
    <div className="stack">
      <div className="row spread row-wrap">
        <h1 className="h2">Users</h1>
        <form className="row" action="/admin/users">
          <input className="input" name="q" defaultValue={q} placeholder="Email or handle" style={{ height: 38, width: 220 }} />
          <button className="btn btn-sm">Search</button>
        </form>
      </div>
      <div className="dt-wrap">
        <table className="dt">
          <thead>
            <tr>
              <th>User</th>
              <th>Sign-in</th>
              <th>Joined</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <Link className="link" href={`/u/${u.handle}`}>
                    @{u.handle}
                  </Link>
                  <br />
                  <span className="tiny muted">{u.email}</span>
                </td>
                <td className="small">
                  {[u.has_google ? 'Google' : null, u.has_password ? 'Email' : null].filter(Boolean).join(' + ')}
                  {!u.email_verified_at ? <span className="pill pill-warn" style={{ marginLeft: 6 }}>Unverified</span> : null}
                </td>
                <td className="small">{shortDate(u.created_at)}</td>
                <td>{u.banned_at ? <span className="pill pill-bad">Suspended</span> : <span className="pill pill-ok">Active</span>}</td>
                <td className="r">
                  <form action={banAction}>
                    <input type="hidden" name="userId" value={u.id} />
                    <input type="hidden" name="banned" value={u.banned_at ? '0' : '1'} />
                    <button className={`btn btn-sm ${u.banned_at ? '' : 'btn-danger'}`}>{u.banned_at ? 'Restore' : 'Suspend'}</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
