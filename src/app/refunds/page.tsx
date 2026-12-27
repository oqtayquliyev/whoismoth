export const metadata = { title: 'Refund Policy' };

export default function RefundsPage() {
  return (
    <div className="wm-container" style={{ padding: '56px clamp(18px, 4vw, 36px) 90px', maxWidth: 760 }}>
      <h1 className="wm-serif" style={{ fontSize: '2.4rem', color: 'var(--wm-navy)', marginBottom: 16 }}>Refund Policy</h1>
      <div style={{ fontSize: '0.94rem', color: 'var(--wm-ink-2)', lineHeight: 1.65, display: 'flex', flexDirection: 'column', gap: 14 }}>
        <p>Free store previews require no payment. Paid publishing plans are managed via Whop once live checkout links are enabled.</p>
        <p>For orders placed on Demo storefronts, no card is charged and no live funds move.</p>
      </div>
    </div>
  );
}
