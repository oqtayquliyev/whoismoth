// Builds the city from real tables: every table is a store, its five seats are the five spots at the table inside.
// Private tables are only shown to their owner. Anonymous tables keep names hidden, like the table page.
import { listTables, maskSeats, effectiveStatus, type TableCard } from '../tables.ts';
import { ROLES, inWorkingOrder, type RoleKey } from '../roles.ts';
import { JOBS } from '../../components/Showcase.tsx';
import { MAX_STORES } from './layout.ts';
import type { CitySeat, CityStore } from './types.ts';

const MIN_REAL_BEFORE_EXAMPLES = 8;

function seatStatus(s: TableCard['seats'][number]): CitySeat['status'] {
  const st = effectiveStatus(s);
  return st === 'open' || st === 'taken' || st === 'submitted' || st === 'revision' || st === 'approved' || st === 'rejected' ? st : 'open';
}

function toStore(card: TableCard, viewerId: string | null, admin: boolean): CityStore {
  const p = card.product;
  const now = new Date().toISOString();
  const state: CityStore['state'] = p.status === 'awaiting_funding' ? 'soon' : p.status === 'open' && p.deadline_at > now ? 'open' : 'closed';
  const seats = maskSeats(card.seats, p, viewerId, admin, (r) => ROLES[r].name);
  const ordered = [...seats].sort((a, b) => a.position - b.position);
  const hideOwner = p.anonymous && viewerId !== p.owner_id && !admin;
  return {
    id: p.id,
    slug: p.slug,
    name: p.name,
    tagline: p.tagline,
    question: p.question,
    category: p.category,
    state,
    deadline: p.deadline_at,
    poolCents: p.reward_pool_cents,
    ownerName: hideOwner ? 'Anonymous creator' : card.ownerName,
    ownerHandle: hideOwner ? '' : card.ownerHandle,
    mine: viewerId === p.owner_id,
    demo: false,
    seats: ordered.map((s, i) => ({
      id: s.id,
      role: s.role,
      step: i + 1,
      status: seatStatus(s),
      cents: s.reward_cents,
      name: s.judge_id ? s.judge_name : null,
      handle: s.judge_id ? s.judge_handle : null,
      mine: Boolean(viewerId && s.judge_id === viewerId),
      mode: s.mode,
      evidence: s.evidence_req,
      criteria: s.criteria,
    })),
  };
}

function demoStores(): CityStore[] {
  const soon = new Date(Date.now() + 5 * 86_400_000).toISOString();
  return JOBS.map((j) => {
    const rows = inWorkingOrder(j.rows);
    return {
      id: `demo-${j.id}`,
      slug: `examples/${j.id}`,
      name: j.name,
      tagline: j.brief,
      question: j.brief,
      category: j.kind,
      state: 'open' as const,
      deadline: soon,
      poolCents: rows.reduce((a, r) => a + r.cents, 0),
      ownerName: j.owner,
      ownerHandle: '',
      mine: false,
      demo: true,
      seats: rows.map((r, i) => ({
        id: `demo-${j.id}-${i}`,
        role: r.role as RoleKey,
        step: i + 1,
        status: r.state === 'Open' ? ('open' as const) : r.state === 'Approved' ? ('approved' as const) : r.state === 'Take submitted' ? ('submitted' as const) : ('taken' as const),
        cents: r.cents,
        name: r.state === 'Open' ? null : r.person,
        handle: null,
        mine: false,
        mode: 'human_led',
        evidence: 'steps',
        criteria: ROLES[r.role as RoleKey].deliverable,
      })),
    };
  });
}

export async function loadCity(viewerId: string | null, admin: boolean): Promise<CityStore[]> {
  const pub = await listTables({ status: ['open', 'closed'], sort: 'new', limit: MAX_STORES });
  const mine = viewerId ? await listTables({ ownerId: viewerId, status: ['awaiting_funding', 'open', 'closed'], sort: 'new', limit: 40, includePrivate: true }) : [];
  const seen = new Set<string>();
  const stores: CityStore[] = [];
  for (const c of [...mine, ...pub]) {
    if (seen.has(c.product.id) || c.product.status === 'hidden') continue;
    seen.add(c.product.id);
    stores.push(toStore(c, viewerId, admin));
  }
  // The viewer's own stores first so they are easy to find, then live ones, then the rest.
  const rank = (s: CityStore) => (s.mine ? 0 : s.state === 'open' ? 1 : s.state === 'soon' ? 2 : 3);
  stores.sort((a, b) => rank(a) - rank(b));
  const real = stores.slice(0, MAX_STORES);
  if (real.filter((s) => s.state === 'open').length < MIN_REAL_BEFORE_EXAMPLES) real.push(...demoStores().slice(0, Math.max(0, MAX_STORES - real.length)));
  return real;
}
