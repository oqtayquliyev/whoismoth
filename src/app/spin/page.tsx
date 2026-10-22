import Link from 'next/link';
import type { Metadata } from 'next';
import { currentUser } from '@/lib/session.ts';
import { spinCandidates, seatsFor, getProduct } from '@/lib/tables.ts';
import { ROLES, ROLE_KEYS, isRole } from '@/lib/roles.ts';
import { claimSeatAction } from '@/app/actions/tables.ts';
import { SpinRoulette, type SpinTable } from '@/components/TableSpinners.tsx';

export const metadata: Metadata = { title: 'Spin for a seat' };
export const dynamic = 'force-dynamic';

export default async function SpinPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role: roleParam } = await searchParams;
  const role = isRole(roleParam) ? roleParam : null;
  const user = await currentUser();
  const candidates = await spinCandidates(user?.id ?? null, role);
  const byProduct = new Map<string, number[]>();
  for (const c of candidates) byProduct.set(c.productId, [...(byProduct.get(c.productId) ?? []), c.position]);
  const ids = [...byProduct.keys()].sort(() => Math.random() - 0.5).slice(0, 30);
  const seats = await seatsFor(ids);
  const tables: SpinTable[] = [];
  for (const id of ids) {
    const p = await getProduct(id);
    if (!p) continue;
    tables.push({
      productId: id,
      slug: p.slug,
      name: p.name,
      tagline: p.tagline,
      funded: Boolean(p.funded_at),
      seats: (seats.get(id) ?? []).map((s) => ({ id: s.id, role: s.role, open: s.status === 'open', judgeName: s.judge_name, rewardCents: s.reward_cents, top: Boolean(s.is_top), terms: { mode: s.mode, evidence: s.evidence_req, criteria: s.criteria, deadline: p.deadline_at } })),
      candidates: byProduct.get(id) ?? [],
    });
  }

  return (
    <div className="wrap section" style={{ maxWidth: 620 }}>
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 5vw, 2.8rem)' }}>
          Spin the bottle
        </h1>
        <p className="lead" style={{ margin: '12px auto 0' }}>
          The bottle picks an open seat at a random table. Take it, write your take, and earn a spin bonus on approval.
        </p>
      </div>
      <nav className="chips" style={{ justifyContent: 'center', marginBottom: 18 }} aria-label="Only seats for">
        <Link className="chip" href="/spin" aria-current={!role ? 'page' : undefined}>
          Any seat
        </Link>
        {ROLE_KEYS.map((r) => (
          <Link key={r} className="chip" href={`/spin?role=${r}`} aria-current={role === r ? 'page' : undefined}>
            <span className="role-dot" style={{ background: ROLES[r].color }} />
            {ROLES[r].name}
          </Link>
        ))}
      </nav>
      <SpinRoulette tables={tables} claim={claimSeatAction} signedIn={Boolean(user)} />
    </div>
  );
}
