import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import type { Metadata } from 'next';
import { getDb } from '@/lib/db.ts';
import { requireUser, isAdmin } from '@/lib/session.ts';
import { getProduct, effectiveStatus, type SeatRow } from '@/lib/tables.ts';
import { getTake } from '@/lib/takes.ts';
import { EVIDENCE, MODES, ROLES, XP, money } from '@/lib/roles.ts';
import { leaveSeatAction } from '@/app/actions/tables.ts';
import { TakeForm, AppealForm, FollowupForm } from '@/components/TakeForm.tsx';
import { getFollowup, parseTerms } from '@/lib/protocol.ts';
import { TakeView } from '@/components/TakeView.tsx';
import { IconExternal, RewardPill, RoleBadge, SeatStatusPill, timeLeft } from '@/components/ui.tsx';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Your seat', robots: { index: false } };

export default async function SeatPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | undefined>> }) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser(`/seat/${id}`);
  const db = await getDb();
  const seat = await db.get<SeatRow>('SELECT * FROM seats WHERE id = ?', [id]);
  if (!seat) notFound();
  const p = await getProduct(seat.product_id);
  if (!p) notFound();
  if (seat.judge_id !== user.id) {
    if (p.owner_id === user.id || (await isAdmin(user))) redirect(`/p/${p.slug}#seat-${seat.position}`);
    notFound();
  }
  const role = ROLES[seat.role];
  const take = await getTake(seat.id);
  const followup = await getFollowup(seat.id);
  const terms = parseTerms(seat.terms_snapshot) ?? { mode: seat.mode, evidence: seat.evidence_req, criteria: seat.criteria, rewardCents: seat.reward_cents, funded: Boolean(p.funded_at), deadline: p.deadline_at };
  const status = effectiveStatus(seat);
  const editable = (seat.status === 'taken' || seat.status === 'revision') && (p.status === 'open' || p.status === 'closed');
  const dispute = seat.status === 'rejected' ? await db.get<{ status: string; resolution_note: string }>('SELECT status, resolution_note FROM disputes WHERE seat_id = ?', [seat.id]) : undefined;

  return (
    <div className="wrap section">
      <Link href={`/p/${p.slug}`} className="small muted">
        {p.name}
      </Link>
      <header className="row row-wrap" style={{ ['--gap' as string]: '14px', margin: '10px 0 28px' }}>
        <RoleBadge role={seat.role} size={46} />
        <div className="grow">
          <h1 className="h2">Your {role.name.toLowerCase()} seat</h1>
          <p className="muted">{role.asks}</p>
        </div>
        <div className="row row-wrap" style={{ ['--gap' as string]: '8px' }}>
          <SeatStatusPill status={status} />
          <RewardPill cents={seat.reward_cents} funded={Boolean(p.funded_at)} />
        </div>
      </header>

      <div className="grid-main">
        <div className="stack" style={{ ['--gap' as string]: '18px' }}>
          {sp.new ? <p className="notice notice-ember">You have the seat. Time to write your take: {seat.hold_expires_at ? timeLeft(seat.hold_expires_at) : '48h left'}. After that the seat reopens for someone else.</p> : null}
          {sp.submitted ? <p className="notice notice-ok">Submitted. The creator approves it or asks for a revision; if they do nothing, it approves itself after 7 days.</p> : null}
          {seat.status === 'taken' && status === 'open' ? <p className="notice notice-warn">Your 48-hour hold ran out. You can still submit while nobody else takes this seat.</p> : null}
          {seat.status === 'taken' && status === 'taken' && !sp.new ? <p className="notice small">Time to submit: {seat.hold_expires_at ? timeLeft(seat.hold_expires_at) : ''}. Drafts save to your seat only; the creator sees nothing until you submit.</p> : null}
          {seat.status === 'revision' ? (
            <div className="notice notice-warn">
              <b>Revision requested:</b> {seat.decision_reason}
            </div>
          ) : null}
          {seat.status === 'approved' ? (
            <p className="notice notice-ok">
              Approved. +{XP.approvedTake} XP{seat.via_spin ? ` and +${XP.spinBonus} spin bonus` : ''}
              {seat.reward_cents && p.funded_at ? `, and ${money(seat.reward_cents)} added to your balance` : ''}.
              {seat.is_top ? ` You also got the bottle: +${XP.topTake} XP.` : ''}
            </p>
          ) : null}
          {seat.status === 'rejected' ? (
            <div className="card stack" style={{ ['--gap' as string]: '12px' }}>
              <p className="notice notice-bad">
                <b>Rejected:</b> {seat.decision_reason}
              </p>
              {dispute ? (
                <p className="small">
                  {dispute.status === 'open' ? 'Your appeal is with an admin.' : dispute.status === 'overturned' ? 'Your appeal was accepted.' : `Your appeal was reviewed and the rejection stands. ${dispute.resolution_note}`}
                </p>
              ) : (
                <AppealForm seatId={seat.id} />
              )}
            </div>
          ) : null}

          {followup && !followup.answered_at && seat.status !== 'taken' ? <FollowupForm seatId={seat.id} question={followup.question} /> : null}
          {followup?.answered_at ? <p className="notice notice-ok small">You answered the follow-up question. It is on your receipt.</p> : null}
          {editable ? (
            <div className="card">
              <TakeForm seatId={seat.id} role={role} draft={take} mode={terms.mode} evidence={terms.evidence} />
            </div>
          ) : take ? (
            <div className="card">
              <p className="small strong">Your take</p>
              <TakeView take={take} role={seat.role} />
            </div>
          ) : null}
        </div>

        <aside className="stack" style={{ ['--gap' as string]: '16px' }}>
          <div className="card stack" style={{ ['--gap' as string]: '10px' }}>
            <h2 className="h3">{p.name}</h2>
            <p className="small muted">{p.tagline}</p>
            <a className="btn btn-sm" href={p.url} target="_blank" rel="noopener noreferrer nofollow" style={{ alignSelf: 'flex-start' }}>
              Open the product <IconExternal />
            </a>
            <div className="small">
              <p className="strong">The creator asks</p>
              <p className="pre" style={{ color: 'var(--ink-2)' }}>
                {p.question}
              </p>
            </div>
            {p.instructions ? (
              <div className="small">
                <p className="strong">Instructions</p>
                <p className="pre" style={{ color: 'var(--ink-2)' }}>
                  {p.instructions}
                </p>
              </div>
            ) : null}
            {p.test_scope ? (
              <div className="small">
                <p className="strong">You may test</p>
                <p className="pre" style={{ color: 'var(--ink-2)' }}>
                  {p.test_scope}
                </p>
              </div>
            ) : null}
          </div>
          <div className="card small stack" style={{ ['--gap' as string]: '6px' }}>
            <p className="strong">Your terms</p>
            <p>
              <b>{MODES[terms.mode].name}.</b> {MODES[terms.mode].rule}
            </p>
            <p>
              <b>Evidence:</b> {EVIDENCE[terms.evidence].name}
            </p>
            <p>
              <b>Approved when:</b> {terms.criteria || `you deliver this: ${role.deliverable}`}
            </p>
            <p className="muted tiny">Accepted {seat.terms_accepted_at ? seat.terms_accepted_at.slice(0, 10) : ''}. These terms are fixed for this assignment.</p>
            <Link className="link" href={`/seat/${seat.id}/receipt`}>
              Your Contribution Receipt
            </Link>
          </div>
          <div className="card card-mist small stack" style={{ ['--gap' as string]: '8px' }}>
            <p className="strong">What this seat looks at</p>
            <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--ink-2)' }}>
              {role.looksAt.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
            <p>
              <b>Deliver:</b> {role.deliverable}
            </p>
            <p className="muted">About {role.minutes} minutes. Say what you tested and what is opinion.</p>
          </div>
          {seat.status === 'taken' ? (
            <form action={leaveSeatAction}>
              <input type="hidden" name="seatId" value={seat.id} />
              <button className="btn btn-ghost btn-sm btn-danger" type="submit">
                Give up this seat
              </button>
            </form>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
