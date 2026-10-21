import Link from 'next/link';
import type { Metadata } from 'next';
import { leaderboard } from '@/lib/takes.ts';
import { ROLES, RANKS, rankFor, XP } from '@/lib/roles.ts';
import { Avatar } from '@/components/ui.tsx';

export const metadata: Metadata = { title: 'Leaderboard' };
export const dynamic = 'force-dynamic';

export default async function Leaderboard({ searchParams }: { searchParams: Promise<{ range?: string }> }) {
  const { range } = await searchParams;
  const all = range === 'all';
  const rows = await leaderboard(all ? null : new Date(Date.now() - 30 * 86_400_000).toISOString(), 50);
  return (
    <div className="wrap section grid-main">
      <div>
        <div className="row spread row-wrap" style={{ marginBottom: 16 }}>
          <h1 className="h2">Leaderboard</h1>
          <nav className="row" style={{ ['--gap' as string]: '4px' }}>
            <Link className="chip" href="/leaderboard" aria-current={!all ? 'page' : undefined}>
              Last 30 days
            </Link>
            <Link className="chip" href="/leaderboard?range=all" aria-current={all ? 'page' : undefined}>
              All time
            </Link>
          </nav>
        </div>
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
                  {u.topRole ? `Mostly ${ROLES[u.topRole].name.toLowerCase()}` : 'Reviewer'} · {rankFor(u.xp).name}
                </span>
              </span>
              <span className="pill pill-ember num">{u.xp} XP</span>
            </Link>
          ))
        ) : (
          <div className="empty">
            <h3 className="h3">Nobody on the board yet</h3>
            <p className="small">Take a seat and get your first take approved.</p>
          </div>
        )}
      </div>
      <aside className="card card-mist small stack" style={{ ['--gap' as string]: '10px' }}>
        <p className="h3">How XP works</p>
        <p>Approved take: +{XP.approvedTake} XP</p>
        <p>Seat chosen by the bottle: +{XP.spinBonus} XP</p>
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
