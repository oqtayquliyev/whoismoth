export const metadata = { title: 'Privacy Policy' };

export default function PrivacyPage() {
  return (
    <div className="wm-container" style={{ padding: '56px clamp(18px, 4vw, 36px) 90px', maxWidth: 760 }}>
      <h1 className="wm-serif" style={{ fontSize: '2.4rem', color: 'var(--wm-navy)', marginBottom: 16 }}>Privacy Policy</h1>
      <div style={{ fontSize: '0.94rem', color: 'var(--wm-ink-2)', lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p>Whoismoth stores account credentials using salted password hashing and secure HTTP-only session cookies.</p>
        <p>Stores generated on the platform remain isolated per account or preview session cookie. Analytics on public storefronts only fire when a visitor explicitly grants cookie consent.</p>
        <p>Seller data exports are available inside Dashboard → Settings & Export at any time. Replace this draft with counsel-reviewed GDPR text before accepting live consumer payments.</p>
      </div>
    </div>
  );
}
