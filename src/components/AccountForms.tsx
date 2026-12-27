'use client';
import { useRef, useState } from 'react';
import { ActionForm, SubmitButton } from './FormKit.tsx';
import { HoldToConfirm, ToggleSquash } from '@/components/motion/MotionPrimitives.tsx';
import { begin2faAction, confirm2faAction, deleteAccountAction, requestRefundAction, bugReportAction } from '@/app/actions/workflow.ts';

export function NotifySquashToggle({ defaultChecked }: { defaultChecked: boolean }) {
  const [on, setOn] = useState(defaultChecked);
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
      <input type="hidden" name="notifyEmail" value={on ? 'on' : ''} />
      <span style={{ fontSize: '0.84rem', color: 'var(--wm-ink-2)' }}>
        Email updates for orders and store activity
      </span>
      <ToggleSquash
        checked={on}
        onChange={setOn}
        label="Toggle email updates"
      />
    </div>
  );
}

export function TwoFactorForms({ enabled }: { enabled: boolean }) {
  if (enabled) return <p className="notice notice-ok small">Two-factor authentication is enabled for your account.</p>;
  return (
    <div className="stack">
      <ActionForm action={(prev, _fd) => begin2faAction(prev)} className="stack">
        <p className="small muted">Use an authenticator app (1Password, Authy, or Google Authenticator) for extra account protection.</p>
        <SubmitButton className="btn btn-sm" pendingText="Working…">
          Start setup
        </SubmitButton>
      </ActionForm>
      <ActionForm action={confirm2faAction} className="stack">
        <label className="field">
          <span className="label small">Then enter the 6-digit code to finish</span>
          <input className="input" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} style={{ width: 160 }} />
        </label>
        <SubmitButton className="btn btn-sm" pendingText="Checking…">
          Turn on
        </SubmitButton>
      </ActionForm>
    </div>
  );
}

export function DeleteAccountForm() {
  const formId = 'wm-delete-account-form';
  const [typed, setTyped] = useState('');
  const readyRef = useRef<boolean>(false);
  readyRef.current = typed.trim().toLowerCase() === 'delete my account';

  function submitSafely() {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (form && readyRef.current) form.requestSubmit();
  }

  return (
    <ActionForm id={formId} action={deleteAccountAction} className="stack">
      <p className="small muted">This removes your account details and signs you out. Download your data first if you want a backup.</p>
      <label className="field">
        <span className="label small">Type “delete my account” then press and hold</span>
        <input
          className="input"
          name="confirm"
          autoComplete="off"
          value={typed}
          onChange={(e) => setTyped(e.target.value)}
        />
      </label>
      <div style={{ opacity: readyRef.current ? 1 : 0.45, pointerEvents: readyRef.current ? 'auto' : 'none' }}>
        <HoldToConfirm
          label="Hold to delete account"
          confirmedLabel="Deleting…"
          onConfirm={submitSafely}
        />
      </div>
    </ActionForm>
  );
}

export function RefundRequestForm({ maxLabel }: { maxLabel: string }) {
  return (
    <ActionForm action={requestRefundAction} className="stack">
      <p className="small muted">Credit can pay for your next table. If you would rather have the cash back (up to {maxLabel}), ask here. An admin refunds it to your original payment method.</p>
      <div className="row row-wrap" style={{ ['--gap' as string]: '10px' }}>
        <label className="field" style={{ margin: 0 }}>
          <span className="label tiny">Amount ($)</span>
          <input className="input" name="amount" inputMode="decimal" style={{ width: 110 }} />
        </label>
        <label className="field grow" style={{ margin: 0 }}>
          <span className="label tiny">Note (optional)</span>
          <input className="input" name="note" maxLength={300} />
        </label>
      </div>
      <SubmitButton className="btn btn-sm" pendingText="Sending…">
        Request cash refund
      </SubmitButton>
    </ActionForm>
  );
}

export function BugForm({ page }: { page: string }) {
  return (
    <ActionForm action={bugReportAction} className="card stack">
      <input type="hidden" name="page" value={page} />
      <label className="field">
        <span className="label">What went wrong?</span>
        <textarea className="textarea" name="detail" maxLength={1500} style={{ minHeight: 140 }} placeholder="What you did, what you expected, what happened instead." />
        <span className="hint">Please do not include passwords. We read every report.</span>
      </label>
      <SubmitButton pendingText="Sending…">Send report</SubmitButton>
    </ActionForm>
  );
}
