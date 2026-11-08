'use client';
// The Human Advantage job database: filterable list, rankings, top-100 profiles, capability framework and method.
import { useMemo, useState } from 'react';
import { ROLES, INDUSTRIES, GROUPS, STATS, rankings, top100, profile, type Role } from '@/lib/humanJobs.ts';
import { CAPABILITIES, CAP_GROUPS, capName, type CapGroup } from '@/lib/humanJobsFramework.ts';
import s from './HumanJobs.module.css';

type Tab = 'db' | 'rank' | 'top' | 'caps' | 'method';
const TABS: [Tab, string][] = [
  ['db', 'Database'],
  ['rank', 'Rankings'],
  ['top', 'Top 100 profiles'],
  ['caps', '55 capabilities'],
  ['method', 'Method and sources'],
];

const PAGE = 40;
const DEMANDS = ['Very High', 'High', 'Medium', 'Low'];
const EMERGENCES = ['Already existing', 'Emerging', 'Speculative'];
const HORIZONS = ['2026–2027', '2028–2030', '2031+'];
const LEVELS = ['Entry', 'Intermediate', 'Specialist', 'Senior', 'Manager', 'Executive'];
const TYPES = ['Existing', 'Evolved', 'New'];

type Filters = {
  q: string;
  group: string;
  industry: string;
  type: string;
  emergence: string;
  demand: string;
  horizon: string;
  level: string;
  capGroup: string;
  cap: string;
  remote: boolean;
  freelance: boolean;
  changer: boolean;
  noDegree: boolean;
  sort: 'relevance' | 'demand' | 'name' | 'industry' | 'horizon';
};

const EMPTY: Filters = { q: '', group: '', industry: '', type: '', emergence: '', demand: '', horizon: '', level: '', capGroup: '', cap: '', remote: false, freelance: false, changer: false, noDegree: false, sort: 'relevance' };

function tagClass(r: Role) {
  return r.type === 'New' ? s.tNew : r.type === 'Evolved' ? s.tEvolved : s.tExisting;
}

function Tags({ r }: { r: Role }) {
  return (
    <span className={s.tags}>
      <span className={`${s.tag} ${tagClass(r)}`}>{r.type === 'Evolved' ? 'EVOLVED ROLE' : r.type === 'New' ? 'NEW ROLE' : 'EXISTING'}</span>
      {r.emergence !== 'Already existing' && <span className={`${s.tag} ${r.emergence === 'Emerging' ? s.tEmerging : s.tSpec}`}>{r.emergence.toUpperCase()}</span>}
      <span className={s.tag}>Demand: {r.demand}</span>
      <span className={s.tag}>{r.horizon}</span>
      <span className={s.tag}>{r.level}</span>
    </span>
  );
}

function Detail({ r, withProfile }: { r: Role; withProfile?: boolean }) {
  const p = withProfile ? profile(r) : null;
  const rows: [string, string][] = [
    ['Industry', r.industry],
    ['Existing role', r.existing],
    ['Proposed role', r.proposed],
    ['Role type', `${r.type} · ${r.emergence}`],
    ['Human capabilities', r.caps.map((c) => `${c}. ${capName(c)}`).join(' · ')],
    ['AI contribution', r.ai],
    ['Human responsibility', r.human],
    ['Verification', r.verify],
    ['Daily work', r.daily],
    ['Employer', r.employer],
    ['Demand outlook', r.demand],
    ['Emergence', r.emergence],
    ['Time horizon', r.horizon],
    ['Required skills', r.skills],
    ['Entry path', r.entry],
    ['Evidence', r.evidence],
    ['Confidence', r.confidence],
    ['Work style', [r.remote && 'Remote-friendly', r.freelance && 'Freelance-friendly', r.changer && 'Career-changer friendly', r.noDegree && 'No degree required'].filter(Boolean).join(' · ') || 'On site, employed'],
  ];
  return (
    <div className={s.detail}>
      <dl className={s.dl}>
        {rows.map(([k, v]) => (
          <div key={k} className={s.dlRow}>
            <dt>{k}</dt>
            <dd>{v}</dd>
          </div>
        ))}
      </dl>
      {p && (
        <div className={s.profile}>
          <h4>Career entry strategy</h4>
          <dl className={s.dl}>
            {(
              [
                ['Who should consider it', p.who],
                ['Natural transitions from', p.transitions],
                ['AI tools to learn', p.tools],
                ['Capabilities to strengthen', p.strengthen],
                ['Courses and credentials', p.credentials],
                ['Remote?', p.remote],
                ['Freelance?', p.freelance],
                ['Independent consultant?', p.consultant],
                ['Portfolio project', p.portfolio],
              ] as [string, string][]
            ).map(([k, v]) => (
              <div key={k} className={s.dlRow}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
            <div className={s.dlRow}>
              <dt>First 30 days</dt>
              <dd>
                <ol className={s.plan}>
                  {p.plan.map((x) => (
                    <li key={x}>{x}</li>
                  ))}
                </ol>
              </dd>
            </div>
          </dl>
        </div>
      )}
    </div>
  );
}

function RoleItem({ r, rank, reason, withProfile }: { r: Role; rank?: number; reason?: string; withProfile?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <li className={s.item}>
      <button type="button" className={s.itemHead} onClick={() => setOpen(!open)} aria-expanded={open}>
        {rank !== undefined && <span className={s.rank}>{rank}</span>}
        <span className={s.itemMain}>
          <span className={s.itemTitle}>{r.label}</span>
          <span className={s.itemSub}>
            {r.industry} · {r.human}
          </span>
          {reason && <span className={s.reason}>{reason}</span>}
          <Tags r={r} />
        </span>
        <span className={s.chev} aria-hidden>
          {open ? '−' : '+'}
        </span>
      </button>
      {open && <Detail r={r} withProfile={withProfile} />}
    </li>
  );
}

function csv(roles: Role[]) {
  const cols: (keyof Role)[] = ['industry', 'existing', 'proposed', 'type', 'emergence', 'demand', 'horizon', 'level', 'ai', 'human', 'verify', 'daily', 'employer', 'skills', 'entry', 'evidence', 'confidence'];
  const esc = (v: unknown) => `"${String(v).replace(/"/g, '""')}"`;
  const lines = [[...cols, 'capabilities', 'remote', 'freelance', 'career_changer', 'no_degree'].join(',')];
  for (const r of roles) lines.push([...cols.map((c) => esc(r[c])), esc(r.caps.map(capName).join('; ')), r.remote, r.freelance, r.changer, r.noDegree].join(','));
  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'human-advantage-jobs.csv';
  a.click();
  URL.revokeObjectURL(a.href);
}

function Database() {
  const [f, setF] = useState<Filters>(EMPTY);
  const [shown, setShown] = useState(PAGE);
  const set = <K extends keyof Filters>(k: K, v: Filters[K]) => {
    setF((p) => ({ ...p, [k]: v, ...(k === 'group' ? { industry: '' } : {}), ...(k === 'capGroup' ? { cap: '' } : {}) }));
    setShown(PAGE);
  };

  const list = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    let out = ROLES.filter((r) => {
      if (f.group && r.group !== f.group) return false;
      if (f.industry && r.industry !== f.industry) return false;
      if (f.type && r.type !== f.type) return false;
      if (f.emergence && r.emergence !== f.emergence) return false;
      if (f.demand && r.demand !== f.demand) return false;
      if (f.horizon && r.horizon !== f.horizon) return false;
      if (f.level && r.level !== f.level) return false;
      if (f.capGroup && !r.caps.some((c) => CAPABILITIES[c - 1]?.group === f.capGroup)) return false;
      if (f.cap && !r.caps.includes(Number(f.cap))) return false;
      if (f.remote && !r.remote) return false;
      if (f.freelance && !r.freelance) return false;
      if (f.changer && !r.changer) return false;
      if (f.noDegree && !r.noDegree) return false;
      if (words.length) {
        const hay = `${r.label} ${r.industry} ${r.ai} ${r.human} ${r.verify} ${r.daily} ${r.skills} ${r.employer} ${r.caps.map(capName).join(' ')}`.toLowerCase();
        if (!words.every((w) => hay.includes(w))) return false;
      }
      return true;
    });
    const by = {
      demand: (a: Role, b: Role) => b.demandN - a.demandN || a.proposed.localeCompare(b.proposed),
      name: (a: Role, b: Role) => a.proposed.localeCompare(b.proposed),
      industry: (a: Role, b: Role) => a.industry.localeCompare(b.industry) || a.id - b.id,
      horizon: (a: Role, b: Role) => a.horizon.localeCompare(b.horizon) || b.demandN - a.demandN,
      relevance: (a: Role, b: Role) => {
        if (!q) return a.id - b.id;
        const sa = a.proposed.toLowerCase().includes(q) ? 0 : 1;
        const sb = b.proposed.toLowerCase().includes(q) ? 0 : 1;
        return sa - sb || b.demandN - a.demandN;
      },
    }[f.sort];
    out = [...out].sort(by);
    return out;
  }, [f]);

  const industries = INDUSTRIES.filter((i) => !f.group || i.group === f.group);
  const caps = CAPABILITIES.filter((c) => !f.capGroup || c.group === f.capGroup);
  const active = JSON.stringify(f) !== JSON.stringify(EMPTY);
  const counts = useMemo(() => {
    const c = { Existing: 0, Evolved: 0, New: 0 } as Record<string, number>;
    for (const r of list) c[r.type]++;
    return c;
  }, [list]);

  const sel = (k: keyof Filters, label: string, opts: (string | [string, string])[]) => (
    <label className={s.field}>
      <span>{label}</span>
      <select className={s.select} value={String(f[k])} onChange={(e) => set(k, e.target.value as never)}>
        <option value="">All</option>
        {opts.map((o) => {
          const [v, t] = Array.isArray(o) ? o : [o, o];
          return (
            <option key={v} value={v}>
              {t}
            </option>
          );
        })}
      </select>
    </label>
  );

  return (
    <div className={s.dbLayout}>
      <aside className={s.filters} aria-label="Filters">
        <label className={s.field}>
          <span>Search</span>
          <input className={s.input} type="search" placeholder="e.g. audit, nurse, deepfake" value={f.q} onChange={(e) => set('q', e.target.value)} />
        </label>
        {sel('group', 'Sector', GROUPS)}
        {sel('industry', 'Industry', industries.map((i) => [i.name, `${i.name} (${i.count})`] as [string, string]))}
        {sel('type', 'Role type', TYPES)}
        {sel('emergence', 'Evidence', EMERGENCES)}
        {sel('demand', 'Demand outlook', DEMANDS)}
        {sel('horizon', 'Time horizon', HORIZONS)}
        {sel('level', 'Level', LEVELS)}
        {sel('capGroup', 'Capability family', Object.entries(CAP_GROUPS).map(([k, v]) => [k, `${k}. ${v}`] as [string, string]))}
        {sel('cap', 'Capability', caps.map((c) => [String(c.id), `${c.id}. ${c.name}`] as [string, string]))}
        <fieldset className={s.checks}>
          <legend>Work style</legend>
          {(
            [
              ['remote', 'Remote-friendly'],
              ['freelance', 'Freelance-friendly'],
              ['changer', 'Career changers'],
              ['noDegree', 'No degree needed'],
            ] as [keyof Filters, string][]
          ).map(([k, t]) => (
            <label key={k}>
              <input type="checkbox" checked={Boolean(f[k])} onChange={(e) => set(k, e.target.checked as never)} /> {t}
            </label>
          ))}
        </fieldset>
        {active && (
          <button type="button" className={s.linkBtn} onClick={() => { setF(EMPTY); setShown(PAGE); }}>
            Clear all filters
          </button>
        )}
      </aside>
      <section className={s.results}>
        <div className={s.resultsBar}>
          <p className={s.count}>
            <b>{list.length}</b> roles · {counts.Evolved} evolved · {counts.New} new · {counts.Existing} existing
          </p>
          <div className={s.barRight}>
            <label className={s.inline}>
              Sort
              <select className={s.select} value={f.sort} onChange={(e) => set('sort', e.target.value as Filters['sort'])}>
                <option value="relevance">Relevance</option>
                <option value="demand">Demand</option>
                <option value="name">Name</option>
                <option value="industry">Industry</option>
                <option value="horizon">Time horizon</option>
              </select>
            </label>
            <button type="button" className={s.btn} onClick={() => csv(list)}>
              Export CSV
            </button>
          </div>
        </div>
        {list.length === 0 ? (
          <p className={s.empty}>No roles match these filters. Try removing one.</p>
        ) : (
          <ul className={s.list}>
            {list.slice(0, shown).map((r) => (
              <RoleItem key={r.id} r={r} />
            ))}
          </ul>
        )}
        {shown < list.length && (
          <button type="button" className={`${s.btn} ${s.more}`} onClick={() => setShown(shown + PAGE)}>
            Show {Math.min(PAGE, list.length - shown)} more of {list.length - shown}
          </button>
        )}
      </section>
    </div>
  );
}

function Rankings() {
  const all = useMemo(() => rankings(), []);
  const [key, setKey] = useState(all[0].key);
  const cur = all.find((r) => r.key === key) ?? all[0];
  return (
    <div>
      <div className={s.pills} role="tablist" aria-label="Ranking">
        {all.map((r, i) => (
          <button key={r.key} type="button" role="tab" aria-selected={r.key === key} className={`${s.pill} ${r.key === key ? s.pillOn : ''}`} onClick={() => setKey(r.key)}>
            {i + 1}. {r.name.replace('Top 50: ', '')}
          </button>
        ))}
      </div>
      <h3 className={s.h3}>{cur.name}</h3>
      <p className={s.note}>{cur.why}</p>
      <ul className={s.list}>
        {cur.roles.map((x, i) => (
          <RoleItem key={x.role.id} r={x.role} rank={i + 1} reason={x.reason} />
        ))}
      </ul>
    </div>
  );
}

function Top100() {
  const list = useMemo(() => top100(), []);
  return (
    <div>
      <p className={s.note}>
        The 100 strongest opportunities, ranked by demand outlook, strength of evidence and breadth of human capability. Open any role for its full record and a career entry strategy with a portfolio project and a 30-day plan.
      </p>
      <ul className={s.list}>
        {list.map((r, i) => (
          <RoleItem key={r.id} r={r} rank={i + 1} withProfile />
        ))}
      </ul>
    </div>
  );
}

function Capabilities() {
  return (
    <div>
      <p className={s.note}>
        AI can simulate many of these capabilities. The difference is a human exercising them with real responsibility, consequences, professional accountability or interpersonal trust. Capabilities 51–55 were added because the role analysis kept surfacing them.
      </p>
      {(Object.keys(CAP_GROUPS) as CapGroup[]).map((g) => (
        <section key={g} className={s.capGroup}>
          <h3 className={s.h3}>
            {g}. {CAP_GROUPS[g]}
          </h3>
          <div className={s.tableWrap}>
            <table className={s.table}>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Capability</th>
                  <th>What AI can do, and where it struggles</th>
                  <th>What the human exercises</th>
                  <th>Roles</th>
                </tr>
              </thead>
              <tbody>
                {CAPABILITIES.filter((c) => c.group === g).map((c) => (
                  <tr key={c.id}>
                    <td>{c.id}</td>
                    <td>
                      <b>{c.name}</b>
                    </td>
                    <td>{c.ai}</td>
                    <td>{c.human}</td>
                    <td>{ROLES.filter((r) => r.caps.includes(c.id)).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <section className={s.capGroup}>
        <h3 className={s.h3}>Capability to task matching</h3>
        <p className={s.note}>Each role is broken down by responsibility, not labelled “AI-proof”. Every record answers these questions:</p>
        <ul className={s.bullets}>
          <li><b>AI contribution</b>: tasks AI can already execute, or execute with supervision.</li>
          <li><b>Human responsibility</b>: tasks that need contextual judgment, real relationships, physical presence, or an accountable professional.</li>
          <li><b>Verification</b>: outputs that need independent human checking.</li>
          <li><b>Daily work</b>: what the professional actually does once AI handles execution.</li>
        </ul>
      </section>
    </div>
  );
}

function Method() {
  const byGroup = GROUPS.map((g) => ({ g, inds: INDUSTRIES.filter((i) => i.group === g) }));
  return (
    <div className={s.method}>
      <h3 className={s.h3}>How to read this database</h3>
      <ul className={s.bullets}>
        <li><b>[EXISTING]</b>: an established occupation with defined responsibilities.</li>
        <li><b>[EVOLVED ROLE]</b>: an existing occupation taking on new responsibilities because of AI, written as <i>Existing role → Evolved role</i>.</li>
        <li><b>[NEW ROLE]</b>: a new occupation or specialism created by AI adoption.</li>
        <li><b>[EMERGING]</b>: there are signs the role is appearing, but it is not yet a mature occupation.</li>
        <li><b>[SPECULATIVE]</b>: a plausible future role with no evidence of real adoption yet. Never read these as established jobs.</li>
      </ul>
      <h3 className={s.h3}>What this is and is not</h3>
      <p>
        This is a structured map of hypotheses, built from the research brief and published frameworks known up to mid-2026. Most proposed titles are working names that describe a set of responsibilities. They are not claims that employers advertise them under these exact titles.
        <b> No live job-posting search was run for this version</b>, and no demand figures are invented. “Demand outlook” is a qualitative judgment, and it is separate from how much human involvement the role needs. Check current job boards before making career decisions.
      </p>
      <p>
        Each evidence field separates <b>observed</b> facts (an occupation exists, or a law or standard requires human oversight) from <b>interpretation</b> and <b>prediction</b>. Confidence follows the evidence: High when the role already exists, Medium when it is emerging, Low when it is speculative.
      </p>
      <h3 className={s.h3}>Key reference frameworks</h3>
      <div className={s.tableWrap}>
        <table className={s.table}>
          <thead>
            <tr>
              <th>Source</th>
              <th>Date / geography</th>
              <th>What it establishes</th>
            </tr>
          </thead>
          <tbody>
            {[
              ['WEF Future of Jobs Report 2025', 'Jan 2025 · global employer survey', 'Employer expectations for job growth and decline and for skills change to 2030. Lists AI/big-data specialists and several frontline care and trade roles among the fastest growing.'],
              ['ILO, Generative AI and Jobs (2023; refined index 2025)', 'Global · task-exposure analysis', 'Clerical work is the most exposed. Most jobs are more likely to be augmented than automated.'],
              ['OECD Employment Outlook 2023 (AI and the labour market)', 'OECD countries · surveys and analysis', 'AI exposure is concentrated in high-skill occupations. Evidence on job quality and the need for human oversight.'],
              ['EU AI Act (Regulation 2024/1689)', 'EU · obligations phased in 2025–2027', 'Art. 14 human oversight for high-risk systems, deployer duties, AI literacy duty (Art. 4). This creates demand for oversight and compliance roles.'],
              ['NIST AI Risk Management Framework 1.0', 'US · Jan 2023', 'Voluntary governance functions (Govern, Map, Measure, Manage) that underpin AI governance and assurance roles.'],
              ['ISO/IEC 42001:2023', 'International standard', 'An AI management system standard that can be certified, which creates auditor and implementer roles.'],
              ['IAPP AI Governance Professional (AIGP)', 'Launched 2024 · global', 'An emerging professional credential for AI governance.'],
              ['C2PA Content Credentials', 'Industry standard · 2021 onward', 'Provenance standard behind authenticity and provenance roles.'],
              ['NYC Local Law 144', 'New York City · in force 2023', 'Bias audits required for automated employment decision tools.'],
              ['US DoD Directive 3000.09 (2023 update)', 'US', 'Requires appropriate levels of human judgment over the use of force in autonomous weapon systems.'],
              ['ABA Formal Opinion 512', 'US · July 2024', 'Lawyers stay responsible for verifying generative-AI output.'],
              ['BLS Occupational Outlook / O*NET', 'US · ongoing', 'Baseline definitions and outlooks for existing occupations (care, trades, health).'],
              ['WHO State of the World’s Nursing 2025', 'Global', 'A continuing nursing workforce shortage.'],
              ['SAG-AFTRA and WGA 2023 agreements', 'US entertainment', 'Consent and compensation rules for digital replicas and AI-written material.'],
              ['EU Platform Work Directive (2024)', 'EU', 'Human review of significant algorithmic management decisions.'],
            ].map(([a, b, c]) => (
              <tr key={a}>
                <td><b>{a}</b></td>
                <td>{b}</td>
                <td>{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h3 className={s.h3}>Outlook by horizon</h3>
      <ul className={s.bullets}>
        <li><b>2026–2027</b> ({ROLES.filter((r) => r.horizon === '2026–2027').length} roles): AI governance, assurance, model risk, escalation and appeals roles, AI-augmented clinical, legal and finance roles, and trades driven by electrification and data-centre build-out.</li>
        <li><b>2028–2030</b> ({ROLES.filter((r) => r.horizon === '2028–2030').length} roles): supervision of agent fleets and autonomous vehicles, synthetic-media investigation, AI liability, and the formalisation of new specialisms.</li>
        <li><b>2031+</b> ({ROLES.filter((r) => r.horizon === '2031+').length} roles): remote ship and vehicle operations, space traffic coordination, sovereign AI infrastructure, and responsibility officers. These are the most speculative.</li>
      </ul>
      <h3 className={s.h3}>Coverage</h3>
      <div className={s.coverage}>
        {byGroup.map(({ g, inds }) => (
          <div key={g}>
            <h4>{g}</h4>
            <ul>
              {inds.map((i) => (
                <li key={i.name}>
                  {i.name} <span className={s.dim}>({i.count})</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

export function HumanJobsBrowser() {
  const [tab, setTab] = useState<Tab>('db');
  return (
    <div className={s.root}>
      <header className={s.hero}>
        <p className={s.eyebrow}>Research volume 1</p>
        <h1 className={s.h1}>The Human Advantage job market</h1>
        <p className={s.lede}>
          AI may do the execution. People increasingly provide context, verification, judgment, trust, relationships, intervention and ownership of outcomes. Here are {STATS.roles} roles across {STATS.industries} industries where that difference creates work.
        </p>
        <div className={s.stats}>
          <div><b>{STATS.roles}</b><span>roles</span></div>
          <div><b>{STATS.industries}</b><span>industries</span></div>
          <div><b>{STATS.evolved}</b><span>evolved</span></div>
          <div><b>{STATS.newRoles}</b><span>new</span></div>
          <div><b>{STATS.existing}</b><span>existing</span></div>
        </div>
      </header>
      <nav className={s.tabs} role="tablist" aria-label="Sections">
        {TABS.map(([k, t]) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={`${s.tab} ${tab === k ? s.tabOn : ''}`} onClick={() => setTab(k)}>
            {t}
          </button>
        ))}
      </nav>
      {tab === 'db' && <Database />}
      {tab === 'rank' && <Rankings />}
      {tab === 'top' && <Top100 />}
      {tab === 'caps' && <Capabilities />}
      {tab === 'method' && <Method />}
    </div>
  );
}
