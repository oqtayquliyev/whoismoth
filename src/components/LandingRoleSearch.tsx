'use client';
// The big search on the landing page: find a role from the role market (or type your own) and put it on a table.
import { useMemo, useState } from 'react';
import Link from 'next/link';

export type LandingRole = { title: string; industry: string; group: string; impact: string; outcome: string; evidence: string };

const tone = (impact: string) => (impact === 'Likely to expand' ? 'lr-good' : impact === 'Likely to contract' || impact.startsWith('May disappear') ? 'lr-bad' : impact === 'Insufficient evidence' ? 'lr-warn' : 'lr-neutral');

export function LandingRoleSearch({ roles, groups }: { roles: LandingRole[]; groups: { name: string; count: number }[] }) {
  const [q, setQ] = useState('');
  const [group, setGroup] = useState('');
  const hits = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    return roles
      .filter((r) => (!group || r.group === group) && words.every((w) => `${r.title} ${r.industry}`.toLowerCase().includes(w)))
      .sort((a, b) => {
        const t = q.trim().toLowerCase();
        return (a.title.toLowerCase().startsWith(t) ? 0 : 1) - (b.title.toLowerCase().startsWith(t) ? 0 : 1) || a.title.localeCompare(b.title);
      })
      .slice(0, q || group ? 24 : 12);
  }, [q, group, roles]);
  const exact = roles.some((r) => r.title.toLowerCase() === q.trim().toLowerCase());
  const hire = (title: string) => `/submit?role=${encodeURIComponent(title)}`;
  return (
    <div className="lr">
      <label className="lr-search">
        <span className="sr-only">Find a role</span>
        <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden>
          <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Which role do you need? Try: brand designer, nurse, AI governance, electrician…" maxLength={70} />
      </label>
      <div className="lr-groups" role="group" aria-label="Sectors">
        <button type="button" className={!group ? 'on' : ''} onClick={() => setGroup('')}>All sectors</button>
        {groups.map((g) => (
          <button key={g.name} type="button" className={group === g.name ? 'on' : ''} onClick={() => setGroup(group === g.name ? '' : g.name)}>
            {g.name} <span>{g.count}</span>
          </button>
        ))}
      </div>
      <ul className="lr-list">
        {q.trim().length >= 3 && !exact ? (
          <li className="lr-own">
            <div>
              <b>“{q.trim()}”</b>
              <span>Your own role. Type any specialisation your project needs.</span>
            </div>
            <Link className="btn btn-sm btn-ember" href={hire(q.trim())}>Put it on a table</Link>
          </li>
        ) : null}
        {hits.map((r) => (
          <li key={r.title}>
            <div>
              <b>{r.title}</b>
              <span>
                {r.industry} · <i className={tone(r.impact)}>{r.impact.toLowerCase()}</i>
              </span>
            </div>
            <div className="lr-act">
              <Link className="link small" href={`/human-jobs?q=${encodeURIComponent(r.title)}`}>Forecast</Link>
              <Link className="link small" href={`/pros?spec=${encodeURIComponent(r.title)}`}>Find people</Link>
              <Link className="btn btn-sm" href={hire(r.title)}>Hire</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
