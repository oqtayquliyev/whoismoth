import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser, isAdmin } from '@/lib/session.ts';
import { getProfile } from '@/lib/users.ts';
import { profileAction, passwordAction } from '@/app/actions/account.ts';
import { logoutAction } from '@/app/actions/auth.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { TwoFactorForms, DeleteAccountForm } from '@/components/AccountForms.tsx';

export const metadata: Metadata = { title: 'Settings' };
export const dynamic = 'force-dynamic';

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string }>;
}) {
  const { welcome } = await searchParams;
  const user = await requireUser('/settings');
  const p = (await getProfile(user.id))!;
  const admin = await isAdmin(user);

  return (
    <div className="wm-container" style={{ maxWidth: 860, padding: '36px clamp(16px, 3.5vw, 32px) 72px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 24 }}>
        <div>
          <h1 className="wm-page-title">Settings</h1>
          <div className="wm-meta" style={{ marginTop: 4 }}>Account, security, and privacy preferences.</div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/profile" className="wm-btn wm-btn-sm">Profile</Link>
          <Link href="/dashboard" className="wm-btn wm-btn-sm">Dashboard</Link>
          <form action={logoutAction}>
            <button type="submit" className="wm-btn wm-btn-sm" style={{ color: 'var(--wm-bad)', borderColor: '#fecdd3' }}>
              Log out
            </button>
          </form>
        </div>
      </div>

      {welcome && (
        <div style={{ background: 'var(--wm-soft)', border: '1px solid #bfdbfe', color: 'var(--wm-obsidian)', borderRadius: 10, padding: '10px 14px', fontSize: '0.84rem', marginBottom: 18 }}>
          Welcome to Whoismoth.
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <ActionForm action={profileAction} className="wm-card">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="wm-sec-title">Notifications</h2>
            <input type="hidden" name="_notifyEmail" value="1" />
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.84rem', color: 'var(--wm-ink-2)', cursor: 'pointer' }}>
              <input type="checkbox" name="notifyEmail" defaultChecked={Boolean(p.notify_email)} />
              <span>Email updates for orders and store activity</span>
            </label>
            <div style={{ marginTop: 4 }}>
              <SubmitButton className="wm-btn wm-btn-sm wm-btn-blue" pendingText="Saving…">Save</SubmitButton>
            </div>
            </div>
          </ActionForm>

          <section className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="wm-sec-title">Your data</h2>
            <p className="wm-meta" style={{ margin: 0 }}>Download a copy of your account data or delete your account.</p>
            <a className="wm-btn wm-btn-sm" href="/account/export" style={{ alignSelf: 'flex-start' }}>
              Download data
            </a>
            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 12 }}>
              <DeleteAccountForm />
            </div>
          </section>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <ActionForm action={passwordAction} className="wm-card">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="wm-sec-title">{p.has_password ? 'Change password' : 'Set a password'}</h2>
            <div className="wm-meta">Signed in as {p.email}</div>
            {p.has_password && (
              <label style={{ display: 'block' }}>
                <span className="wm-label">Current password</span>
                <input className="wm-input" type="password" name="current" autoComplete="current-password" maxLength={200} />
              </label>
            )}
            <label style={{ display: 'block' }}>
              <span className="wm-label">New password</span>
              <input className="wm-input" type="password" name="next" autoComplete="new-password" minLength={10} maxLength={200} />
              <span className="wm-meta">At least 10 characters.</span>
            </label>
            <div>
              <SubmitButton className="wm-btn wm-btn-sm wm-btn-blue" pendingText="Saving…">
                Update password
              </SubmitButton>
            </div>
            </div>
          </ActionForm>

          <section className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <h2 className="wm-sec-title">Two-factor authentication</h2>
            <TwoFactorForms enabled={p.totp_enabled} />
            {admin && !p.totp_enabled && (
              <div className="wm-tag wm-tag-warn" style={{ alignSelf: 'flex-start' }}>
                Recommended for admin accounts
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
