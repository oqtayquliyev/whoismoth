import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getProfileByHandle } from '@/lib/users.ts';
import { reputation } from '@/lib/takes.ts';
import { getDb } from '@/lib/db.ts';
import { ROLES, ROLE_ORDER, rankFor, type RoleKey } from '@/lib/roles.ts';
import { reviewerRecord } from '@/lib/records.ts';
import { badgesFor, trustFor } from '@/lib/trust.ts';
import { countryName, isPro, proLabel } from '@/lib/pros.ts';
import { currentUser } from '@/lib/session.ts';
import { Avatar, RoleBadge, shortDate } from '@/components/ui.tsx';
import { LinkedInBadge, Stars, flagEmoji } from '@/components/ProBits.tsx';
import { SaveReviewerButton } from '@/components/WorkflowForms.tsx';
import { RoleIcon } from '@/components/RoleIcon.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ handle: string }> }): Promise<Metadata> {
  const p = await getProfileByHandle((await params).handle);
  return { title: p && isPro(p) ? `${p.name} · ${p.headline || 'Professional'}` : 'Profile' };
}

const usd = (c: number) => `$${(c / 100).toLocaleString('en-US', { maximumFractionDigits: c % 100 ? 2 : 0 })}`;

export default async function ProfilePage({ params }: { params: Promise<{ handle: string }> }) {
  const p = await getProfileByHandle((await params).handle);
  if (!p || p.is_test) notFound();
  const viewer = await currentUser();
  const own = viewer?.id === p.id;

  // Clients are private, like on Upwork: no public page, only a short record on their tables.
  if (!isPro(p)) {
    return (
      <div className="wrap wrap-narrow section" style={{ textAlign: 'center' }}>
        <Avatar name={p.name} seed={p.handle} size={72} />
        <h1 className="h2" style={{ marginTop: 14 }}>
          This profile is private
        </h1>
        <p className="muted" style={{ marginTop: 8 }}>
          Clients on WhoIsMoth do not have public profiles. Professionals see a short client record on each table instead.
        </p>
        {own ? (
          <p style={{ marginTop: 18 }}>
            <Link className="btn btn-ember" href="/pro/setup">
              Also work as a professional
            </Link>
          </p>
        ) : null}
      </div>
    );
  }

  const db = await getDb();
  const [rep, rec, badges, trust] = await Promise.all([reputation(p.id), reviewerRecord(p.id), badgesFor(p.id), trustFor(p.id)]);
  const earned = await db.get<{ total: number }>("SELECT COALESCE(SUM(amount_cents), 0) AS total FROM ledger_entries WHERE user_id = ? AND kind IN ('reward','reversal')", [p.id]);
  const history = await db.all<{ role: RoleKey; is_top: number; decided_at: string; name: string; slug: string; reward_cents: number; anonymous: number; visibility: string; q: number | null; headline: string | null }>(
    `SELECT s.role, s.is_top, s.decided_at, pr.name, pr.slug, s.reward_cents, pr.anonymous, pr.visibility,
       (SELECT (COALESCE(t.q_relevance,0) + COALESCE(t.q_specific,0) + COALESCE(t.q_actionable,0) + COALESCE(t.q_evidence,0)) / 4.0 FROM takes t WHERE t.seat_id = s.id AND t.q_relevance IS NOT NULL) AS q,
       (SELECT t.headline FROM takes t WHERE t.seat_id = s.id) AS headline
     FROM seats s JOIN products pr ON pr.id = s.product_id
     WHERE s.judge_id = ? AND s.status = 'approved' AND pr.status <> 'hidden' AND pr.is_test = 0 ORDER BY s.decided_at DESC LIMIT 20`,
    [p.id],
  );
  const saved = viewer && !own ? Boolean(await db.get('SELECT 1 AS x FROM saved_reviewers WHERE owner_id = ? AND reviewer_id = ?', [viewer.id, p.id])) : false;
  const viewerHasTables = viewer && !own ? Boolean(await db.get("SELECT 1 AS x FROM products WHERE owner_id = ? AND status IN ('open','awaiting_funding')", [viewer.id])) : false;
  const successRate = rec.approvalRate;
  const label = proLabel({ approved: rec.approved, successRate, identity_verified: Boolean(p.identity_verified_at) });
  const rank = rankFor(rep.xp);
  const langs = p.languages ? p.languages.split(',') : [];
  const back = `/u/${p.handle}`;

  return (
    <div className="wrap section">
      <section className="card prof-head">
        <div className="prof-id">
          <span className="pro-av">
            <Avatar name={p.name} seed={p.handle} size={96} />
            {p.available ? <span className="pro-dot pro-dot-lg" title="Available now" /> : null}
          </span>
          <div className="grow" style={{ minWidth: 0 }}>
            <h1 className="h2 prof-name">
              {p.name}
              <LinkedInBadge url={p.linkedin_url} size={22} />
            </h1>
            <p className="muted small">
              {p.country ? `${flagEmoji(p.country)} ${countryName(p.country)} · ` : ''}@{p.handle} · joined {shortDate(p.created_at)}
            </p>
            <div className="row row-wrap" style={{ ['--gap' as string]: '6px', marginTop: 8 }}>
              {label ? <span className="pill pill-ember">{label}</span> : null}
              {p.identity_verified_at ? <span className="pill pill-ok">ID verified</span> : null}
              <span className="pill">{trust.label} level</span>
              {p.available ? <span className="pill pill-ok">Available now</span> : <span className="pill">Not taking new tables</span>}
            </div>
          </div>
        </div>
        <div className="prof-cta">
          {own ? (
            <Link className="btn" href="/pro/setup">
              Edit profile
            </Link>
          ) : viewer ? (
            <>
              <SaveReviewerButton reviewerId={p.id} back={back} saved={saved} />
              {viewerHasTables ? <p className="tiny muted">Saved professionals can be invited to an open seat from your table page.</p> : null}
            </>
          ) : (
            <Link className="btn btn-ember" href={`/login?next=${encodeURIComponent(back)}`}>
              Sign in to invite
            </Link>
          )}
        </div>
      </section>

      <div className="grid-main" style={{ marginTop: 20 }}>
        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          <section className="card stack" style={{ ['--gap' as string]: '10px' }}>
            <div className="row spread row-wrap" style={{ alignItems: 'flex-start' }}>
              <h2 className="h2" style={{ fontSize: '1.4rem' }}>
                {p.headline || 'Professional'}
              </h2>
              <b className="pro-rate">
                {p.hourly_rate_cents ? `${usd(p.hourly_rate_cents)} / hour` : ''}
                {p.hourly_rate_cents && p.rate_cents ? ' · ' : ''}
                {p.rate_cents ? `from ${usd(p.rate_cents)} fixed` : ''}
              </b>
            </div>
            {p.specializations.length ? (
              <ul className="pro-roles" aria-label="Specialisations">
                {p.specializations.map((t) => (
                  <li key={t} className="pro-spec">
                    <a href={`/human-jobs?q=${encodeURIComponent(t)}`}>{t}</a>
                  </li>
                ))}
              </ul>
            ) : null}
            {p.bio ? (
              <p className="pre" style={{ color: 'var(--ink-2)' }}>
                {p.bio}
              </p>
            ) : (
              <p className="small muted">No overview yet.</p>
            )}
            <div>
              <span className="label small">Skills</span>
              <ul className="pro-skills" style={{ marginTop: 6 }}>
                {p.skills.map((r) => (
                  <li key={r} style={{ ['--c' as string]: ROLES[r].color }}>
                    <RoleIcon role={r} size={13} /> {ROLES[r].name}
                    {badges.includes(r) ? <span title="Role badge: 3+ approved takes"> ✓ badge</span> : null}
                  </li>
                ))}
              </ul>
            </div>
            {p.portfolio_url ? (
              <a className="link small" href={p.portfolio_url} target="_blank" rel="noopener noreferrer nofollow ugc">
                Portfolio ↗
              </a>
            ) : null}
          </section>

          <section className="card">
            <h2 className="h3" style={{ marginBottom: 10 }}>
              Work history
            </h2>
            {history.length ? (
              <ul className="work-list">
                {history.map((h, i) => {
                  const privateTable = h.visibility === 'private' || h.anonymous;
                  return (
                    <li key={i}>
                      <RoleBadge role={h.role} size={30} />
                      <div className="grow" style={{ minWidth: 0 }}>
                        <p className="strong">
                          {privateTable ? 'Private table' : <Link href={`/p/${h.slug}`}>{h.name}</Link>}
                          <span className="muted small"> · {ROLES[h.role].name}</span>
                        </p>
                        {h.headline && !privateTable ? <p className="small muted">“{h.headline}”</p> : null}
                        <p className="tiny muted">
                          {shortDate(h.decided_at)} {h.is_top ? '· got the bottle (best take)' : ''}
                        </p>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <b className="num">{usd(h.reward_cents)}</b>
                        <div>
                          <Stars value={h.q === null || h.q === undefined ? null : Number(h.q)} />
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="small muted">No completed tables yet. Every approved take shows up here with the client’s rating.</p>
            )}
          </section>

          <section className="card">
            <h2 className="h3" style={{ marginBottom: 10 }}>
              Track record by role
            </h2>
            {rep.byRole.length ? (
              <div className="dt-wrap">
                <table className="dt">
                  <thead>
                    <tr>
                      <th>Role</th>
                      <th className="r">Approved</th>
                      <th className="r">Success</th>
                      <th className="r">Best takes</th>
                      <th className="r">XP</th>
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
                              <span className="tiny muted">{ROLE_ORDER[r.role].step}</span>
                            </span>
                          </td>
                          <td className="r num">{r.approved}</td>
                          <td className="r num">{decided ? `${Math.round((r.approved / decided) * 100)}%` : '—'}</td>
                          <td className="r num">{r.top}</td>
                          <td className="r num">{r.xp}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="small muted">Reputation is earned seat by seat: a great designer is not automatically a great security tester.</p>
            )}
          </section>
        </div>

        <aside className="stack" style={{ ['--gap' as string]: '16px' }}>
          <div className="stats" style={{ gridTemplateColumns: '1fr 1fr' }}>
            <div className="stat">
              <b>{successRate === null ? 'New' : `${Math.round(successRate * 100)}%`}</b>
              <span>Job success</span>
            </div>
            <div className="stat">
              <b>{usd(Number(earned?.total ?? 0))}</b>
              <span>Total earned</span>
            </div>
            <div className="stat">
              <b>{rec.approved}</b>
              <span>Approved takes</span>
            </div>
            <div className="stat">
              <b>{rec.avgQuality === null ? '—' : rec.avgQuality.toFixed(1)}</b>
              <span>Client rating (of 5)</span>
            </div>
          </div>
          <div className="card small stack" style={{ ['--gap' as string]: '8px' }}>
            <div className="summary-row">
              <span className="muted">Experience</span>
              <b>{p.years_experience === null ? '—' : `${p.years_experience} years`}</b>
            </div>
            <div className="summary-row">
              <span className="muted">Languages</span>
              <span style={{ textAlign: 'right' }}>{langs.length ? langs.join(', ') : '—'}</span>
            </div>
            <div className="summary-row">
              <span className="muted">Delivered on time</span>
              <b>{rec.onTimeRate === null ? '—' : `${Math.round(rec.onTimeRate * 100)}%`}</b>
            </div>
            <div className="summary-row">
              <span className="muted">Needed a revision</span>
              <b>{rec.revisionRate === null ? '—' : `${Math.round(rec.revisionRate * 100)}%`}</b>
            </div>
            <div className="summary-row">
              <span className="muted">Moth rank</span>
              <b>
                {rank.name} · {rep.xp} XP
              </b>
            </div>
            <div className="summary-row">
              <span className="muted">LinkedIn</span>
              <a className="link" href={p.linkedin_url} target="_blank" rel="noopener noreferrer nofollow">
                View ↗
              </a>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
