import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { HxNav } from '@/components/human/HxNav.tsx';
import { HxSlow } from '@/components/human/HxSlow.tsx';
import { ActiveFilters, CompareBox, CompareProvider, Pager, RoleFilterPanel } from '@/components/human/RoleFilters.tsx';
import { budget, getProfile, hxIndex, industryList, searchRoles } from '@/lib/human/store.ts';
import { parseRoleFilters } from '@/lib/human/params.ts';
import { CLASS_LABEL, OUTLOOK_LABEL, TIMELINE_LABEL } from '@/lib/human/mapping.ts';
import { IMPORTANCE } from '@/lib/human/families.ts';
import { currentUser } from '@/lib/session.ts';

export const metadata: Metadata = {
  title: 'Role market · Filter roles by human capability',
  description: 'Filter hundreds of roles by the human capabilities they need, workforce outlook, AI impact, classification, timeline, industry and more.',
  alternates: { canonical: '/human-jobs/roles' },
};
export const dynamic = 'force-dynamic';

const LABELS = {
  out: OUTLOOK_LABEL,
  cls: CLASS_LABEL,
  tl: TIMELINE_LABEL,
  ai: { low: 'Low AI exposure', medium: 'Medium AI exposure', high: 'High AI exposure', automation: 'High task automation', accountability: 'High human accountability', physical: 'Significant physical intervention' },
  imp: { essential: 'Essential', valuable: 'Highly valuable', complementary: 'Complementary' },
  edu: { nodegree: 'No degree required', degree: 'Degree or licence typical' },
} as Record<string, Record<string, string>>;

export default async function RolesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const f = parseRoleFilters(sp);
  const data = await budget('role market', Promise.all([hxIndex(), industryList(), searchRoles({ ...f, size: 24 }), currentUser()]), 9000);
  if (!data) return <HxSlow active="roles" href="/human-jobs/roles" />;
  const [idx, inds, res, user] = data;
  const saved = user ? ((await budget('saved filters', getProfile(user.id), 3000))?.filters ?? null) || null : null;
  const capNames = Object.fromEntries((f.caps ?? []).map((c) => [c, idx.caps.get(c)?.name ?? c]));
  const labels = {
    ...LABELS,
    c: capNames,
    fam: Object.fromEntries(idx.families.map((x) => [x.id, x.name])),
    ind: Object.fromEntries(inds.map((i) => [i.industry_slug, i.industry])),
  };
  const pages = Math.max(1, Math.ceil(res.total / res.size));
  return (
    <>
      <HxNav active="roles" />
      <div className="wrap ha" style={{ gap: 18 }}>
        <header>
          <p className="ha-eyebrow">Role market</p>
          <h1 className="ha-h2" style={{ fontSize: 'clamp(1.6rem, 3vw, 2.1rem)' }}>
            Every researched role, filterable by the human capabilities it needs
          </h1>
          <p className="ha-lead" style={{ fontSize: '0.98rem' }}>
            Combine capabilities, outlook, AI impact, classification and industry. Shareable: the address bar always holds your filters.
          </p>
        </header>
        <Suspense>
          <div className="ha-db">
            <RoleFilterPanel
              options={{
                families: idx.families.map((x) => ({ v: x.id, label: x.name })),
                industries: inds.map((i) => ({ v: i.industry_slug, label: i.industry, n: Number(i.n) })),
                capNames,
              }}
              signedIn={Boolean(user)}
              saved={saved}
            />
            <section aria-label="Roles">
              <ActiveFilters labels={labels} total={res.total} />
              <CompareProvider>
                {!res.items.length ? (
                  <div className="ha-empty">
                    No role matches every filter. Remove a filter, or switch the capability combination to “Any of them”.{' '}
                    <Link className="ha-link" href="/human-jobs/roles">
                      Clear all filters
                    </Link>
                  </div>
                ) : null}
                <div className="ha-results">
                  {res.items.map((r) => {
                    const tone = r.outlook === 'growing' || r.outlook === 'specialized' ? 'up' : r.outlook === 'shrinking' || r.outlook === 'displaced' ? 'down' : '';
                    return (
                      <article key={r.id} className="ha-rrow">
                        <div>
                          <h3>
                            <Link href={`/human-jobs?role=${r.id}`}>{r.title}</Link>
                          </h3>
                          <p className="ha-role-sub">
                            <Link href={`/human-jobs?industry=${r.industry_slug}`}>{r.industry}</Link> · {r.level} · {Number(r.remote) ? 'Remote' : 'On site'}
                            {Number(r.freelance) ? ' · Freelance' : ''} · Evidence {r.evidence.toLowerCase()}
                          </p>
                        </div>
                        <div className="ha-rrow-side">
                          <span style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <span className={`ha-pill ${tone}`}>{OUTLOOK_LABEL[r.outlook]}</span>
                            <span className="ha-pill">AI {r.exposure.toLowerCase()}</span>
                            {r.classification !== 'existing' ? <span className={`ha-pill${r.classification === 'speculative' ? ' spec' : ''}`}>{CLASS_LABEL[r.classification]}</span> : null}
                          </span>
                          <CompareBox id={r.id} title={r.title} />
                        </div>
                        <ul className="hsk-chips hsk-xs" aria-label="Human capabilities">
                          {[...r.caps.filter((c) => c.picked), ...r.caps.filter((c) => !c.picked)].slice(0, 6).map((c) => (
                            <li key={c.id} className={c.picked ? 'picked' : ''}>
                              <Link href={`/human-jobs/capabilities/${c.id}`} title={IMPORTANCE[c.importance].label}>
                                {c.name}
                              </Link>
                            </li>
                          ))}
                          {r.caps.length > 6 ? <li className="hsk-more">+{r.caps.length - 6}</li> : null}
                        </ul>
                      </article>
                    );
                  })}
                </div>
                <Pager page={res.page} pages={pages} />
              </CompareProvider>
            </section>
          </div>
        </Suspense>
      </div>
    </>
  );
}
