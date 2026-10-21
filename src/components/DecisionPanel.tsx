'use client';
import { ActionForm, SubmitButton } from './FormKit.tsx';
import { decideAction, passBottleAction } from '@/app/actions/tables.ts';

const REASONS: [string, string][] = [
  ['off_topic', 'Does not review this product or answer the seat’s question'],
  ['no_specifics', 'No specific, actionable findings'],
  ['copied', 'Copied or duplicated content'],
  ['not_tested', 'Claims testing that was not done'],
  ['abusive', 'Abusive or hateful content'],
];

export function DecisionPanel({ seatId, canRevise }: { seatId: string; canRevise: boolean }) {
  return (
    <ActionForm action={decideAction} className="card card-mist card-tight stack" id={`decide-${seatId}`}>
      <input type="hidden" name="seatId" value={seatId} />
      <p className="small strong">Your decision</p>
      <p className="tiny muted">Judge the take against the seat’s brief, not whether you agree. Negative feedback is not a reason to reject. Undecided takes approve themselves after 7 days.</p>
      <label className="field">
        <span className="label small">Note to the reviewer (needed for revision or rejection)</span>
        <textarea className="textarea" name="note" rows={2} style={{ minHeight: 64 }} placeholder="What is missing, specifically?" />
      </label>
      <label className="field">
        <span className="label small">Rejection reason (only if rejecting)</span>
        <select className="select" name="reason" defaultValue="off_topic">
          {REASONS.map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
      </label>
      <div className="row row-wrap" style={{ ['--gap' as string]: '8px' }}>
        <SubmitButton name="kind" value="approve" className="btn btn-ember btn-sm" pendingText="Saving…">
          Approve
        </SubmitButton>
        {canRevise ? (
          <SubmitButton name="kind" value="revision" className="btn btn-sm">
            Ask for revision
          </SubmitButton>
        ) : null}
        <SubmitButton name="kind" value="reject" className="btn btn-sm btn-danger">
          Reject
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function PassBottle({ seatId }: { seatId: string }) {
  return (
    <ActionForm action={passBottleAction}>
      <input type="hidden" name="seatId" value={seatId} />
      <SubmitButton className="btn btn-sm btn-ink" pendingText="Passing…">
        Pass the bottle to this take
      </SubmitButton>
    </ActionForm>
  );
}
