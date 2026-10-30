import Link from 'next/link';
import type { Metadata } from 'next';
import { currentUser } from '@/lib/session.ts';
import { spinCandidates, seatsFor, getProduct, maskSeats } from '@/lib/tables.ts';
import { ROLES, ROLE_KEYS, isRole } from '@/lib/roles.ts';
import { claimSeatAction } from '@/app/actions/tables.ts';
import { getPricing } from '@/lib/settings.ts';
import { feesFor } from '@/lib/budget.ts';
import { SpinRoulette, type SpinTable } from '@/components/TableSpinners.tsx';

export const metadata: Metadata = { title: 'Spin for a seat' };
export const dynamic = 'force-dynamic';

export default async function SpinPage({ searchParams }: { searchParams: Promise<{ role?: string }> }) {
  const { role: roleParam } = await searchParams;
  const role = isRole(roleParam) ? roleParam : null;
  const user = await currentUser();
  const candidates = await spinCandidates(user?.id ?? null, role);
  const feeTiers = (await getPricing()).feeTiers;
  const byProduct = new Map<string, number[]>();
  // Seats are in working order (position 0 starts first). The bottle only points at the earliest step still open.
  for (const c of candidates) byProduct.set(c.productId, [Math.min(c.position, byProduct.get(c.productId)?.[0] ?? c.position)]);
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
      seats: maskSeats(seats.get(id) ?? [], p, user?.id ?? null, false, (r) => ROLES[r].name).map((s) => ({ id: s.id, role: s.role, open: s.status === 'open', judgeName: s.judge_name, rewardCents: s.reward_cents, top: Boolean(s.is_top), terms: { mode: s.mode, evidence: s.evidence_req, criteria: s.criteria, deadline: p.deadline_at, proFee: feesFor(p.reward_pool_cents, feeTiers).proPct } })),
      candidates: byProduct.get(id) ?? [],
    });
  }

  return (
    <div className="wrap section" >
      <div style={{ textAlign: 'center', marginBottom: 20 }}>
        <h1 className="h1" style={{ fontSize: 'clamp(2rem, 5vw, 2.8rem)' }}>
          Spin the bottle
        </h1>
        <p className="lead" style={{ margin: '12px auto 0' }}>
          The bottle picks a table and points at the step that needs a person next, in working order from plan to final user review. Take it and write your take.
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
