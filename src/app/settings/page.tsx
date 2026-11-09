import type { Metadata } from 'next';
import { requireUser } from '@/lib/session.ts';
import { getProfile } from '@/lib/users.ts';
import { ROLES, ROLE_KEYS } from '@/lib/roles.ts';
import { profileAction, passwordAction } from '@/app/actions/account.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { TwoFactorForms, DeleteAccountForm } from '@/components/AccountForms.tsx';
import { trustFor, badgesFor, LEVELS } from '@/lib/trust.ts';
import { isAdmin } from '@/lib/session.ts';
import { COUNTRIES } from '@/lib/countries.ts';
import { AvatarForm, SideSwitch, TaxForm } from '@/components/SettingsExtras.tsx';
import { taxInfo } from '@/lib/tax.ts';
import { AppShell } from '@/components/AppShell.tsx';
import { SpecializationsInput } from '@/components/SpecializationsInput.tsx';
import { PortfolioPicker } from '@/components/PortfolioPicker.tsx';
import { portfolioImages } from '@/lib/portfolio.ts';
import { specializationTitles } from '@/lib/humanJobs.ts';
import { suggestRoles } from '@/lib/roleMarket.ts';

export const metadata: Metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default async function Settings({ searchParams }: { searchParams: Promise<{ welcome?: string }> }) {
  const { welcome } = await searchParams;
  const user = await requireUser('/settings');
  const p = (await getProfile(user.id))!;
  const myTitles = p.specializations.length ? p.specializations : p.skills.map((r) => ROLES[r].name);
  const seen = new Set<string>();
  const roleTitles = [...ROLE_KEYS.map((k) => ROLES[k].name), ...specializationTitles().map((x) => x.title)].filter((t) => (seen.has(t.toLowerCase()) ? false : (seen.add(t.toLowerCase()), true))).sort((a, b) => a.localeCompare(b));
  const suggested = suggestRoles(myTitles);
  const portfolio = await portfolioImages(user.id);
  const trust = await trustFor(user.id);
  const badges = await badgesFor(user.id);
  const admin = await isAdmin(user);
  const tax = await taxInfo(user.id);
  return (
    <AppShell active="settings">
    <div className="wrap wrap-narrow section page-cols">
      <h1 className="h2 span-all">Settings</h1>
      {welcome ? <p className="notice notice-ember span-all">Welcome to WHOISMOTH.</p> : null}

      <section className="card stack" id="photo">
        <h2 className="h3">Profile photo</h2>
        <AvatarForm name={p.name} avatarId={p.avatar_id} />
      </section>

      <section className="card stack" id="side">
        <h2 className="h3">Professional or client</h2>
        <SideSwitch current={p.account_type} />
        {p.account_type === 'pro' && p.pro_review !== 'approved' ? (
          <p className="notice small">{p.pro_review === 'rejected' ? 'Your professional profile needs changes before it can be listed. Check your notifications, then update your profile.' : 'Your professional profile is waiting for a WhoIsMoth review. You can take seats once it is approved.'}</p>
        ) : null}
      </section>

      <section className="card stack" id="tax">
        <h2 className="h3">Tax information</h2>
        <TaxForm info={tax} countries={COUNTRIES as unknown as [string, string][]} />
      </section>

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
        <div className="field" style={{ marginTop: 16 }}>
          <span className="label">Roles you are good at</span>
          <SpecializationsInput name="specializations" initial={myTitles} specs={roleTitles} suggestions={suggested} />
        </div>
        <div className="field" style={{ marginTop: 16 }}>
          <span className="label">Portfolio images</span>
          <PortfolioPicker initial={portfolio} />
        </div>
        <label className="field">
          <span className="label">Portfolio link (optional)</span>
          <input className="input" name="portfolioUrl" defaultValue={p.portfolio_url ?? ''} maxLength={300} />
        </label>
        <p className="small">
          <a className="link" href="/pro/setup">
            {p.linkedin_url ? 'Edit your professional profile (LinkedIn, headline, experience)' : 'Work as a professional: add your LinkedIn and experience'}
          </a>
        </p>
        <div className="card card-mist small stack" style={{ ['--gap' as string]: '4px' }}>
          <p className="strong">Your level: {trust.label}</p>
          <p className="muted">{LEVELS[trust.level].blurb} You can hold {trust.limits.maxHolds} seats at once; money clears in {trust.limits.clearingDays} days.</p>
          {trust.next ? <p className="muted">For {trust.next.label}: {trust.next.needs.join('; ')}.</p> : null}
          {badges.length ? <p>Role badges: {badges.map((b) => ROLES[b as keyof typeof ROLES]?.name ?? b).join(', ')}</p> : null}
        </div>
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
        <label className="field">
          <span className="label">Legal name (for tax records)</span>
          <input className="input" name="legalName" defaultValue={p.legal_name ?? ''} maxLength={120} autoComplete="name" />
          <span className="hint">Needed before your first payout. Only the team sees it.</span>
        </label>
        <label className="field">
          <span className="label">Country</span>
          <select className="select" name="country" defaultValue={p.country ?? ''}>
            <option value="">Not set</option>
            {COUNTRIES.map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
          </select>
          <span className="hint">We cannot pay out to some countries because of sanctions law.</span>
        </label>
        <label className="check" style={{ marginTop: 18 }}>
          <input type="checkbox" name="matchAlerts" defaultChecked={Boolean(p.match_alerts)} />
          <span>Email me when a new table matches the seats I am good at (at most one a day)</span>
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

      <section className="card stack" id="security">
        <h2 className="h3">Two-factor authentication</h2>
        <TwoFactorForms enabled={p.totp_enabled} />
        {admin && !p.totp_enabled ? <p className="notice notice-warn small">You are an admin: turn this on before you handle payouts.</p> : null}
      </section>

      <section className="card stack" id="data">
        <h2 className="h3">Your data</h2>
        <p className="small muted">Download everything we hold about you as a file, or delete your account.</p>
        <a className="btn btn-sm" href="/account/export" style={{ alignSelf: 'flex-start' }}>
          Download my data (JSON)
        </a>
        <DeleteAccountForm />
      </section>

      <div className="card card-mist small stack" style={{ ['--gap' as string]: '6px' }}>
        <p className="strong">Privacy</p>
        <p style={{ color: 'var(--ink-2)' }}>
          Your name, handle, bio, seats and approved takes count on your public profile. Take contents are visible only to you, the table’s creator, people they share the report with, and admins.
        </p>
      </div>
    </div>
    </AppShell>
  );
}
