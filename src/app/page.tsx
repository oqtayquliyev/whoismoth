import Link from 'next/link';
import { listTables, upvotedSet } from '@/lib/tables.ts';
import { currentUser } from '@/lib/session.ts';
import { CATEGORIES, DEFAULT_TABLE, ROLES, ROLE_KEYS } from '@/lib/roles.ts';
import { TableRow } from '@/components/TableRow.tsx';
import { Sidebar } from '@/components/Sidebar.tsx';
import { HeroTable } from '@/components/TableSpinners.tsx';
import { Showcase } from '@/components/Showcase.tsx';

export const dynamic = 'force-dynamic';

const HERO_PEOPLE = ['Mira Okafor', 'Theo Lind', 'Carmen Ruiz', 'Dev Malhotra', 'Josh Whitaker'];
const HERO_REWARDS = [2500, 1500, 3000, 2000, 1000];
const DEMO = DEFAULT_TABLE.map((role, i) => ({
  id: `demo-${i}`,
  role,
  open: true,
  judgeName: HERO_PEOPLE[i],
  person: HERO_PEOPLE[i],
  rewardCents: HERO_REWARDS[i],
}));

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const sort = sp.sort === 'new' ? 'new' : 'top';
  const category = CATEGORIES.includes(sp.cat as never) ? sp.cat : undefined;
  const q = sp.q?.trim().slice(0, 60) || undefined;
  const user = await currentUser();
  const [tables, votes] = await Promise.all([listTables({ sort, category, q, limit: 40 }), upvotedSet(user?.id ?? null)]);
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { sort: sort === 'new' ? 'new' : undefined, cat: category, q, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}` : '/';
  };
  const back = href({});

  return (
    <>
      {!q && !category ? (
        <section className="hero">
          <div className="wrap hero-in">
            <div>
              <h1 className="h1">Put your product on the table.</h1>
              <p className="lead" style={{ marginTop: 18 }}>
                Pick five seats from eleven roles: designer, copywriter, business analyst, breaker, real human, user, tester, humanizer and more.
                People pull up a chair, get paid in USD, and tell you what they actually think.
              </p>
              <div className="hero-cta">
                <Link href="/submit" className="btn btn-ember btn-lg">
                  Put a product on the table
                </Link>
                <Link href="/spin" className="btn btn-lg">
                  Take a seat
                </Link>
              </div>
              <div className="seat-legend" aria-label="Seats you can fill">
                {ROLE_KEYS.map((r) => (
                  <span key={r}>
                    <span className="role-dot" style={{ background: ROLES[r].color }} />
                    {ROLES[r].name}
                  </span>
                ))}
              </div>
            </div>
            <HeroTable seats={DEMO} />
          </div>
        </section>
      ) : null}

      {!q && !category ? <Showcase /> : null}

      <div className="wrap section grid-main">
        <section aria-labelledby="list-title">
          <div className="row spread row-wrap" style={{ marginBottom: 12 }}>
            <h2 id="list-title" className="list-title">
              {q ? `Tables matching “${q}”` : category ? `${category} tables` : 'Tables open today'}
            </h2>
            <nav className="row" style={{ ['--gap' as string]: '4px' }} aria-label="Sort">
              <Link className="chip" aria-current={sort === 'top' ? 'page' : undefined} href={href({ sort: undefined })}>
                Top
              </Link>
              <Link className="chip" aria-current={sort === 'new' ? 'page' : undefined} href={href({ sort: 'new' })}>
                Newest
              </Link>
            </nav>
          </div>
          <nav className="chips" style={{ marginBottom: 12 }} aria-label="Categories">
            <Link className="chip" aria-current={!category ? 'page' : undefined} href={href({ cat: undefined })}>
              All
            </Link>
            {CATEGORIES.map((c) => (
              <Link key={c} className="chip" aria-current={category === c ? 'page' : undefined} href={href({ cat: c })}>
                {c}
              </Link>
            ))}
          </nav>
          {tables.length ? (
            <div>
              {tables.map((t, i) => (
                <TableRow key={t.product.id} card={t} rank={sort === 'top' && !q ? i + 1 : undefined} upvoted={votes.has(t.product.id)} back={back} />
              ))}
            </div>
          ) : (
            <div className="empty" style={{ marginTop: 16 }}>
              <h3 className="h3">{q || category ? 'No open tables match' : 'The room is empty'}</h3>
              <p className="small">{q || category ? 'Try another search or category.' : 'Be the first: put your product on the table and pick your five seats.'}</p>
              <p style={{ marginTop: 14 }}>
                <Link className="btn btn-ember" href="/submit">
                  Put a product on the table
                </Link>
              </p>
            </div>
          )}
        </section>
        <Sidebar />
      </div>
    </>
  );
}
