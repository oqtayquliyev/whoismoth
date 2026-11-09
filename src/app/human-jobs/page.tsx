import type { Metadata } from 'next';
import Link from 'next/link';
import { HumanJobsBrowser } from '@/components/HumanJobsBrowser.tsx';
import { ROLES as MARKET, careerText, type Role } from '@/lib/humanJobs.ts';
import { capName } from '@/lib/humanJobsFramework.ts';
import { GROUP_COLOR, YEARS, change, industries, liveCounts, outlook, remoteRoles, slugOf, type Live } from '@/lib/roleMarket.ts';
import { ROLES as CORE, lensFor } from '@/lib/roles.ts';
import { Spark } from '@/components/Spark.tsx';
import { IArrowUpRight, ISearch, IUsers } from '@/components/Icons.tsx';

export const metadata: Metadata = {
  title: 'Most in-demand remote jobs 2026–2027 · Role market',
  description: 'The remote roles growing fastest in 2026 and 2027, by industry: demand outlook to 2030, open projects and professionals for each role.',
  alternates: { canonical: '/human-jobs' },
};
export const dynamic = 'force-dynamic';

const pct = (n: number) => `${n > 0 ? '+' : ''}${n}%`;
const DEMAND: Record<string, { label: string; tone: string }> = {
  'Likely to expand': { label: 'Growing', tone: 'up' },
  'Highly specialized': { label: 'Specialist demand', tone: 'up' },
  'Relatively stable': { label: 'Stable', tone: 'flat' },
  'Insufficient evidence': { label: 'Unclear', tone: 'flat' },
  'Likely to contract': { label: 'Shrinking', tone: 'down' },
  'May disappear in some industries': { label: 'At risk', tone: 'down' },
};
const EXPO: Record<string, number> = { Low: 1, Moderate: 2, High: 3, 'Very high': 4 };
const EVID: Record<string, number> = { 'None found': 0, Weak: 1, Moderate: 2, Strong: 3 };

export default async function RoleMarketPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  if (sp.view === 'research') return <HumanJobsBrowser />;
  const live = await liveCounts();
  const role = sp.role ? MARKET.find((r) => String(r.id) === sp.role) : undefined;
  if (role) return <RoleDetail r={role} live={live} />;

  const all = industries(live);
  const industry = sp.industry ? all.find((i) => i.slug === sp.industry) : undefined;
  if (industry) return <IndustryView ind={industry} live={live} />;

  const q = sp.q?.trim().toLowerCase().slice(0, 60) ?? '';
  const group = sp.group && Object.keys(GROUP_COLOR).includes(sp.group) ? sp.group : '';
  const sort = sp.sort === 'growth' ? 'growth' : sp.sort === 'seats' ? 'seats' : 'roles';
  let list = all.filter((i) => (!group || i.group === group) && (!q || i.name.toLowerCase().includes(q) || i.roles.some((r) => r.title.toLowerCase().includes(q))));
  list = list.sort((a, b) => (sort === 'growth' ? change(b.series) - change(a.series) : sort === 'seats' ? b.openSeats - a.openSeats || b.roles.length - a.roles.length : b.roles.length - a.roles.length));
  const groups = [...new Set(all.map((i) => i.group))];
  const roles = remoteRoles();
  const growing = roles.filter((r) => r.impact === 'Likely to expand').length;
  const hot = [...roles].sort((a, b) => change(outlook(b)) - change(outlook(a))).slice(0, 8);
  const href = (o: Record<string, string>) => `/human-jobs?${new URLSearchParams({ ...(q ? { q } : {}), ...(group ? { group } : {}), ...(sort !== 'roles' ? { sort } : {}), ...o }).toString()}`;

  return (
    <div className="wrap section rm">
      <header className="rm-head">
        <div>
          <h1 className="rm-title">Role market</h1>
          <p className="rm-lead">Remote roles by industry. Pick one to start a project with it.</p>
        </div>
        <dl className="rm-kpis">
          <div>
            <dt>Roles</dt>
            <dd>{new Set(roles.map((r) => r.title)).size}</dd>
          </div>
          <div>
            <dt>Industries</dt>
            <dd>{all.length}</dd>
          </div>
          <div>
            <dt>Growing</dt>
            <dd className="up">{growing}</dd>
          </div>
        </dl>
      </header>

      <section className="rm-hot" aria-label="Fastest growing roles">
        <h2>Fastest growing</h2>
        <div className="rm-hot-row">
          {hot.map((r) => {
            const s = outlook(r);
            return (
              <Link key={r.id} href={`/human-jobs?role=${r.id}`} className="rm-hot-card" style={{ ['--c' as string]: CORE[lensFor(r.title)].color }}>
                <span className="rm-hot-t">{r.title}</span>
                <Spark values={s} width={110} height={34} color={CORE[lensFor(r.title)].color} />
                <b className="up">{pct(change(s))}</b>
              </Link>
            );
          })}
        </div>
      </section>

      <form className="rm-bar" action="/human-jobs" method="get" role="search">
        <label className="rm-search">
          <ISearch size={17} />
          <input name="q" defaultValue={q} placeholder="Search industries or roles" aria-label="Search the role market" />
        </label>
        {group ? <input type="hidden" name="group" value={group} /> : null}
        <label className="rm-sort">
          <span>Sort</span>
          <select name="sort" defaultValue={sort}>
            <option value="roles">Most roles</option>
            <option value="growth">Fastest growing</option>
            <option value="seats">Most open seats</option>
          </select>
        </label>
        <button className="btn btn-sm" type="submit">
          Apply
        </button>
      </form>
      <nav className="rm-groups" aria-label="Sectors">
        <Link className="chip" aria-current={!group ? 'page' : undefined} href={href({ group: '' })}>
          All
        </Link>
        {groups.map((g) => (
          <Link key={g} className="chip" aria-current={group === g ? 'page' : undefined} href={href({ group: g })}>
            <i className="rm-dot" style={{ background: GROUP_COLOR[g] }} />
            {g}
          </Link>
        ))}
      </nav>

      <div className="rm-grid">
        {list.map((i) => {
          const c = GROUP_COLOR[i.group] ?? '#3b5bdb';
          const ch = change(i.series);
          return (
            <Link key={i.slug} href={`/human-jobs?industry=${i.slug}`} className="rm-card">
              <div className="rm-card-top">
                <span className="rm-logo" style={{ background: `color-mix(in srgb, ${c} 12%, #fff)`, color: c }}>
                  {i.name[0]}
                </span>
                <span className="rm-card-id">
                  <b>{i.name}</b>
                  <span className="rm-roles-row">
                    <em style={{ color: c }}>{i.group}</em>
                    {i.roles.slice(0, 2).map((r) => (
                      <span key={r.id} className="rm-mini-chip">
                        <i style={{ background: CORE[lensFor(r.title)].color }} />
                        {r.title}
                      </span>
                    ))}
                    {i.roles.length > 2 ? <span className="rm-more">+{i.roles.length - 2}</span> : null}
                  </span>
                </span>
              </div>
              <div className="rm-card-mid">
                <div>
                  <span className="rm-k">Remote roles</span>
                  <span className="rm-big">
                    <b>{i.roles.length}</b>
                    <em className={i.expanding ? 'up' : 'flat'}>
                      {i.expanding ? `↑ ${i.expanding} growing` : 'stable'}
                    </em>
                  </span>
                </div>
                <span className="rm-spark">
                  <Spark values={i.series} color={c} />
                  <i>
                    2026–30 <b className={ch > 0 ? 'up' : ch < 0 ? 'down' : ''}>{pct(ch)}</b>
                  </i>
                </span>
              </div>
              <div className="rm-card-foot">
                <span>{i.openSeats ? `${i.openSeats} open seat${i.openSeats === 1 ? '' : 's'}` : 'No open seats yet'}</span>
                <span>{i.pros ? `${i.pros} professional${i.pros === 1 ? '' : 's'}` : 'Be the first professional'}</span>
              </div>
            </Link>
          );
        })}
      </div>
      {!list.length ? <div className="empty">No industry matches.</div> : null}
      <p className="rm-note">
        Outlook is an index (2026 = 100) built from each role’s labour-market forecast, not a count of jobs. <Link href="/human-jobs?view=research">Full research database</Link>
      </p>
    </div>
  );
}

function RoleCard({ r, live }: { r: Role; live: Live }) {
  const s = outlook(r);
  const c = CORE[lensFor(r.title)].color;
  const d = DEMAND[r.impact] ?? DEMAND['Insufficient evidence'];
  const seats = live.seats.get(r.title.toLowerCase()) ?? 0;
  const pros = live.pros.get(r.title.toLowerCase()) ?? 0;
  return (
    <article className="rc" style={{ ['--c' as string]: c }}>
      <Link href={`/human-jobs?role=${r.id}`} className="rc-main">
        <span className="rc-top">
          <span className="rc-logo">{r.title[0]}</span>
          <span className="rc-id">
            <b>{r.title}</b>
            <i>
              {r.level} · {r.freelance ? 'Freelance-friendly' : 'Remote'}
            </i>
          </span>
          <span className={`rc-pill ${d.tone}`}>{d.label}</span>
        </span>
        <span className="rc-mid">
          <Meter label="AI exposure" value={EXPO[r.exposure]} max={4} />
          <Meter label="Evidence" value={EVID[r.employerEvidence]} max={3} />
          <span className="rc-spark">
            <Spark values={s} width={96} height={34} color={c} />
            <b className={change(s) > 0 ? 'up' : change(s) < 0 ? 'down' : ''}>{pct(change(s))}</b>
          </span>
        </span>
      </Link>
      <footer className="rc-foot">
        <span>
          {seats} open · {pros} pros
        </span>
        <Link href={`/submit?role=${encodeURIComponent(r.title)}`} className="rc-cta">
          Start a table <IArrowUpRight size={15} />
        </Link>
      </footer>
    </article>
  );
}

function Meter({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <span className="meter">
      <i>{label}</i>
      <span>
        {Array.from({ length: max }, (_, k) => (
          <b key={k} className={k < value ? 'on' : ''} />
        ))}
      </span>
    </span>
  );
}

function IndustryView({ ind, live }: { ind: ReturnType<typeof industries>[number]; live: Live }) {
  const c = GROUP_COLOR[ind.group] ?? '#3b5bdb';
  const roles = [...ind.roles].sort((a, b) => change(outlook(b)) - change(outlook(a)));
  return (
    <div className="wrap section rm">
      <Link href="/human-jobs" className="rm-back">
        ← All industries
      </Link>
      <header className="rm-ind">
        <span className="rm-logo rm-logo-lg" style={{ background: `color-mix(in srgb, ${c} 12%, #fff)`, color: c }}>
          {ind.name[0]}
        </span>
        <div className="rm-ind-t">
          <p style={{ color: c }}>{ind.group}</p>
          <h1>{ind.name}</h1>
        </div>
        <dl className="rm-kpis">
          <div>
            <dt>Remote roles</dt>
            <dd>{ind.roles.length}</dd>
          </div>
          <div>
            <dt>Growing</dt>
            <dd className="up">{ind.expanding}</dd>
          </div>
          <div>
            <dt>Open seats</dt>
            <dd>{ind.openSeats}</dd>
          </div>
        </dl>
        <span className="rm-ind-spark">
          <Spark values={ind.series} width={220} height={64} color={c} />
          <i>
            Outlook 2026–2030 <b className="up">{pct(change(ind.series))}</b>
          </i>
        </span>
      </header>
      <div className="rc-grid">
        {roles.map((r) => (
          <RoleCard key={r.id} r={r} live={live} />
        ))}
      </div>
    </div>
  );
}

function RoleDetail({ r, live }: { r: Role; live: Live }) {
  const s = outlook(r);
  const c = CORE[lensFor(r.title)].color;
  const d = DEMAND[r.impact] ?? DEMAND['Insufficient evidence'];
  const seats = live.seats.get(r.title.toLowerCase()) ?? 0;
  const pros = live.pros.get(r.title.toLowerCase()) ?? 0;
  const related = remoteRoles().filter((x) => x.industry === r.industry && x.id !== r.id).slice(0, 6);
  const skills = r.skills.split(/,\s*/).filter(Boolean);
  return (
    <div className="wrap section rm rd" style={{ ['--c' as string]: c }}>
      <Link href={`/human-jobs?industry=${slugOf(r.industry)}`} className="rm-back">
        ← {r.industry}
      </Link>
      <header className="rd-head">
        <span className="rc-logo rd-logo">{r.title[0]}</span>
        <div className="rd-id">
          <h1>{r.title}</h1>
          <p>
            {r.industry} · {r.level} {r.remote ? '· Remote' : ''} {r.freelance ? '· Freelance-friendly' : ''}
          </p>
        </div>
        <div className="rd-cta">
          <Link className="btn btn-ink" href={`/submit?role=${encodeURIComponent(r.title)}`}>
            Start a table with this role
          </Link>
          <Link className="btn" href={`/pros?q=${encodeURIComponent(r.title)}`}>
            <IUsers size={16} /> Find professionals
          </Link>
        </div>
      </header>

      <div className="rd-kpis">
        <div className="rd-kpi rd-kpi-chart">
          <span className="rm-k">Demand outlook</span>
          <span className={`rc-pill ${d.tone}`}>{d.label}</span>
          <Spark values={s} width={260} height={70} color={c} />
          <span className="rd-years">
            {YEARS.map((y) => (
              <i key={y}>{y}</i>
            ))}
          </span>
        </div>
        <div className="rd-kpi">
          <span className="rm-k">AI exposure</span>
          <Gauge value={EXPO[r.exposure]} max={4} color={c} />
          <b>{r.exposure}</b>
        </div>
        <div className="rd-kpi">
          <span className="rm-k">Employer evidence</span>
          <Gauge value={EVID[r.employerEvidence]} max={3} color={c} />
          <b>{r.employerEvidence}</b>
        </div>
        <div className="rd-kpi">
          <span className="rm-k">On WhoIsMoth</span>
          <span className="rd-live">
            <b>{seats}</b> open seats
          </span>
          <span className="rd-live">
            <b>{pros}</b> professionals
          </span>
        </div>
      </div>

      <div className="rd-split">
        <div className="rd-col rd-ai">
          <span className="rd-col-k">AI does</span>
          <p>{r.ai}</p>
        </div>
        <div className="rd-col rd-human">
          <span className="rd-col-k">The professional owns</span>
          <p>{r.human}</p>
        </div>
        <div className="rd-col rd-verify">
          <span className="rd-col-k">The professional checks</span>
          <p>{r.verify}</p>
        </div>
      </div>

      <section className="rd-time" aria-label="How the work changes">
        {[
          { k: 'Now', t: r.automation.now },
          { k: '2027', t: r.automation.by2027 },
          { k: '2030', t: r.automation.by2030 },
        ].map((x, i) => (
          <div key={x.k} className="rd-step">
            <span className="rd-dot">{i + 1}</span>
            <b>{x.k}</b>
            <p>{x.t}</p>
          </div>
        ))}
      </section>

      <div className="rd-two">
        <section>
          <h2>A day in this role</h2>
          <p>{r.daily}</p>
          <h2>Skills</h2>
          <ul className="rd-chips">
            {skills.map((k) => (
              <li key={k}>{k}</li>
            ))}
          </ul>
          <h2>Human strengths</h2>
          <ul className="rd-chips rd-chips-soft">
            {r.caps.map((cap) => (
              <li key={cap}>{capName(cap)}</li>
            ))}
          </ul>
        </section>
        <aside className="rd-advice">
          <span className="rm-k">Career outlook</span>
          <p>{careerText(r)}</p>
          <Link className="btn btn-sm" href="/pro/setup">
            Offer this role
          </Link>
        </aside>
      </div>

      {related.length ? (
        <section>
          <h2 className="rd-h2">More in {r.industry}</h2>
          <div className="rc-grid">
            {related.map((x) => (
              <RoleCard key={x.id} r={x} live={live} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}

function Gauge({ value, max, color }: { value: number; max: number; color: string }) {
  const f = Math.max(0, Math.min(1, value / max));
  const a = Math.PI * (1 - f);
  const x = 50 + 40 * Math.cos(a);
  const y = 50 - 40 * Math.sin(a);
  return (
    <svg className="gauge" viewBox="0 0 100 56" width="120" height="68" aria-hidden="true">
      <path d="M10 50 A40 40 0 0 1 90 50" fill="none" stroke="#ececf0" strokeWidth="9" strokeLinecap="round" />
      {f > 0 ? <path d={`M10 50 A40 40 0 0 1 ${x.toFixed(1)} ${y.toFixed(1)}`} fill="none" stroke={color} strokeWidth="9" strokeLinecap="round" /> : null}
    </svg>
  );
}
