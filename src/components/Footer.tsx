import Link from 'next/link';
import { MothMark } from './Brand.tsx';

export function Footer() {
  return (
    <footer className="wm-footer">
      <div className="wm-container">
        <div className="wm-footer-top">
          <div>
            <Link href="/" style={{ display: 'inline-flex', alignItems: 'center', gap: 9, marginBottom: 14 }}>
              <MothMark size={26} />
              <span style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.15rem', color: 'var(--wm-navy)' }}>whoismoth</span>
            </Link>
            <p style={{ fontSize: '0.88rem', color: 'var(--wm-muted)', maxWidth: 260, lineHeight: 1.55, margin: 0 }}>
              One idea. One complete business ready for your approval.
            </p>
          </div>

          <div className="wm-footer-col">
            <h4>Product</h4>
            <Link href="/discover">Discover markets</Link>
            <Link href="/#product">Store generator</Link>
            <Link href="/pricing">Pricing</Link>
            <Link href="/dashboard">Seller dashboard</Link>
          </div>

          <div className="wm-footer-col">
            <h4>Resources</h4>
            <Link href="/resources">DE/EU launch guide</Link>
            <Link href="/#how-it-works">How it works</Link>
            <Link href="/#faq">FAQ</Link>
            <Link href="/contact">Contact</Link>
          </div>

          <div className="wm-footer-col">
            <h4>Legal</h4>
            <Link href="/terms">Terms</Link>
            <Link href="/privacy">Privacy</Link>
            <Link href="/refunds">Refunds</Link>
            <Link href="/login">Account</Link>
          </div>
        </div>

        <div className="wm-footer-wordmark" aria-hidden="true">
          whoismoth
        </div>

        <div className="wm-footer-bottom">
          <span>Whoismoth · Germany v1 preview · Demo data clearly labeled</span>
          <span>© 2026 Whoismoth. All rights reserved.</span>
        </div>
      </div>
    </footer>
  );
}
