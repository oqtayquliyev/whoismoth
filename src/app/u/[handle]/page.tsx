import { contributionStats } from '@/lib/protocol.ts';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getProfileByHandle } from '@/lib/users.ts';
import { reputation } from '@/lib/takes.ts';
import { getDb } from '@/lib/db.ts';
import { ROLES, rankFor, type RoleKey } from '@/lib/roles.ts';
import { reviewerRecord, creatorRecord, creatorWarning } from '@/lib/records.ts';
import { badgesFor, trustFor } from '@/lib/trust.ts';
import { Avatar, RoleBadge, shortDate } from '@/components/ui.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const p = await getProfileByHandle((await params).handle);
  return { title: p ? `${p.name} (@${p.handle})` : 'Profile not found' };
}

export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const p = await getProfileByHandle((await params).handle);
  if (!p) notFound();
  const rep = await reputation(p.id);
  const stats = await contributionStats(p.id);
  const rec = await reviewerRecord(p.id);
  const crec = await creatorRecord(p.id);
  const warn = creatorWarning(crec);
  const badges = await badgesFor(p.id);
  const trust = await trustFor(p.id);
  const pctOf = (v: number | null) => (v === null ? '—' : `${Math.round(v * 100)}%`);
  const rank = rankFor(rep.xp);
  const prevMin = [0, 30, 100, 250, 600].filter((m) => m <= rep.xp).pop() ?? 0;
  const pct = rank.next ? Math.round(((rep.xp - prevMin) / (rank.next.at - prevMin)) * 100) : 100;
  const db = await getDb();
  const recent = await db.all<{ role: RoleKey; is_top: number; decided_at: string; name: string; slug: string }>(
    `SELECT s.role, s.is_top, s.decided_at, pr.name, pr.slug FROM seats s JOIN products pr ON pr.id = s.product_id
     WHERE s.judge_id = ? AND s.status = 'approved' AND pr.status <> 'hidden' AND pr.visibility = 'public' AND pr.anonymous = 0 ORDER BY s.decided_at DESC LIMIT 12`,
    [p.id],
  );
  const tables = await db.all<{ name: string; slug: string }>("SELECT name, slug FROM products WHERE owner_id = ? AND status IN ('open','closed') AND visibility = 'public' ORDER BY created_at DESC LIMIT 6", [p.id]);

  return (
    <div className="wrap section grid-main">
      <div className="stack" style={{ ['--gap' as string]: '32px' }}>
        <header className="row row-wrap" style={{ ['--gap' as string]: '18px' }}>
          <Avatar name={p.name} seed={p.handle} size={84} />
          <div className="grow">
            <h1 className="h2">{p.name}</h1>
            <p className="muted">
              @{p.handle} · joined {shortDate(p.created_at)}
            </p>
            {p.bio ? <p style={{ marginTop: 8, color: 'var(--ink-2)' }}>{p.bio}</p> : null}
            <div className="row row-wrap" style={{ ['--gap' as string]: '6px', marginTop: 10 }}>
              {p.skills.map((s) => (
                <span key={s} className="pill">
                  <span className="role-dot" style={{ background: ROLES[s].color }} />
                  {ROLES[s].name}
                </span>
              ))}
              <span className="pill">{trust.label}</span>
              {p.identity_verified_at ? <span className="pill pill-ok">Identity verified</span> : null}
              {badges.map((b) => (
                <span key={b} className="pill pill-ok">{ROLES[b as RoleKey]?.name ?? b} badge</span>
              ))}
              {p.portfolio_url ? (
                <a className="pill" href={p.portfolio_url} target="_blank" rel="noopener noreferrer nofollow ugc">
                  Portfolio
                </a>
              ) : null}
            </div>
          </div>
        </header>

        <section className="card stack" style={{ ['--gap' as string]: '10px' }}>
          <div className="row spread">
            <p className="h3">{rank.name}</p>
            <p className="num strong">{rep.xp} XP</p>
          </div>
          <div className="xpbar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label="Progress to next rank">
            <i style={{ width: `${pct}%` }} />
          </div>
          <p className="tiny muted">{rank.next ? `${rank.next.at - rep.xp} XP to ${rank.next.name}` : 'Top rank reached'}</p>
        </section>

        <section className="card stack" style={{ ['--gap' as string]: '8px' }}>
          <h2 className="h3">Contribution and review quality</h2>
          <p className="tiny muted">Kept separate: whether the work was done, and how useful it was. Neither depends on whether creators agreed with the opinion.</p>
          <div className="summary-row small">
            <span>Takes submitted</span>
            <b className="num">{stats.submitted}</b>
          </div>
          <div className="summary-row small">
            <span>Confirmed integrity violations</span>
            <b className="num">{stats.confirmedViolations}</b>
          </div>
          <div className="summary-row small">
            <span>Creator rubric ({stats.rated} rated)</span>
            <span className="num">
              {stats.rated ? `relevance ${stats.avg.relevance ?? '–'} · specific ${stats.avg.specific ?? '–'} · actionable ${stats.avg.actionable ?? '–'} · evidence ${stats.avg.evidence ?? '–'} (of 5)` : 'No ratings yet'}
            </span>
          </div>
        </section>

        <section className="card stack" style={{ ['--gap' as string]: '8px' }}>
          <h2 className="h3">Reviewer record</h2>
          <div className="summary-row small"><span>Approval rate</span><b className="num">{pctOf(rec.approvalRate)}</b></div>
          <div className="summary-row small"><span>Needed a revision</span><b className="num">{pctOf(rec.revisionRate)}</b></div>
          <div className="summary-row small"><span>Delivered on time</span><b className="num">{pctOf(rec.onTimeRate)}</b></div>
          <div className="summary-row small"><span>Seats let go after holding</span><b className="num">{rec.lapses}</b></div>
          <div className="summary-row small"><span>Average quality (of 5)</span><b className="num">{rec.avgQuality === null ? '—' : rec.avgQuality.toFixed(1)}</b></div>
        </section>

        {crec.tables ? (
          <section className="card stack" style={{ ['--gap' as string]: '8px' }}>
            <h2 className="h3">Creator decision record</h2>
            {warn ? <p className="notice notice-warn small">This creator {warn}.</p> : null}
            <div className="summary-row small"><span>Takes decided</span><b className="num">{crec.decisions}</b></div>
            <div className="summary-row small"><span>Rejection rate</span><b className="num">{pctOf(crec.rejectionRate)}</b></div>
            <div className="summary-row small"><span>Appeals overturned</span><b className="num">{crec.disputes ? `${crec.overturned} of ${crec.disputes}` : '—'}</b></div>
            <div className="summary-row small"><span>Median time to decide</span><b className="num">{crec.medianDecisionHours === null ? '—' : `${Math.round(crec.medianDecisionHours)} h`}</b></div>
            <div className="summary-row small"><span>Brief clarity / fairness ({crec.ratings} ratings)</span><b className="num">{crec.ratings ? `${crec.briefClear?.toFixed(1)} / ${crec.fair?.toFixed(1)}` : '—'}</b></div>
            <div className="summary-row small"><span>Tables funded</span><b className="num">{crec.fundedTables}</b></div>
          </section>
        ) : null}

        <section>
          <h2 className="h3" style={{ marginBottom: 12 }}>
            Reputation by seat
          </h2>
          {rep.byRole.length ? (
            <div className="dt-wrap">
              <table className="dt">
                <thead>
                  <tr>
                    <th>Seat</th>
                    <th className="r">XP</th>
                    <th className="r">Approved</th>
                    <th className="r">Approval rate</th>
                    <th className="r">Bottles</th>
                  </tr>
                </thead>
                <tbody>
                  {rep.byRole.map((r) => {
                    const decided = r.approved + r.rejected;
                    return (
                      <tr key={r.role}>
                        <td>
                          <span className="row" style={{ ['--gap' as string]: '8px' }}>
                            <RoleBadge role={r.role} size={22} />
                            {ROLES[r.role].name}
                          </span>
                        </td>
                        <td className="r num">{r.xp}</td>
                        <td className="r num">{r.approved}</td>
                        <td className="r num">{decided ? `${Math.round((r.approved / decided) * 100)}%` : '—'}</td>
                        <td className="r num">{r.top}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="empty small">No takes yet. Reputation is earned seat by seat: a great designer is not automatically a great security tester.</p>
          )}
        </section>

        {recent.length ? (
          <section>
            <h2 className="h3" style={{ marginBottom: 8 }}>
              Recent approved takes
            </h2>
            {recent.map((r, i) => (
              <Link key={i} href={`/p/${r.slug}`} className="trow" style={{ gridTemplateColumns: '28px minmax(0,1fr) auto', padding: '10px 12px' }}>
                <RoleBadge role={r.role} size={28} />
                <span className="strong">{r.name}</span>
                <span className="tiny muted">{r.is_top ? 'Got the bottle · ' : ''}{shortDate(r.decided_at)}</span>
              </Link>
            ))}
          </section>
        ) : null}
      </div>
      <aside className="stack" style={{ ['--gap' as string]: '16px' }}>
        <div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}>
          <div className="stat">
            <b>{rep.completed}</b>
            <span>Approved takes</span>
          </div>
          <div className="stat">
            <b>{rep.approvalRate === null ? '—' : `${Math.round(rep.approvalRate * 100)}%`}</b>
            <span>Approval rate</span>
          </div>
          <div className="stat">
            <b>{rep.tops}</b>
            <span>Bottles won</span>
          </div>
          <div className="stat">
            <b>{tables.length}</b>
            <span>Tables hosted</span>
          </div>
        </div>
        {tables.length ? (
          <div className="card small stack" style={{ ['--gap' as string]: '6px' }}>
            <p className="strong">Tables hosted</p>
            {tables.map((t) => (
              <Link key={t.slug} className="link" href={`/p/${t.slug}`}>
                {t.name}
              </Link>
            ))}
          </div>
        ) : null}
      </aside>
    </div>
  );
}
