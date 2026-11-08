import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
import { isRole } from '@/lib/roles.ts';
import { Sidebar } from '@/components/Sidebar.tsx';
import { TableBrowser } from '@/components/TableBrowser.tsx';
import { LandingRoleSearch, type LandingRole } from '@/components/LandingRoleSearch.tsx';
import { getProfile } from '@/lib/users.ts';
import { ROLES as MARKET, STATS, views } from '@/lib/humanJobs.ts';

export const dynamic = 'force-dynamic';

// Hire-able roles: real, surviving work from the role market (no absorbed or speculative candidates).
function marketRoles(): { roles: LandingRole[]; groups: { name: string; count: number }[] } {
  const seen = new Set<string>();
  const roles: LandingRole[] = [];
  for (const r of MARKET) {
    if (r.type === 'Reclassified' || r.survival === 'Speculative') continue;
    const k = r.title.toLowerCase();
    if (seen.has(k)) continue;
    seen.add(k);
    roles.push({ title: r.title, industry: r.industry, group: r.group, impact: r.impact, outcome: r.outcome, evidence: r.employerEvidence });
  }
  const counts = new Map<string, number>();
  for (const r of roles) counts.set(r.group, (counts.get(r.group) ?? 0) + 1);
  return { roles, groups: [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count) };
}

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const profile = user ? await getProfile(user.id) : null;
  const searching = Boolean(sp.q || sp.cat || isRole(sp.role) || sp.min || sp.ends || sp.mine);
  const { roles, groups } = marketRoles();
  const growing = views().find((v) => v.key === 'grow')!.roles.filter((r) => r.employerEvidence === 'Strong' || r.employerEvidence === 'Moderate').slice(0, 12);

  return (
    <>
      {!searching ? (
        <>
          <section className="hero lp-hero">
            <div className="wrap">
              <p className="label small" style={{ color: 'var(--ember-ink)' }}>The human-advantage job market</p>
              <h1 className="h1 lp-title">Build a team from {roles.length} real roles. See who is on the work right now.</h1>
              <p className="lead lp-lead">
                Put a project on the table and add as many roles as it needs, from 3 to any number. Choose each one from the role market, or type a role that only your project has. Pay fixed prices or by the hour,
                pick who starts first (the <b>moth</b>), and run everything in one private workspace: board, chat, meetings, milestones and time.
              </p>
              <LandingRoleSearch roles={roles} groups={groups} />
              <div className="hero-cta" style={{ marginTop: 18 }}>
                <Link href="/submit" className="btn btn-ember btn-lg">
                  Put a project on the table
                </Link>
                <Link href="/tables" className="btn btn-lg">
                  + Sit at a table
                </Link>
                <Link href="/human-jobs" className="btn btn-lg">
                  Explore the role market
                </Link>
              </div>
            </div>
          </section>

          <section className="wrap section lp-grid">
            <div className="lp-card">
              <span className="lp-n">1</span>
              <h3>Any roles, any number</h3>
              <p>Start with 3 roles and add as many as the project needs. Search {STATS.roles} forecasted occupations across {STATS.industries} industries, or type your own unique role.</p>
            </div>
            <div className="lp-card">
              <span className="lp-n">2</span>
              <h3>The moth: who works now</h3>
              <p>You arrange the start order and choose who starts. Everyone sees who is on the task, who worked before, and who replaced whom.</p>
            </div>
            <div className="lp-card">
              <span className="lp-n">3</span>
              <h3>Hourly or fixed</h3>
              <p>Professionals list an hourly rate. Log hours and minutes and the amount is calculated automatically, capped at the seat budget. Or agree a fixed price.</p>
            </div>
            <div className="lp-card">
              <span className="lp-n">4</span>
              <h3>A private workspace per table</h3>
              <p>Your company name and logo, a board of contributors, a private chat with names, roles and contributions, meetings with a voice room, and milestones either side can propose.</p>
            </div>
          </section>

          <section className="wrap section">
            <div className="row spread" style={{ marginBottom: 12 }}>
              <h2 className="h2">Roles growing because of AI</h2>
              <Link className="link small strong" href="/human-jobs">See all forecasts →</Link>
            </div>
            <p className="muted small" style={{ marginBottom: 14 }}>Backed by observed employer evidence. Hire them for your table, or offer yourself in one.</p>
            <div className="lp-chips">
              {growing.map((r) => (
                <Link key={r.id} className="lp-chip" href={`/submit?role=${encodeURIComponent(r.title)}`}>
                  <b>{r.title}</b>
                  <span>{r.industry}</span>
                </Link>
              ))}
            </div>
          </section>
        </>
      ) : null}

      <div className="wrap section grid-main">
        <TableBrowser sp={sp} basePath="/" userId={user?.id ?? null} myRoles={profile?.skills ?? []} />
        <Sidebar />
      </div>
    </>
  );
}
