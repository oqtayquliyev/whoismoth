import Link from 'next/link';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/session.ts';
import { getMode } from '@/lib/mode.ts';
import { setModeAction } from '@/app/actions/account.ts';
import { listTables } from '@/lib/tables.ts';
import { seatsOf } from '@/lib/users.ts';
import { ROLES, money } from '@/lib/roles.ts';
import { SeatBar, SeatStatusPill, Tile, RoleBadge, timeLeft, shortDate } from '@/components/ui.tsx';
import type { SeatStatus } from '@/lib/tables.ts';
import { effectiveStatus } from '@/lib/tables.ts';

export const metadata: Metadata = { title: 'Dashboard' };
export const dynamic = 'force-dynamic';

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ tab?: string; welcome?: string }> }) {
  const sp = await searchParams;
  const user = await requireUser('/dashboard');
  const mode = await getMode();
  const tab = sp.tab === 'seats' ? 'seats' : sp.tab === 'tables' ? 'tables' : mode === 'contributor' ? 'seats' : 'tables';
  const [tables, seats] = await Promise.all([listTables({ ownerId: user.id, status: ['awaiting_funding', 'open', 'closed', 'hidden'], sort: 'new', limit: 100 }), seatsOf(user.id)]);
  const waiting = tables.reduce((a, t) => a + t.seats.filter((s) => s.status === 'submitted').length, 0);
  const active = seats.filter((s) => ['taken', 'revision'].includes(s.status));

  return (
    <div className="wrap section stack" style={{ ['--gap' as string]: '24px' }}>
      {sp.welcome ? <p className="notice notice-ok">Password updated. You are signed in.</p> : null}
      <div className="row spread row-wrap">
        <div className="stack" style={{ ['--gap' as string]: '8px' }}>
          <h1 className="h2">Hi, {user.name.split(' ')[0]}</h1>
          <form action={setModeAction} className="mode-switch mode-switch-wide" aria-label="Switch mode">
            <input type="hidden" name="back" value="/dashboard" />
            <button type="submit" name="mode" value="creator" aria-pressed={mode === 'creator'}>
              I am a creator
            </button>
            <button type="submit" name="mode" value="contributor" aria-pressed={mode === 'contributor'}>
              I am a contributor
            </button>
          </form>
        </div>
        <div className="row" style={{ ['--gap' as string]: '8px' }}>
          {mode === 'creator' ? (
            <>
              <Link className="btn" href="/spin">
                Spin for a seat
              </Link>
              <Link className="btn btn-ember" href="/submit">
                New table
              </Link>
            </>
          ) : (
            <>
              <Link className="btn" href="/submit">
                New table
              </Link>
              <Link className="btn btn-ember" href="/spin">
                Find a seat
              </Link>
            </>
          )}
        </div>
      </div>
      <div className="stats">
        <div className="stat">
          <b>{tables.length}</b>
          <span>Your tables</span>
        </div>
        <div className="stat">
          <b>{waiting}</b>
          <span>Takes waiting for your decision</span>
        </div>
        <div className="stat">
          <b>{active.length}</b>
          <span>Seats you are writing for</span>
        </div>
        <div className="stat">
          <b>{seats.filter((s) => s.status === 'approved').length}</b>
          <span>Approved takes</span>
        </div>
      </div>
      <nav className="tabs" aria-label="Dashboard">
        <Link className="tab" href="/dashboard?tab=tables" aria-current={tab === 'tables' ? 'page' : undefined}>
          My tables
        </Link>
        <Link className="tab" href="/dashboard?tab=seats" aria-current={tab === 'seats' ? 'page' : undefined}>
          My seats
        </Link>
      </nav>
      {tab === 'tables' ? (
        tables.length ? (
          <div>
            {tables.map(({ product: p, seats: s }) => {
              const pending = s.filter((x) => x.status === 'submitted').length;
              return (
                <Link key={p.id} href={`/p/${p.slug}`} className="trow" style={{ gridTemplateColumns: '56px minmax(0,1fr) auto' }}>
                  <Tile name={p.name} seed={p.id} />
                  <div style={{ minWidth: 0 }}>
                    <p className="trow-title">{p.name}</p>
                    <div className="tags" style={{ marginTop: 4 }}>
                      <SeatBar seats={s} />
                      <span className="sep" />
                      <span>{p.status === 'awaiting_funding' ? 'Awaiting funding' : p.status === 'open' ? timeLeft(p.deadline_at) : p.status}</span>
                      {p.reward_pool_cents ? (
                        <>
                          <span className="sep" />
                          <span>{money(p.reward_pool_cents)} rewards</span>
                        </>
                      ) : null}
                    </div>
                  </div>
                  {pending ? <span className="pill pill-ember">{pending} to review</span> : <span className="pill">{p.status === 'awaiting_funding' ? 'Fund it' : 'Open'}</span>}
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="empty">
            <h3 className="h3">No tables yet</h3>
            <p className="small">Put a product on the table and choose your five seats.</p>
            <p style={{ marginTop: 14 }}>
              <Link className="btn btn-ember" href="/submit">
                Put a product on the table
              </Link>
            </p>
          </div>
        )
      ) : seats.length ? (
        <div className="stack" style={{ ['--gap' as string]: '0px' }}>
          {seats.map((s) => {
            const status = effectiveStatus(s as { status: SeatStatus; hold_expires_at: string | null });
            return (
              <Link key={s.id} href={`/seat/${s.id}`} className="trow" style={{ gridTemplateColumns: '40px minmax(0,1fr) auto' }}>
                <RoleBadge role={s.role} size={40} />
                <div style={{ minWidth: 0 }}>
                  <p className="trow-title">{s.product_name}</p>
                  <p className="small muted">
                    {ROLES[s.role].name} · {s.status === 'taken' && s.hold_expires_at ? timeLeft(s.hold_expires_at) : `since ${shortDate(s.claimed_at)}`}
                    {s.reward_cents ? ` · ${money(s.reward_cents)}` : ''}
                    {s.is_top ? ' · got the bottle' : ''}
                  </p>
                </div>
                <SeatStatusPill status={status} />
              </Link>
            );
          })}
        </div>
      ) : (
        <div className="empty">
          <h3 className="h3">You have not taken a seat yet</h3>
          <p className="small">Spin the bottle and the first open seat is yours.</p>
          <p style={{ marginTop: 14 }}>
            <Link className="btn btn-ink" href="/spin">
              Spin for a seat
            </Link>
          </p>
        </div>
      )}
    </div>
  );
}
