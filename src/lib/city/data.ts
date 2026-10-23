// Builds the city from real tables: every table is a store, its five seats are the five spots at the table inside.
// Private tables are only shown to their owner. Anonymous tables keep names hidden, like the table page.
import { listTables, maskSeats, effectiveStatus, type TableCard } from '../tables.ts';
import { ROLES, inWorkingOrder, type RoleKey } from '../roles.ts';
import { MAX_STORES } from './layout.ts';
import type { CitySeat, CityStore, CityTask } from './types.ts';
import { getDb } from '../db.ts';
import { cityDay, dayRange } from './time.ts';

const MIN_REAL_BEFORE_EXAMPLES = 8;

function seatStatus(s: TableCard['seats'][number]): CitySeat['status'] {
  const st = effectiveStatus(s);
  return st === 'open' || st === 'taken' || st === 'submitted' || st === 'revision' || st === 'approved' || st === 'rejected' ? st : 'open';
}

function hostOf(url: string): string {
  try {
    return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).host.replace(/^www\./, '');
  } catch {
    return '';
  }
}

function toStore(card: TableCard, viewerId: string | null, admin: boolean, locked: boolean, tasks: CityTask[] = []): CityStore {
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
    logoUrl: p.logo_id && (p.visibility === 'public' || viewerId === p.owner_id) ? `/api/uploads/${p.logo_id}` : null,
    brand: p.brand_color || '',
    approveSeats: Boolean(p.approve_seats),
    roomLimit: Number(p.room_limit) || 8,
    stage: p.stage,
    audience: p.audience,
    host: hostOf(p.url),
    brief: p.description.replace(/\s+/g, ' ').slice(0, 220),
    tasks,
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
      holdEnds: s.status === 'taken' ? s.hold_expires_at : null,
    })),
  };
}

const DEMO_CATEGORY: Record<string, string> = { Presentation: 'Productivity', Feature: 'Developer tools', 'AI-written copy': 'AI', Product: 'Consumer', 'Online store': 'E-commerce', 'Mobile app': 'Games' };

/** Brand colour, website and extra sample tasks for the example stores, so they look like real brands being managed. */
const DEMO_BRAND: Record<string, { color: string; host: string; stage: string; audience: string; tasks: { title: string; role: RoleKey | null; status: CityTask['status']; due: number }[] }> = {
  deck: { color: '#2f9e6b', host: 'fernlight.example', stage: 'Fundraising', audience: 'Seed investors', tasks: [{ title: 'Add a customer logo slide', role: 'designer', status: 'doing', due: 3 }, { title: 'Rewrite the ask slide', role: 'copywriter', status: 'todo', due: 6 }, { title: 'Check the pipeline numbers', role: 'analyst', status: 'done', due: 1 }] },
  checkout: { color: '#8a5a3a', host: 'brewhaus.example', stage: 'Beta', audience: 'Coffee subscribers', tasks: [{ title: 'Retest Safari after the fix', role: 'tester', status: 'review', due: 2 }, { title: 'Add a pause-subscription button', role: 'developer', status: 'doing', due: 5 }] },
  emails: { color: '#3b5bdb', host: 'pocketledger.example', stage: 'Launched', audience: 'New sign-ups', tasks: [{ title: 'Humanise email 4 and 5', role: 'humanizer', status: 'doing', due: 2 }, { title: 'Shorten all subject lines', role: 'copywriter', status: 'todo', due: 4 }] },
  app: { color: '#e0589a', host: 'stackbloom.example', stage: 'Beta', audience: 'Small teams', tasks: [{ title: 'Streak reminder wording', role: 'copywriter', status: 'todo', due: 4 }, { title: 'Day-one empty state', role: 'designer', status: 'doing', due: 3 }] },
  store: { color: '#2f9a5a', host: 'leafpost.example', stage: 'Launched', audience: 'Plant lovers', tasks: [{ title: 'Trust badges on checkout', role: 'designer', status: 'todo', due: 5 }, { title: 'Test card entry on mobile', role: 'tester', status: 'doing', due: 2 }] },
  fitness: { color: '#ff7a1a', host: 'ringrun.example', stage: 'Prototype', audience: 'Casual runners', tasks: [{ title: 'First-run onboarding review', role: 'user', status: 'review', due: 2 }, { title: 'Pricing page idea', role: 'strategist', status: 'todo', due: 7 }] },
};

async function demoStores(): Promise<CityStore[]> {
  const { JOBS } = await import('../../components/Showcase.tsx');
  const soon = new Date(Date.now() + 5 * 86_400_000).toISOString();
  return JOBS.map((j) => {
    const rows = inWorkingOrder(j.rows);
    const b = DEMO_BRAND[j.id];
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
      brand: b?.color ?? '',
      approveSeats: false,
      roomLimit: 8,
      stage: b?.stage ?? 'Beta',
      audience: b?.audience ?? 'Everyone',
      host: b?.host ?? '',
      brief: j.brief,
      tasks: (b?.tasks ?? []).map((t, i) => ({
        id: `demo-${j.id}-t${i}`,
        seatId: t.role ? (() => { const k = rows.findIndex((r) => r.role === t.role); return k >= 0 ? `demo-${j.id}-${k}` : null; })() : null,
        title: t.title,
        due: new Date(Date.now() + t.due * 86_400_000).toISOString().slice(0, 10),
        status: t.status,
      })),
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
        holdEnds: r.state === 'Writing' ? soon : null,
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
  const taskMap = new Map<string, CityTask[]>();
  if (cards.length) {
    const db = await getDb();
    const rows = await db.all<{ id: string; product_id: string; seat_id: string | null; title: string; due_at: string | null; status: CityTask['status'] }>(
      `SELECT id, product_id, seat_id, title, due_at, status FROM product_tasks WHERE product_id IN (${cards.map(() => '?').join(',')}) ORDER BY position ASC, created_at ASC`,
      cards.map((c) => c.product.id),
    );
    for (const r of rows) {
      const list = taskMap.get(r.product_id) ?? [];
      if (list.length < 12) list.push({ id: r.id, seatId: r.seat_id, title: r.title, due: r.due_at, status: r.status });
      taskMap.set(r.product_id, list);
    }
  }
  const stores = cards.map((c) => toStore(c, viewerId, admin, locks.has(c.product.id), taskMap.get(c.product.id) ?? []));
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

/** A seat link: which store (slug) and day it belongs to. Same visibility rules as storeDay. */
export async function seatStore(seatId: string, viewerId: string | null, admin: boolean): Promise<{ slug: string; day: string } | null> {
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(seatId)) return null;
  const db = await getDb();
  const r = await db.get<{ slug: string }>('SELECT p.slug AS slug FROM seats s JOIN products p ON p.id = s.product_id WHERE s.id = ?', [seatId]);
  if (!r) return null;
  const day = await storeDay(r.slug, viewerId, admin);
  return day ? { slug: r.slug, day } : null;
}

/** The viewer's own stores in every city, for the directory. */
export async function myStores(viewerId: string | null): Promise<{ slug: string; name: string; day: string }[]> {
  if (!viewerId) return [];
  const db = await getDb();
  const rows = await db.all<{ slug: string; name: string; created_at: string }>("SELECT slug, name, created_at FROM products WHERE owner_id = ? AND status <> 'hidden' ORDER BY created_at DESC LIMIT 30", [viewerId]);
  return rows.map((r) => ({ slug: r.slug, name: r.name, day: r.created_at.slice(0, 10) }));
}
