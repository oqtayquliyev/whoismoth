import Link from 'next/link';
import { hasPhoto } from '@/lib/photos.ts';
import { listTables, upvotedSet } from '@/lib/tables.ts';
import { currentUser } from '@/lib/session.ts';
import { CATEGORIES, ROLES, ROLE_KEYS, isRole } from '@/lib/roles.ts';
import { HERO_SCENARIOS } from '@/lib/people.ts';
import { TableRow } from '@/components/TableRow.tsx';
import { Sidebar } from '@/components/Sidebar.tsx';
import { HeroStory } from '@/components/HeroStory.tsx';
import { Showcase } from '@/components/Showcase.tsx';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const sort = sp.sort === 'new' ? 'new' : 'top';
  const category = CATEGORIES.includes(sp.cat as never) ? sp.cat : undefined;
  const q = sp.q?.trim().slice(0, 60) || undefined;
  const user = await currentUser();
  const role = isRole(sp.role) ? sp.role : undefined;
  const minCents = sp.min && /^\d{1,5}$/.test(sp.min) ? Number(sp.min) * 100 : undefined;
  const endsInDays = sp.ends && /^\d{1,3}$/.test(sp.ends) ? Number(sp.ends) : undefined;
  const paidOnly = sp.paid === '1';
  const filtered = Boolean(role || minCents || endsInDays || paidOnly);
  const [tables, votes] = await Promise.all([listTables({ sort, category, q, limit: 40, role, minCents, endsInDays, paidOnly }), upvotedSet(user?.id ?? null)]);
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { sort: sort === 'new' ? 'new' : undefined, cat: category, q, role, min: minCents ? String(minCents / 100) : undefined, ends: endsInDays ? String(endsInDays) : undefined, paid: paidOnly ? '1' : undefined, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `/?${s}` : '/';
  };
  const back = href({});

  return (
    <>
      {!q && !category && !filtered ? (
        <section className="hero">
          <div className="wrap hero-in">
            <div>
              <h1 className="h1">Put your product on the table.</h1>
              <p className="hero-sub">Set your price. Five specialists, worldwide, work it in order.</p>
              <p className="lead" style={{ marginTop: 14 }}>
                Add your product and build a small team: someone to plan, write, design, build and test it, and a real user to finish. The bottle points at who
                starts, and every person is paid the price you set once you approve their take.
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
                Two ways in: add your product and set a budget, or offer yourself as one of the five seats.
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
            <HeroStory scenarios={HERO_SCENARIOS.map((s) => ({ ...s, photos: s.seats.map((x) => hasPhoto(x.name)) }))} />
          </div>
        </section>
      ) : null}

      {!q && !category && !filtered ? (
        <div className="wrap">
          <ol className="how" style={{ margin: 0 }}>
            <li>
              <span className="how-n">1</span>
              <div>
                <b>Add your product, set your price</b>
                <p>Pick a goal (humanize, optimize or build). We suggest five roles in order, and you set what each seat pays. Any amount.</p>
              </div>
            </li>
            <li>
              <span className="how-n">2</span>
              <div>
                <b>The bottle picks who starts</b>
                <p>The team works in a logical order, from planning to writing, design, building and testing, ending with a real user.</p>
              </div>
            </li>
            <li>
              <span className="how-n">3</span>
              <div>
                <b>Approve, then everyone gets paid</b>
                <p>
                  You read every take. Each approved take is paid <em>the price you set</em>.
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
          <nav className="chips" style={{ marginBottom: 12 }} aria-label="Filters">
            <span className="tiny muted" style={{ alignSelf: 'center' }}>Open seat:</span>
            {ROLE_KEYS.map((r) => (
              <Link key={r} className="chip" aria-current={role === r ? 'page' : undefined} href={href({ role: role === r ? undefined : r })}>
                {ROLES[r].name}
              </Link>
            ))}
            <Link className="chip" aria-current={paidOnly ? 'page' : undefined} href={href({ paid: paidOnly ? undefined : '1' })}>
              Paid only
            </Link>
            <Link className="chip" aria-current={minCents === 2500 ? 'page' : undefined} href={href({ min: minCents === 2500 ? undefined : '25' })}>
              $25+
            </Link>
            <Link className="chip" aria-current={endsInDays === 3 ? 'page' : undefined} href={href({ ends: endsInDays === 3 ? undefined : '3' })}>
              Ends within 3 days
            </Link>
            {filtered ? (
              <Link className="chip" href={href({ role: undefined, min: undefined, ends: undefined, paid: undefined })}>
                Clear filters
              </Link>
            ) : null}
          </nav>
          {tables.length ? (
            <div>
              {tables.map((t, i) => (
                <TableRow key={t.product.id} card={t} rank={sort === 'top' && !q ? i + 1 : undefined} upvoted={votes.has(t.product.id)} back={back} />
              ))}
            </div>
          ) : q || category || filtered ? (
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
