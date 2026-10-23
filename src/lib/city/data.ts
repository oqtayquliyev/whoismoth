// Builds the city from real tables: every table is a store, its five seats are the five spots at the table inside.
// Private tables are only shown to their owner. Anonymous tables keep names hidden, like the table page.
import { listTables, maskSeats, effectiveStatus, type TableCard } from '../tables.ts';
import { ROLES, inWorkingOrder, type RoleKey } from '../roles.ts';
import { MAX_STORES } from './layout.ts';
import type { CitySeat, CityStore } from './types.ts';
import { getDb } from '../db.ts';
import { cityDay, dayRange } from './time.ts';

const MIN_REAL_BEFORE_EXAMPLES = 8;

function seatStatus(s: TableCard['seats'][number]): CitySeat['status'] {
  const st = effectiveStatus(s);
  return st === 'open' || st === 'taken' || st === 'submitted' || st === 'revision' || st === 'approved' || st === 'rejected' ? st : 'open';
}

function toStore(card: TableCard, viewerId: string | null, admin: boolean, locked: boolean): CityStore {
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
    day: p.created_at.slice(0, 10),
    locked,
    member: viewerId === p.owner_id || admin || (viewerId !== null && card.seats.some((x) => x.judge_id === viewerId)),
    logoUrl: p.image_id && (p.visibility === 'public' || viewerId === p.owner_id) ? `/api/uploads/${p.image_id}` : null,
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

const DEMO_CATEGORY: Record<string, string> = { Presentation: 'Productivity', Feature: 'Developer tools', 'AI-written copy': 'AI', Product: 'Consumer', 'Online store': 'E-commerce', 'Mobile app': 'Games' };

async function demoStores(): Promise<CityStore[]> {
  const { JOBS } = await import('../../components/Showcase.tsx');
  const soon = new Date(Date.now() + 5 * 86_400_000).toISOString();
  return JOBS.map((j) => {
    const rows = inWorkingOrder(j.rows);
    return {
      id: `demo-${j.id}`,
      slug: `examples/${j.id}`,
      name: j.name,
      tagline: j.brief,
      question: j.brief,
      category: DEMO_CATEGORY[j.kind] ?? 'Other',
      state: 'open' as const,
      deadline: soon,
      poolCents: rows.reduce((a, r) => a + r.cents, 0),
      ownerName: j.owner,
      ownerHandle: '',
      mine: false,
      day: cityDay(),
      locked: false,
      member: false,
      logoUrl: null,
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

/** The city of one day: the tables created that day (UTC). Example stores only fill today's city while it is still young. */
export async function loadCity(viewerId: string | null, admin: boolean, day = cityDay()): Promise<CityStore[]> {
  const { from, to } = dayRange(day);
  const range = { createdFrom: from, createdBefore: to };
  const pub = await listTables({ status: ['open', 'closed'], sort: 'new', limit: MAX_STORES, ...range });
  const mine = viewerId ? await listTables({ ownerId: viewerId, status: ['awaiting_funding', 'open', 'closed'], sort: 'new', limit: 40, includePrivate: true, ...range }) : [];
  const seen = new Set<string>();
  const cards: TableCard[] = [];
  for (const c of [...mine, ...pub]) {
    if (seen.has(c.product.id) || c.product.status === 'hidden') continue;
    seen.add(c.product.id);
    cards.push(c);
  }
  let locks = new Set<string>();
  if (cards.length) {
    const db = await getDb();
    const rows = await db.all<{ product_id: string }>(`SELECT product_id FROM city_locks WHERE locked = 1 AND product_id IN (${cards.map(() => '?').join(',')})`, cards.map((c) => c.product.id));
    locks = new Set(rows.map((r) => r.product_id));
  }
  const stores = cards.map((c) => toStore(c, viewerId, admin, locks.has(c.product.id)));
  // The viewer's own stores first so they are easy to find, then live ones, then the rest.
  const rank = (s: CityStore) => (s.mine ? 0 : s.state === 'open' ? 1 : s.state === 'soon' ? 2 : 3);
  stores.sort((a, b) => rank(a) - rank(b));
  const real = stores.slice(0, MAX_STORES);
  if (day === cityDay() && real.filter((s) => s.state === 'open').length < MIN_REAL_BEFORE_EXAMPLES) real.push(...(await demoStores()).slice(0, Math.max(0, MAX_STORES - real.length)));
  return real;
}

/** The day a store stands in, so a link to one store lands in the right city. Null when the viewer may not see it. */
export async function storeDay(slug: string, viewerId: string | null, admin: boolean): Promise<string | null> {
  const db = await getDb();
  const p = await db.get<{ created_at: string; visibility: string; owner_id: string; status: string }>('SELECT created_at, visibility, owner_id, status FROM products WHERE slug = ?', [slug]);
  if (!p || p.status === 'hidden') return null;
  if (p.visibility !== 'public' && p.owner_id !== viewerId && !admin) return null;
  return p.created_at.slice(0, 10);
}

/** The viewer's own stores in every city, for the directory. */
export async function myStores(viewerId: string | null): Promise<{ slug: string; name: string; day: string }[]> {
  if (!viewerId) return [];
  const db = await getDb();
  const rows = await db.all<{ slug: string; name: string; created_at: string }>("SELECT slug, name, created_at FROM products WHERE owner_id = ? AND status <> 'hidden' ORDER BY created_at DESC LIMIT 30", [viewerId]);
  return rows.map((r) => ({ slug: r.slug, name: r.name, day: r.created_at.slice(0, 10) }));
}
