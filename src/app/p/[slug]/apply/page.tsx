import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getProductBySlug, seatsFor, canViewProduct } from '@/lib/tables.ts';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { money, seatName } from '@/lib/roles.ts';
import { clientFacts } from '@/lib/jobView.ts';
import { clientCard, countryName } from '@/lib/pros.ts';
import { connectsFor } from '@/lib/connects.ts';
import { getDb } from '@/lib/db.ts';
import { timeLeft } from '@/components/ui.tsx';
import { seatColor } from '@/components/MiniTable.tsx';
import { IPin, IStar, IVerified } from '@/components/Icons.tsx';
import { ApplyForm } from '@/components/ApplyForm.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const p = await getProductBySlug((await params).slug);
  return { title: p ? `Apply · ${p.name}` : 'Apply' };
}

/** The application page: the project on top, a big proposal box below, Connects next to the submit button. */
export default async function ApplyPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ seat?: string }> }) {
  const { slug } = await params;
  const { seat: wanted } = await searchParams;
  const p = await getProductBySlug(slug);
  if (!p || p.status === 'hidden') notFound();
  const user = await currentUser();
  const here = `/p/${slug}/apply${wanted ? `?seat=${encodeURIComponent(wanted)}` : ''}`;
  if (!user) redirect(`/login?next=${encodeURIComponent(here)}`);
  if (!(await canViewProduct(p, user, await isAdmin(user)))) notFound();
  if (user.id === p.owner_id) redirect(`/p/${slug}`);

  const db = await getDb();
  const seats = (await seatsFor([p.id])).get(p.id) ?? [];
  const open = seats.filter((s) => s.status === 'open' && !s.skipped_at);
  const [facts, card, connects] = await Promise.all([clientFacts([p.owner_id]), clientCard(p.owner_id), connectsFor(user.id)]);
  const c = facts.get(p.owner_id);
  const seated = await db.get<{ id: string }>("SELECT id FROM seats WHERE product_id = ? AND judge_id = ? AND status <> 'open'", [p.id, user.id]);
  const sent = await db.get<{ seat_id: string; status: string }>("SELECT seat_id, status FROM seat_requests WHERE product_id = ? AND user_id = ? AND note <> '' ORDER BY created_at DESC", [p.id, user.id]);
  const closed = p.status !== 'open' || p.deadline_at <= new Date().toISOString();
  const budget = seats.reduce((a, s) => a + s.reward_cents, 0);

  return (
    <div className="wrap section ap">
      <Link className="link small" href={`/p/${slug}`}>
        ← Back to the project
      </Link>

      <section className="ap-job">
        <div className="ap-job-main">
          <p className="ap-kicker">
            {p.category} · {p.work_order === 'sequential' ? 'In order' : 'Flexible order'} · {p.status === 'open' ? timeLeft(p.deadline_at) : 'Closed'}
          </p>
          <h1 className="ap-title">{p.name}</h1>
          <p className="ap-desc pre">{p.description || p.tagline}</p>
          {p.question ? (
            <div className="ap-q">
              <b>The client’s main question</b>
              <p>{p.question}</p>
            </div>
          ) : null}
          <ul className="ap-roles">
            {seats.map((s) => (
              <li key={s.id} className={s.status === 'open' ? 'open' : 'filled'}>
                <i style={{ background: seatColor({ name: seatName(s) }) }} />
                <span>{seatName(s)}</span>
                <b>{s.pricing === 'hourly' && s.hourly_rate_cents ? `${money(s.hourly_rate_cents)}/h` : money(s.reward_cents)}</b>
                <em>{s.status === 'open' ? 'Open' : 'Filled'}</em>
              </li>
            ))}
          </ul>
        </div>
        <aside className="ap-job-side">
          <div>
            <span>Budget</span>
            <b>{money(budget)}</b>
          </div>
          <div className="ap-client">
            <b>About the client</b>
            {card ? <span>{card.shortName}</span> : null}
            <span>{c?.paymentVerified ? <><IVerified size={14} /> Payment verified</> : 'Payment unverified'}</span>
            {c?.rating != null ? (
              <span>
                <IStar size={14} /> {c.rating.toFixed(1)}
              </span>
            ) : null}
            {c?.hireRate != null ? <span className={c.hireRate >= 0.6 ? 'good' : 'bad'}>{Math.round(c.hireRate * 100)}% hire rate</span> : null}
            {c?.spentCents ? <span>{money(c.spentCents)} spent</span> : null}
            {c?.country ? (
              <span>
                <IPin size={14} /> {countryName(c.country)}
              </span>
            ) : null}
          </div>
        </aside>
      </section>

      {seated ? (
        <p className="notice notice-ok">
          You already have a seat here. <Link className="link" href={`/seat/${seated.id}`}>Open your seat</Link>
        </p>
      ) : sent ? (
        <p className="notice">
          You applied to this project{sent.status === 'pending' ? '. The client is reviewing your proposal.' : sent.status === 'approved' ? ' and the client said yes. Take the seat on the project page.' : '.'}{' '}
          <Link className="link" href={`/p/${slug}`}>Go to the project</Link>
        </p>
      ) : closed ? (
        <p className="notice">This project is not taking applications.</p>
      ) : !open.length ? (
        <p className="notice">All roles are filled.</p>
      ) : (
        <ApplyForm
          seats={open.map((s) => ({ id: s.id, name: seatName(s), pay: s.pricing === 'hourly' && s.hourly_rate_cents ? `${money(s.hourly_rate_cents)}/h · cap ${money(s.reward_cents)}` : `${money(s.reward_cents)} fixed` }))}
          initialSeat={open.some((s) => s.id === wanted) ? wanted! : open[0].id}
          connects={{ left: connects.left, total: connects.total, resets: new Date(connects.resetsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) }}
          needsApproval={Boolean(p.approve_seats)}
        />
      )}
    </div>
  );
}
