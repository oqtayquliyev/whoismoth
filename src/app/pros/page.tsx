import type { Metadata } from 'next';
import Link from 'next/link';
import { listPros, countryName, type ProSort } from '@/lib/pros.ts';
import { COUNTRIES } from '@/lib/countries.ts';
import { specializationTitles } from '@/lib/humanJobs.ts';
import { money } from '@/lib/roles.ts';
import { Portrait } from '@/components/Portrait.tsx';
import { TrustStrip } from '@/components/TrustStrip.tsx';

export const metadata: Metadata = { title: 'Find talent' };
export const dynamic = 'force-dynamic';

const SORTS: [ProSort, string][] = [
  ['best', 'Best match'],
  ['earned', 'Most work done'],
  ['new', 'Newest'],
  ['rate_low', 'Lowest rate'],
];

export default async function ProsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const country = sp.country && COUNTRIES.some(([c]) => c === sp.country) ? sp.country : undefined;
  const sort = (SORTS.find(([k]) => k === sp.sort)?.[0] ?? 'best') as ProSort;
  const q = sp.q?.trim().slice(0, 60) || undefined;
  const spec = typeof sp.spec === 'string' ? sp.spec.trim().slice(0, 70) : '';
  const pros = await listPros({ q, country, sort, spec: spec || undefined });
  const specs = specializationTitles();
  const popular = ['Software Engineer', 'Registered Nurse', 'AI Governance Officer', 'UX Researcher', 'Accountant', 'Electrician', 'Copywriter', 'Data Analyst'].filter((t) => specs.some((x) => x.title === t));

  return (
    <div className="wrap section">
      <h1 className="h1" style={{ fontSize: 'clamp(1.9rem, 4.6vw, 2.6rem)' }}>
        Find talent
      </h1>
      <p className="lead" style={{ marginTop: 6 }}>
        Professionals in every role from the <Link className="link" href="/human-jobs">role market</Link>. Every profile is reviewed by WhoIsMoth and every payment is protected.
      </p>

      <form action="/pros" method="get" className="tl-search" role="search">
        <label className="tl-q">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
            <circle cx="11" cy="11" r="7" fill="none" stroke="currentColor" strokeWidth="2" />
            <path d="M20 20l-4-4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
          </svg>
          <span className="sr-only">Search by name or skill</span>
          <input name="q" defaultValue={q ?? ''} maxLength={60} placeholder="Search by name, skill or keyword" />
        </label>
        <label className="tl-f">
          <span className="sr-only">Role</span>
          <input name="spec" list="tl-specs" defaultValue={spec} maxLength={70} placeholder="Any role" />
          <datalist id="tl-specs">
            {specs.map((x) => (
              <option key={x.title} value={x.title} />
            ))}
          </datalist>
        </label>
        <label className="tl-f">
          <span className="sr-only">Location</span>
          <select name="country" defaultValue={country ?? ''}>
            <option value="">Any location</option>
            {COUNTRIES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label className="tl-f">
          <span className="sr-only">Sort</span>
          <select name="sort" defaultValue={sort}>
            {SORTS.map(([k, t]) => (
              <option key={k} value={k}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" className="btn btn-ember">
          Search
        </button>
      </form>
      <div className="tl-pop">
        <span className="tiny muted">Popular roles:</span>
        {popular.map((t) => (
          <Link key={t} href={`/pros?spec=${encodeURIComponent(t)}`} aria-current={spec === t ? 'page' : undefined}>
            {t}
          </Link>
        ))}
        {q || spec || country || sort !== 'best' ? (
          <Link href="/pros" className="tl-clear">
            Clear
          </Link>
        ) : null}
      </div>

      <p className="small muted" style={{ margin: '16px 0 12px' }}>
        {pros.length} professional{pros.length === 1 ? '' : 's'}
        {spec ? ` for “${spec}”` : ''}
        {country ? ` in ${countryName(country)}` : ''}
      </p>

      {pros.length ? (
        <div className="tl-grid">
          {pros.map((c) => {
            const rating = c.avgQuality !== null ? Math.min(5, Math.max(1, (c.avgQuality / 4) * 5)) : null;
            const tags = [...c.specializations].slice(0, 3);
            return (
              <article key={c.id} className="tl-card">
                <div className="tl-top">
                  <Portrait name={c.name} size={64} src={c.avatar_id ? `/api/uploads/${c.avatar_id}` : null} />
                  <div className="tl-id">
                    <b>{c.name}</b>
                    <span>{c.country ? countryName(c.country) : 'Remote'}</span>
                    <span className="tl-stats">
                      <b>{c.hourly_rate_cents ? `${money(c.hourly_rate_cents)}/hr` : c.rate_cents ? `from ${money(c.rate_cents)}` : 'Rate on request'}</b>
                      {rating !== null ? <span>★ {rating.toFixed(1)}</span> : <span className="tl-new">New</span>}
                      <span>{c.approved} job{c.approved === 1 ? '' : 's'}</span>
                    </span>
                  </div>
                </div>
                <p className="tl-bio">{c.headline ? `${c.headline}. ` : ''}{c.bio}</p>
                {tags.length ? (
                  <div className="tl-tags">
                    {tags.map((t) => (
                      <Link key={t} href={`/pros?spec=${encodeURIComponent(t)}`}>
                        {t}
                      </Link>
                    ))}
                  </div>
                ) : null}
                <Link className="tl-btn" href={`/u/${c.handle}`}>
                  See profile
                </Link>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="empty">
          <h3 className="h3">Nobody matches yet</h3>
          <p className="small">Try another role or location. Are you a professional? Pick up to 3 roles when you sign up to be listed here.</p>
        </div>
      )}
      <div style={{ marginTop: 32 }}>
        <TrustStrip />
      </div>
    </div>
  );
}
