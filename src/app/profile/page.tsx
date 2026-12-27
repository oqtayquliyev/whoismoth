import type { Metadata } from 'next';
import Link from 'next/link';
import { requireUser } from '@/lib/session.ts';
import { getProfile } from '@/lib/users.ts';
import { listOwnerBusinesses, getSubscriptionForUser } from '@/lib/commerce/store.ts';
import { profileAction } from '@/app/actions/account.ts';
import { logoutAction } from '@/app/actions/auth.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';

export const metadata: Metadata = { title: 'Profile' };
export const dynamic = 'force-dynamic';

export default async function ProfilePage() {
  const user = await requireUser('/profile');
  const p = (await getProfile(user.id))!;
  const [businesses, billing] = await Promise.all([
    listOwnerBusinesses({ userId: user.id, sessionKey: '' }),
    getSubscriptionForUser(user.id),
  ]);
  const initial = (p.name || p.email || 'U').trim().charAt(0).toUpperCase();

  return (
    <div className="wm-container" style={{ maxWidth: 820, padding: '36px clamp(16px, 3.5vw, 32px) 72px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <div
            aria-hidden="true"
            style={{
              width: 48,
              height: 48,
              borderRadius: 999,
              background: 'var(--wm-blue)',
              color: '#fff',
              display: 'grid',
              placeItems: 'center',
              fontSize: '1.15rem',
              fontWeight: 400,
              flexShrink: 0,
            }}
          >
            {initial}
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 className="wm-page-title">{p.name || 'Your profile'}</h1>
            <div className="wm-meta">{p.email}</div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href="/dashboard" className="wm-btn wm-btn-sm">Dashboard</Link>
          <Link href="/settings" className="wm-btn wm-btn-sm">Settings</Link>
          <form action={logoutAction}>
            <button type="submit" className="wm-btn wm-btn-sm" style={{ color: 'var(--wm-bad)', borderColor: '#fecdd3' }}>
              Log out
            </button>
          </form>
        </div>
      </div>

      {/* Compact Account Summary Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12, marginBottom: 20 }}>
        <div className="wm-card">
          <div className="wm-meta">Stores created</div>
          <div className="wm-mono" style={{ fontSize: '1.35rem', color: 'var(--wm-obsidian)', marginTop: 4 }}>{businesses.length}</div>
        </div>
        <div className="wm-card">
          <div className="wm-meta">Current plan</div>
          <div style={{ fontSize: '1.15rem', fontWeight: 400, color: 'var(--wm-blue)', marginTop: 6, textTransform: 'capitalize' }}>
            {billing.plan}
          </div>
        </div>
        <div className="wm-card">
          <div className="wm-meta">Published stores</div>
          <div className="wm-mono" style={{ fontSize: '1.35rem', color: 'var(--wm-obsidian)', marginTop: 4 }}>
            {businesses.filter((b) => b.status === 'published').length}
          </div>
        </div>
      </div>

      {/* Edit Profile Form */}
      <ActionForm action={profileAction} className="wm-card">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 className="wm-sec-title">Profile details</h2>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
          <label style={{ display: 'block' }}>
            <span className="wm-label">Full name</span>
            <input className="wm-input" name="name" defaultValue={p.name ?? ''} maxLength={60} required />
          </label>
          <label style={{ display: 'block' }}>
            <span className="wm-label">Handle</span>
            <input className="wm-input" name="handle" defaultValue={p.handle ?? ''} maxLength={32} required />
          </label>
        </div>

        <label style={{ display: 'block' }}>
          <span className="wm-label">Short bio</span>
          <textarea
            className="wm-textarea"
            name="bio"
            rows={3}
            defaultValue={p.bio ?? ''}
            maxLength={320}
            placeholder="Tell customers or partners a little about you"
          />
        </label>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 4 }}>
          <SubmitButton className="wm-btn wm-btn-blue" pendingText="Saving…">
            Save profile
          </SubmitButton>
        </div>
        </div>
      </ActionForm>

      {/* Quick Store List */}
      {businesses.length > 0 && (
        <div className="wm-card" style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h2 className="wm-sec-title">Your stores</h2>
            <Link href="/" className="wm-btn wm-btn-sm">+ New store</Link>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {businesses.map((b) => (
              <div
                key={b.id}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: '1px solid #f1f5f9',
                  background: 'var(--wm-surface)',
                  flexWrap: 'wrap',
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>{b.brand_name}</div>
                  <div className="wm-meta">{b.market_city}, {b.market_country} · {b.currency}</div>
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className={`wm-tag ${b.status === 'published' ? 'wm-tag-ok' : ''}`}>{b.status}</span>
                  <Link href={`/studio/${b.id}`} className="wm-btn wm-btn-sm">Edit</Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
