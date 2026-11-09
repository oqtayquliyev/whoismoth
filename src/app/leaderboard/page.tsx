import Link from 'next/link';
import type { Metadata } from 'next';
import { leaderboard } from '@/lib/takes.ts';
import { ROLES, ROLE_KEYS, RANKS, rankFor, XP, isRole } from '@/lib/roles.ts';
import { Avatar } from '@/components/ui.tsx';

export const metadata: Metadata = { title: 'Leaderboard' };
export const dynamic = 'force-dynamic';

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ range?: string; role?: string }> }) {
  const { range, role: roleParam } = await searchParams;
  const all = range === 'all';
  const role = isRole(roleParam) ? roleParam : null;
  const rows = await leaderboard(all ? null : new Date(Date.now() - 30 * 86_400_000).toISOString(), 50, role);
  const href = (over: { range?: string; role?: string }) => {
    const p = new URLSearchParams();
    const m = { range: all ? 'all' : undefined, role: role ?? undefined, ...over };
    for (const [k, v] of Object.entries(m)) if (v) p.set(k, v);
    return p.toString() ? `/leaderboard?${p}` : '/leaderboard';
  };
  return (
    <div className="wrap section grid-main">
      <div>
        <div className="row spread row-wrap" style={{ marginBottom: 16 }}>
          <h1 className="h2">{role ? `${ROLES[role].name} leaderboard` : 'Leaderboard'}</h1>
          <nav className="row" style={{ ['--gap' as string]: '4px' }} aria-label="Time range">
            <Link className="chip" href={href({ range: undefined })} aria-current={!all ? 'page' : undefined}>
              Last 30 days
            </Link>
            <Link className="chip" href={href({ range: 'all' })} aria-current={all ? 'page' : undefined}>
              All time
            </Link>
          </nav>
        </div>
        <nav className="chips" style={{ marginBottom: 16 }} aria-label="Profession">
          <Link className="chip" href={href({ role: undefined })} aria-current={!role ? 'page' : undefined}>
            All professions
          </Link>
          {ROLE_KEYS.map((r) => (
            <Link key={r} className="chip" href={href({ role: r })} aria-current={role === r ? 'page' : undefined}>
              <span className="role-dot" style={{ background: ROLES[r].color }} />
              {ROLES[r].name}
            </Link>
          ))}
        </nav>
        {rows.length ? (
          rows.map((u, i) => (
            <Link key={u.id} href={`/u/${u.handle}`} className="trow" style={{ gridTemplateColumns: '28px 44px minmax(0,1fr) auto' }}>
              <span className="strong num muted">{i + 1}</span>
              <Avatar name={u.name} seed={u.handle} size={44} />
              <span>
                <span className="trow-title" style={{ display: 'block' }}>
                  {u.name}
                </span>
                <span className="small muted">
                  {role ? `${ROLES[role].name} XP` : u.topRole ? `Mostly ${ROLES[u.topRole].name.toLowerCase()}` : 'Reviewer'} · {rankFor(u.xp).name}
                </span>
              </span>
              <span className="pill pill-ember num">{u.xp} XP</span>
            </Link>
          ))
        ) : (
          <div className="empty">
            <h3 className="h3">Nobody on the board yet</h3>
            <p className="small">{role ? `Nobody has earned ${ROLES[role].name.toLowerCase()} XP in this period yet.` : 'Take a seat and get your first take approved.'}</p>
          </div>
        )}
      </div>
      <aside className="card card-mist small stack" style={{ ['--gap' as string]: '10px' }}>
        <p className="h3">How XP works</p>
        <p>Approved take: +{XP.approvedTake} XP</p>
        <p>Seat chosen by the bottle: +{XP.spinBonus} XP</p>
        <p className="muted">Free practice seats earn half XP, and at most 3 XP-earning approvals count per creator per week.</p>
        <p>Creator passes you the bottle for the best take: +{XP.topTake} XP</p>
        <p className="strong" style={{ marginTop: 8 }}>
          Ranks
        </p>
        {RANKS.map((r) => (
          <p key={r.name} className="row spread">
            <span>{r.name}</span>
            <span className="num muted">{r.min} XP</span>
          </p>
        ))}
      </aside>
    </div>
  );
}
