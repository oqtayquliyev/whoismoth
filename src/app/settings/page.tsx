import type { Metadata } from 'next';
import { requireUser } from '@/lib/session.ts';
import { getProfile } from '@/lib/users.ts';
import { ROLES, ROLE_KEYS } from '@/lib/roles.ts';
import { profileAction, passwordAction } from '@/app/actions/account.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';

export const metadata: Metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default async function Settings({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const user = await requireUser('/settings');
  const p = (await getProfile(user.id))!;
  return (
    <div className="wrap wrap-narrow section stack" style={{ ['--gap' as string]: '28px' }}>
      <h1 className="h2">Settings</h1>
      {welcome ? <p className="notice notice-ember">Welcome to WHOISMOTH. Tell people which seats you are good at, then spin for your first one.</p> : null}

      <ActionForm action={profileAction} className="card stack">
        <h2 className="h3">Profile</h2>
        <label className="field">
          <span className="label">Name</span>
          <input className="input" name="name" defaultValue={p.name} maxLength={60} />
        </label>
        <label className="field">
          <span className="label">Handle</span>
          <input className="input" name="handle" defaultValue={p.handle} maxLength={24} />
          <span className="hint">Your profile lives at /u/{p.handle}</span>
        </label>
        <label className="field">
          <span className="label">Bio</span>
          <textarea className="textarea" name="bio" defaultValue={p.bio} maxLength={280} style={{ minHeight: 70 }} />
        </label>
        <fieldset className="field" style={{ border: 0, padding: 0, margin: '16px 0 0' }}>
          <legend className="label">Seats you are good at</legend>
          <div className="chips">
            {ROLE_KEYS.map((r) => (
              <label key={r} className="chip" style={{ cursor: 'pointer' }}>
                <input type="checkbox" name="skills" value={r} defaultChecked={p.skills.includes(r)} style={{ accentColor: ROLES[r].color }} />
                {ROLES[r].name}
              </label>
            ))}
          </div>
        </fieldset>
        <label className="field">
          <span className="label">Portfolio or LinkedIn (optional)</span>
          <input className="input" name="portfolioUrl" defaultValue={p.portfolio_url ?? ''} maxLength={300} />
        </label>
        <h2 className="h3" id="payout" style={{ marginTop: 28 }}>
          Payouts
        </h2>
        <label className="field">
          <span className="label">Payout method</span>
          <select className="select" name="payoutMethod" defaultValue={p.payout_method ?? ''}>
            <option value="">Not set</option>
            <option value="paypal">PayPal</option>
            <option value="wise">Wise</option>
            <option value="bank">Bank transfer</option>
            <option value="other">Other</option>
          </select>
        </label>
        <label className="field">
          <span className="label">Payout details</span>
          <input className="input" name="payoutDetails" defaultValue={p.payout_details ?? ''} maxLength={300} placeholder="PayPal email, Wise email, or IBAN" />
          <span className="hint">Only the WHOISMOTH team sees this, and only to send your payouts.</span>
        </label>
        <label className="check" style={{ marginTop: 18 }}>
          <input type="checkbox" name="notifyEmail" defaultChecked={Boolean(p.notify_email)} />
          <span>Email me about my tables and seats (in-app inbox is always on)</span>
        </label>
        <div style={{ marginTop: 20 }}>
          <SubmitButton pendingText="Saving…">Save profile</SubmitButton>
        </div>
      </ActionForm>

      <ActionForm action={passwordAction} className="card stack">
        <h2 className="h3">{p.has_password ? 'Change password' : 'Add a password'}</h2>
        <p className="small muted">
          Signed in with {p.has_google ? 'Google' : ''}
          {p.has_google && p.has_password ? ' and ' : ''}
          {p.has_password ? 'email and password' : ''} as {p.email}.
        </p>
        {p.has_password ? (
          <label className="field">
            <span className="label">Current password</span>
            <input className="input" type="password" name="current" autoComplete="current-password" maxLength={200} />
          </label>
        ) : null}
        <label className="field">
          <span className="label">New password</span>
          <input className="input" type="password" name="next" autoComplete="new-password" minLength={10} maxLength={200} />
          <span className="hint">At least 10 characters.</span>
        </label>
        <div style={{ marginTop: 20 }}>
          <SubmitButton className="btn" pendingText="Saving…">
            Save password
          </SubmitButton>
        </div>
      </ActionForm>

      <div className="card card-mist small stack" style={{ ['--gap' as string]: '6px' }}>
        <p className="strong">Privacy</p>
        <p style={{ color: 'var(--ink-2)' }}>
          Your name, handle, bio, seats and approved takes count on your public profile. Take contents are visible only to you, the table’s creator, people they share the report with, and admins. To delete your account, email us from the address on file (see Contact).
        </p>
      </div>
    </div>
  );
}
