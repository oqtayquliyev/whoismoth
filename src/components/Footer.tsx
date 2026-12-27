import Link from 'next/link';
import { MothMark } from './Brand.tsx';

export function Footer() {
  return (
    <footer className="wm-footer">
      <div className="wm-container">
        <div className="wm-footer-top">
          <div>
            <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 10, textDecoration: 'none' }}>
              <MothMark size={24} />
              <span style={{ fontSize: '1rem', fontWeight: 500, letterSpacing: '-0.025em', color: 'var(--wm-obsidian)' }}>whoismoth</span>
            </Link>
            <p style={{ fontSize: '0.84rem', fontWeight: 400, color: 'var(--wm-muted)', maxWidth: 250, lineHeight: 1.5, margin: 0 }}>
              Launch an online business for any product, anywhere in the world.
            </p>
          </div>

          <div className="wm-footer-col">
            <h4>Product</h4>
            <Link href="/discover">Explore markets</Link>
            <Link href="/design-library">Design library</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/dashboard">Dashboard</Link>
          </div>

          <div className="wm-footer-col">
            <h4>Account</h4>
            <Link href="/login">Log in</Link>
            <Link href="/signup">Sign up</Link>
            <Link href="/profile">Profile</Link>
            <Link href="/settings">Settings</Link>
          </div>

          <div className="wm-footer-col">
            <h4>Legal</h4>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/refunds">Refunds</Link>
            <Link href="/contact">Contact</Link>
          </div>
        </div>

        <div className="wm-footer-wordmark" aria-hidden="true">
          whoismoth
        </div>

        <div className="wm-footer-bottom">
          <span>Whoismoth</span>
          <span>© 2026 Whoismoth. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
