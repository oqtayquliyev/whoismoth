export const metadata = { title: 'Contact' };

export default function ContactPage() {
  return (
    <div className="wm-container" style={{ padding: '56px clamp(18px, 4vw, 36px) 90px', maxWidth: 760 }}>
      <h1 className="wm-serif" style={{ fontSize: '2.4rem', color: 'var(--wm-navy)', marginBottom: 16 }}>Contact</h1>
      <p style={{ fontSize: '0.96rem', color: 'var(--wm-ink-2)', lineHeight: 1.65 }}>
        Questions about Whoismoth, Whop billing setup, or abuse reports can be sent to your platform support address configured in environment settings.
      </p>
    </div>
  );
}
