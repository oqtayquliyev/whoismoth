// The searchable list of open tables, used on the home page ("On the table today") and on /tables.
// Each row shows a small round table with every profession and its pay around it.
import Link from 'next/link';
import { listTables, upvotedSet } from '@/lib/tables.ts';
import { CATEGORIES, ROLES, ROLE_KEYS, isRole, type RoleKey } from '@/lib/roles.ts';
import { TableRow } from './TableRow.tsx';
import { Showcase } from './Showcase.tsx';

// Quick searches shown by default: the kinds of product people most often put on a table.
const POPULAR = ['Pitch deck', 'Landing page', 'SaaS', 'Mobile app', 'Chrome extension', 'Onboarding', 'Checkout', 'Newsletter'];

export async function TableBrowser({ sp, basePath, userId, myRoles = [], heading }: { sp: Record<string, string | undefined>; basePath: '/' | '/tables'; userId: string | null; myRoles?: RoleKey[]; heading?: string }) {
  const sort = sp.sort === 'new' ? 'new' : 'top';
  const category = CATEGORIES.includes(sp.cat as never) ? sp.cat : undefined;
  const q = sp.q?.trim().slice(0, 60) || undefined;
  const role = isRole(sp.role) ? sp.role : undefined;
  const minCents = sp.min && /^\d{1,5}$/.test(sp.min) ? Number(sp.min) * 100 : undefined;
  const endsInDays = sp.ends && /^\d{1,3}$/.test(sp.ends) ? Number(sp.ends) : undefined;
  const mine = sp.mine === '1' && myRoles.length > 0;
  const filtered = Boolean(role || minCents || endsInDays || mine);
  const anyTables = (await listTables({ limit: 1 })).length > 0;
  let [tables, votes] = await Promise.all([listTables({ sort, category, q, limit: 40, role, minCents, endsInDays }), upvotedSet(userId)]);
  if (mine) tables = tables.filter((t) => t.seats.some((s) => s.status === 'open' && myRoles.includes(s.role)));
  const href = (over: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const merged = { sort: sort === 'new' ? 'new' : undefined, cat: category, q, role, min: minCents ? String(minCents / 100) : undefined, ends: endsInDays ? String(endsInDays) : undefined, mine: mine ? '1' : undefined, ...over };
    for (const [k, v] of Object.entries(merged)) if (v) p.set(k, v);
    const s = p.toString();
    return s ? `${basePath}?${s}` : basePath;
  };
  const back = href({});
  const title = heading ?? (q ? `Tables matching “${q}”` : category ? `${category} tables` : mine ? 'Tables that need your roles' : 'On the table today');
  const seatsOpen = tables.reduce((a, t) => a + t.seats.filter((s) => s.status === 'open').length, 0);

  return (
    <section aria-labelledby="list-title">
      <div className="row spread row-wrap" style={{ marginBottom: 10 }}>
        <div>
          <h2 id="list-title" className="list-title">
            {title}
          </h2>
          {tables.length ? (
            <p className="tiny muted" style={{ marginTop: 2 }}>
              {tables.length} table{tables.length === 1 ? '' : 's'} · {seatsOpen} open seat{seatsOpen === 1 ? '' : 's'}
            </p>
          ) : null}
        </div>
        <nav className="row" style={{ ['--gap' as string]: '4px' }} aria-label="Sort">
          <Link className="chip" aria-current={sort === 'top' ? 'page' : undefined} href={href({ sort: undefined })}>
            Top
          </Link>
          <Link className="chip" aria-current={sort === 'new' ? 'page' : undefined} href={href({ sort: 'new' })}>
            Newest
          </Link>
        </nav>
      </div>
      <form action={basePath} method="get" className="row" style={{ ['--gap' as string]: '8px', marginBottom: 10 }} role="search">
        {sort === 'new' ? <input type="hidden" name="sort" value="new" /> : null}
        {category ? <input type="hidden" name="cat" value={category} /> : null}
        {role ? <input type="hidden" name="role" value={role} /> : null}
        {minCents ? <input type="hidden" name="min" value={minCents / 100} /> : null}
        {endsInDays ? <input type="hidden" name="ends" value={endsInDays} /> : null}
        {mine ? <input type="hidden" name="mine" value="1" /> : null}
        <input className="input grow" name="q" defaultValue={q ?? ''} maxLength={60} placeholder="Search products, tags, roles…" aria-label="Search tables" />
        <button className="btn btn-sm" type="submit">
          Search
        </button>
        {q || category || filtered ? (
          <Link className="btn btn-sm btn-ghost" href={basePath}>
            Clear all
          </Link>
        ) : null}
      </form>
      <div className="chips chips-scroll" aria-label="Popular searches">
        <span className="tiny muted chip-label">Popular</span>
        {POPULAR.map((t) => (
          <Link key={t} className="chip" aria-current={q?.toLowerCase() === t.toLowerCase() ? 'page' : undefined} href={href({ q: q?.toLowerCase() === t.toLowerCase() ? undefined : t })}>
            {t}
          </Link>
        ))}
      </div>
      <nav className="chips chips-scroll" aria-label="Categories">
        <Link className="chip" aria-current={!category ? 'page' : undefined} href={href({ cat: undefined })}>
          All
        </Link>
        {CATEGORIES.map((c) => (
          <Link key={c} className="chip" aria-current={category === c ? 'page' : undefined} href={href({ cat: category === c ? undefined : c })}>
            {c}
          </Link>
        ))}
      </nav>
      <nav className="chips chips-scroll" style={{ marginBottom: 14 }} aria-label="Filters">
        <span className="tiny muted chip-label">Open seat</span>
        {myRoles.length ? (
          <Link className="chip" aria-current={mine ? 'page' : undefined} href={href({ mine: mine ? undefined : '1', role: undefined })}>
            My roles
          </Link>
        ) : null}
        {ROLE_KEYS.map((r) => (
          <Link key={r} className="chip" aria-current={role === r ? 'page' : undefined} href={href({ role: role === r ? undefined : r, mine: undefined })}>
            {ROLES[r].name}
          </Link>
        ))}
        <span className="chip-sep" aria-hidden="true" />
        <Link className="chip" aria-current={minCents === 2500 ? 'page' : undefined} href={href({ min: minCents === 2500 ? undefined : '25' })}>
          $25+ seat
        </Link>
        <Link className="chip" aria-current={minCents === 10000 ? 'page' : undefined} href={href({ min: minCents === 10000 ? undefined : '100' })}>
          $100+ seat
        </Link>
        <Link className="chip" aria-current={endsInDays === 3 ? 'page' : undefined} href={href({ ends: endsInDays === 3 ? undefined : '3' })}>
          Ends within 3 days
        </Link>
      </nav>
      {tables.length ? (
        <div>
          {tables.map((t, i) => (
            <TableRow key={t.product.id} card={t} rank={sort === 'top' && !q ? i + 1 : undefined} upvoted={votes.has(t.product.id)} back={back} />
          ))}
        </div>
      ) : !anyTables ? (
        <Showcase filter={{ role, minCents, q }} />
      ) : (
        <div className="empty" style={{ marginTop: 16 }}>
          <h3 className="h3">No open tables match</h3>
          <p className="small">Try another search or category.</p>
          <p style={{ marginTop: 14 }}>
            <Link className="btn btn-ember" href="/submit">
              Put a product on the table
            </Link>
          </p>
        </div>
      )}
    </section>
  );
}
