import Link from 'next/link';
import { hasPhoto } from '@/lib/photos.ts';
import { listTables, upvotedSet } from '@/lib/tables.ts';
import { currentUser } from '@/lib/session.ts';
import { CATEGORIES, ROLES, ROLE_KEYS, type RoleKey } from '@/lib/roles.ts';
import { TableRow } from '@/components/TableRow.tsx';
import { Sidebar } from '@/components/Sidebar.tsx';
import { HeroStory } from '@/components/HeroStory.tsx';
import { Showcase } from '@/components/Showcase.tsx';

export const dynamic = 'force-dynamic';

const HERO: { role: RoleKey; name: string }[] = [
  { role: 'designer', name: 'Mira Okafor' },
  { role: 'copywriter', name: 'Theo Lind' },
  { role: 'breaker', name: 'Carmen Ruiz' },
  { role: 'tester', name: 'Dev Malhotra' },
  { role: 'human', name: 'Josh Whitaker' },
];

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
              <p className="hero-sub">You pay $25. Five real people tell you the truth.</p>
              <p className="lead" style={{ marginTop: 14 }}>
                Add your product and pick the roles you need: a designer, a copywriter, a tester, a security breaker, or just a normal human. Each person
                earns <b>$5</b> for a take you approve.
              </p>
              <div className="hero-cta">
                <Link href="/submit" className="btn btn-ember btn-lg">
                  Put a product on the table
                </Link>
                <Link href="/spin" className="btn btn-lg">
                  + Sit at a table
                </Link>
              </div>
              <p className="small muted" style={{ marginTop: 10 }}>
                Two ways in: add your product, or offer yourself as one of the five seats.
              </p>
              <div className="seat-legend" aria-label="Seats you can fill">
                {ROLE_KEYS.map((r) => (
                  <span key={r}>
                    <span className="role-dot" style={{ background: ROLES[r].color }} />
                    {ROLES[r].name}
                  </span>
                ))}
              </div>
            </div>
            <HeroStory people={HERO.map((h) => ({ ...h, photo: hasPhoto(h.name) }))} />
          </div>
        </section>
      ) : null}

      {!q && !category ? (
        <div className="wrap">
          <ol className="how" style={{ margin: 0 }}>
            <li>
              <span className="how-n">1</span>
              <div>
                <b>Add your product, pay $25</b>
                <p>Describe it and choose five roles. The money waits on the table until the work is done.</p>
              </div>
            </li>
            <li>
              <span className="how-n">2</span>
              <div>
                <b>Five people sit down</b>
                <p>Designers, testers, copywriters and real humans take a seat and write you one honest take each.</p>
              </div>
            </li>
            <li>
              <span className="how-n">3</span>
              <div>
                <b>Approve, then everyone gets paid</b>
                <p>
                  You read every take. Approved takes earn <em>$5 each</em>.
                </p>
              </div>
            </li>
          </ol>
        </div>
      ) : null}

      <div className="wrap section grid-main">
        <section aria-labelledby="list-title">
          {!q && !category ? <Showcase /> : null}
          <div className="row spread row-wrap" style={{ marginBottom: 12 }}>
            <h2 id="list-title" className="list-title">
              {q ? `Tables matching “${q}”` : category ? `${category} tables` : 'Fresh from the community'}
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
          ) : q || category ? (
            <div className="empty" style={{ marginTop: 16 }}>
              <h3 className="h3">No open tables match</h3>
              <p className="small">Try another search or category.</p>
              <p style={{ marginTop: 14 }}>
                <Link className="btn btn-ember" href="/submit">
                  Put a product on the table
                </Link>
              </p>
            </div>
          ) : null}
        </section>
        <Sidebar />
      </div>
    </>
  );
}
