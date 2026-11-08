import type { Metadata } from 'next';
import Link from 'next/link';
import { listPros, type ProSort } from '@/lib/pros.ts';
import { ROLES, ROLE_KEYS, isRole } from '@/lib/roles.ts';
import { COUNTRIES } from '@/lib/countries.ts';
import { ProCardView } from '@/components/ProBits.tsx';

export const metadata: Metadata = { title: 'Find professionals' };
export const dynamic = 'force-dynamic';

const SORTS: [ProSort, string][] = [
  ['best', 'Best match'],
  ['earned', 'Most earned'],
  ['rate_low', 'Lowest price'],
  ['new', 'Newest'],
];

export default async function ProsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const role = isRole(sp.role) ? sp.role : undefined;
  const country = sp.country && COUNTRIES.some(([c]) => c === sp.country) ? sp.country : undefined;
  const sort = (SORTS.find(([k]) => k === sp.sort)?.[0] ?? 'best') as ProSort;
  const q = sp.q?.trim().slice(0, 60) || undefined;
  const spec = typeof sp.spec === 'string' ? sp.spec.trim().slice(0, 70) : '';
  const pros = await listPros({ q, role, country, sort, spec: spec || undefined });
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries({ q, spec: spec || undefined, role, country, sort: sort === 'best' ? undefined : sort, ...over })) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/pros?${s}` : '/pros';
  };
  return (
    <div className="wrap section">
      <h1 className="h1" style={{ fontSize: 'clamp(1.9rem, 4.6vw, 2.7rem)' }}>
        Find professionals
      </h1>
      <p className="lead" style={{ marginTop: 8 }}>
        Every profile has a LinkedIn link, a track record from real tables and a usual seat price. Invite someone with a seat link from your table.
      </p>
      <div className="pros-grid">
        <aside className="pros-filters card stack" style={{ ['--gap' as string]: '14px' }}>
          <form action="/pros" method="get" className="stack" style={{ ['--gap' as string]: '10px' }} role="search">
            {role ? <input type="hidden" name="role" value={role} /> : null}
            {spec ? <input type="hidden" name="spec" value={spec} /> : null}
            {sort !== 'best' ? <input type="hidden" name="sort" value={sort} /> : null}
            <label className="field" style={{ margin: 0 }}>
              <span className="label small">Search</span>
              <input className="input" name="q" defaultValue={q ?? ''} maxLength={60} placeholder="Skill, name or keyword" />
            </label>
            <label className="field" style={{ margin: 0 }}>
              <span className="label small">Location</span>
              <select className="select" name="country" defaultValue={country ?? ''}>
                <option value="">Anywhere</option>
                {COUNTRIES.map(([c, n]) => (
                  <option key={c} value={c}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <button className="btn btn-sm" type="submit">
              Apply
            </button>
          </form>
          <div>
            <span className="label small">Role</span>
            <div className="chips" style={{ marginTop: 6 }}>
              <Link className="chip" href={href({ role: undefined })} aria-current={!role ? 'page' : undefined}>
                Any
              </Link>
              {ROLE_KEYS.map((r) => (
                <Link key={r} className="chip" href={href({ role: role === r ? undefined : r })} aria-current={role === r ? 'page' : undefined}>
                  <span className="role-dot" style={{ background: ROLES[r].color }} />
                  {ROLES[r].name}
                </Link>
              ))}
            </div>
          </div>
        </aside>
        <section aria-label="Professionals">
          <div className="row spread row-wrap" style={{ marginBottom: 12 }}>
            <p className="small muted">
              {pros.length} professional{pros.length === 1 ? '' : 's'}
              {role ? ` · ${ROLES[role].name}` : ''}
              {spec ? ` · specialisation: ${spec}` : ''}
            </p>
            <nav className="chips" aria-label="Sort">
              {SORTS.map(([k, label]) => (
                <Link key={k} className="chip" href={href({ sort: k === 'best' ? undefined : k })} aria-current={sort === k ? 'page' : undefined}>
                  {label}
                </Link>
              ))}
            </nav>
          </div>
          {pros.length ? (
            <div className="stack" style={{ ['--gap' as string]: '12px' }}>
              {pros.map((c) => (
                <ProCardView key={c.id} c={c} />
              ))}
            </div>
          ) : (
            <div className="empty">
              <h3 className="h3">No professionals match yet</h3>
              <p className="small">Try another role or location. Are you a professional? Add your LinkedIn and roles to be listed here.</p>
              <p style={{ marginTop: 14 }}>
                <Link className="btn btn-ember" href="/pro/setup">
                  Create my professional profile
                </Link>
              </p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
