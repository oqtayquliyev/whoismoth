import Link from 'next/link';
import { leaderboard } from '@/lib/takes.ts';
import { ROLES, XP } from '@/lib/roles.ts';
import { Avatar, IconBottle } from './ui.tsx';

export async function Sidebar() {
  const week = await leaderboard(new Date(Date.now() - 7 * 86_400_000).toISOString(), 5);
  return (
    <aside className="stack" style={{ ['--gap' as string]: '28px' }}>
      <section className="card card-mist stack" style={{ ['--gap' as string]: '10px' }}>
        <div className="row" style={{ ['--gap' as string]: '8px' }}>
          <IconBottle size={20} />
          <h2 className="h3">Spin the bottle</h2>
        </div>
        <p className="small" style={{ color: 'var(--ink-2)' }}>
          Not sure where to sit? Let the bottle pick an open seat for you. Finish the take and earn {XP.spinBonus} bonus XP.
        </p>
        <Link href="/spin" className="btn btn-ink btn-sm" style={{ alignSelf: 'flex-start' }}>
          Spin for a seat
        </Link>
      </section>

      <section className="card stack" style={{ ['--gap' as string]: '10px' }}>
        <h2 className="h3">Hire a professional</h2>
        <p className="small" style={{ color: 'var(--ink-2)' }}>
          Browse verified profiles with LinkedIn, track record and usual seat price, then invite them to your table.
        </p>
        <Link href="/pros" className="btn btn-sm" style={{ alignSelf: 'flex-start' }}>
          Find talent
        </Link>
      </section>

      <section>
        <div className="row spread" style={{ marginBottom: 10 }}>
          <h2 className="h3">Top moths this week</h2>
          <Link href="/leaderboard" className="small muted">
            View all
          </Link>
        </div>
        {week.length ? (
          <ol className="stack" style={{ ['--gap' as string]: '12px', listStyle: 'none', padding: 0, margin: 0 }}>
            {week.map((u, i) => (
              <li key={u.id}>
                <Link href={`/u/${u.handle}`} className="row" style={{ ['--gap' as string]: '10px' }}>
                  <span className="small muted num" style={{ width: 14 }}>
                    {i + 1}
                  </span>
                  <Avatar name={u.name} seed={u.handle} size={32} />
                  <span className="grow">
                    <span className="strong small" style={{ display: 'block' }}>
                      {u.name}
                    </span>
                    <span className="tiny muted">{u.topRole ? ROLES[u.topRole].name : 'Reviewer'}</span>
                  </span>
                  <span className="pill pill-ember num">{u.xp} XP</span>
                </Link>
              </li>
            ))}
          </ol>
        ) : (
          <p className="small muted">Nobody has earned anything this week yet. Your first approved take puts you here.</p>
        )}
      </section>

      <section>
        <h2 className="h3" style={{ marginBottom: 12 }}>
          How a table works
        </h2>
        <ol className="stack small" style={{ ['--gap' as string]: '10px', paddingLeft: 18, margin: 0, color: 'var(--ink-2)' }}>
          <li>
            <b style={{ color: 'var(--ink)' }}>Put it on the table.</b> Share your site, app, deck or idea and say what you want to learn.
          </li>
          <li>
            <b style={{ color: 'var(--ink)' }}>Pick who sits down.</b> 3 to 5 seats: designer, developer, tester, copywriter, final QA. Whoever you need.
          </li>
          <li>
            <b style={{ color: 'var(--ink)' }}>Set the budget.</b> From $25. You decide how it is split, and can change the split later. Big budgets start with a deposit.
          </li>
          <li>
            <b style={{ color: 'var(--ink)' }}>Approve the work, not the opinion.</b> Tough feedback is never a reason to reject. Every approved take is paid the price on its seat, and earns {XP.approvedTake} XP. The best one gets the bottle: +{XP.topTake} XP.
          </li>
        </ol>
      </section>
    </aside>
  );
}
