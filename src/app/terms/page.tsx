export const metadata = { title: 'Terms of Service' };

export default function TermsPage() {
  return (
    <div className="wm-container" style={{ padding: '56px clamp(18px, 4vw, 36px) 90px', maxWidth: 760 }}>
      <h1 className="wm-serif" style={{ fontSize: '2.4rem', color: 'var(--wm-navy)', marginBottom: 16 }}>Terms of Service</h1>
      <div style={{ fontSize: '0.94rem', color: 'var(--wm-ink-2)', lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p>Each seller is the merchant of record for products listed on their storefront and is responsible for verifying supplier safety, pricing, tax registration, and local legal compliance.</p>
        <p>Illegal, dangerous, or counterfeit products are strictly prohibited. Generated legal texts, pricing estimates, and market scores are informational drafts only.</p>
      </div>
    </div>
  );
}
