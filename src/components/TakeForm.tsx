'use client';
import { ActionForm, SubmitButton } from './FormKit.tsx';
import { saveTakeAction, appealAction } from '@/app/actions/tables.ts';
import type { Role } from '@/lib/roles.ts';

export interface TakeDraft {
  headline: string;
  works: string;
  fixes: string;
  suggestion: string;
  score: number | null;
  basis: string;
  evidence_url: string;
  coi_declared: number;
}

export function TakeForm({ seatId, role, draft }: { seatId: string; role: Role; draft: TakeDraft | null }) {
  return (
    <ActionForm action={saveTakeAction} className="stack">
      <input type="hidden" name="seatId" value={seatId} />
      <label className="field">
        <span className="label">Your verdict in one line</span>
        <input className="input" name="headline" maxLength={140} defaultValue={draft?.headline ?? ''} placeholder="Clear idea, but onboarding hides the best feature" />
      </label>
      <label className="field">
        <span className="label">{role.form.works}</span>
        <textarea className="textarea" name="works" maxLength={2000} defaultValue={draft?.works ?? ''} />
      </label>
      <label className="field">
        <span className="label">{role.form.fixes}</span>
        <textarea className="textarea" name="fixes" maxLength={4000} defaultValue={draft?.fixes ?? ''} style={{ minHeight: 170 }} placeholder={'1. …\n2. …\n3. …'} />
        <span className="hint">One per line. Be specific: where it happens, what you saw, why it matters.</span>
      </label>
      <label className="field">
        <span className="label">{role.form.suggestion}</span>
        <textarea className="textarea" name="suggestion" maxLength={2000} defaultValue={draft?.suggestion ?? ''} />
        <span className="hint">{role.form.suggestionHint}</span>
      </label>
      <div className="row row-wrap" style={{ ['--gap' as string]: '14px', alignItems: 'flex-start' }}>
        <label className="field" style={{ width: 150, marginTop: 0 }}>
          <span className="label">Overall score</span>
          <select className="select" name="score" defaultValue={draft?.score ?? ''}>
            <option value="">–</option>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <option key={n} value={n}>
                {n} / 10
              </option>
            ))}
          </select>
        </label>
        <label className="field grow" style={{ minWidth: 200, marginTop: 0 }}>
          <span className="label">How did you form this take?</span>
          <select className="select" name="basis" defaultValue={draft?.basis ?? 'opinion'}>
            <option value="tested">I tested it hands-on</option>
            <option value="mixed">Partly tested, partly opinion</option>
            <option value="opinion">Opinion from looking at it</option>
          </select>
        </label>
      </div>
      <label className="field">
        <span className="label">Evidence link (optional)</span>
        <input className="input" name="evidenceUrl" maxLength={300} defaultValue={draft?.evidence_url ?? ''} placeholder="Loom, screenshot folder, Figma…" />
        <span className="hint">Required in spirit for tested findings: a recording or screenshots make your take hard to reject.</span>
      </label>
      <label className="check">
        <input type="checkbox" name="coi" defaultChecked={Boolean(draft?.coi_declared)} />
        <span>I have no undisclosed connection to this product or its competitors, and I only tested what the creator authorized.</span>
      </label>
      <div className="row row-wrap" style={{ ['--gap' as string]: '10px', marginTop: 22 }}>
        <SubmitButton name="intent" value="submit" pendingText="Submitting…">
          Submit take
        </SubmitButton>
        <SubmitButton name="intent" value="draft" className="btn" pendingText="Saving…">
          Save draft
        </SubmitButton>
      </div>
    </ActionForm>
  );
}

export function AppealForm({ seatId }: { seatId: string }) {
  return (
    <ActionForm action={appealAction} className="stack">
      <input type="hidden" name="seatId" value={seatId} />
      <label className="field">
        <span className="label small">Why does the rejection not match the published reasons?</span>
        <textarea className="textarea" name="reason" maxLength={1500} style={{ minHeight: 80 }} />
      </label>
      <SubmitButton className="btn btn-sm" pendingText="Sending…">
        Appeal to an admin
      </SubmitButton>
    </ActionForm>
  );
}
