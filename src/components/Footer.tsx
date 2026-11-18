import Link from 'next/link';
import { MothMark } from './Brand.tsx';

export function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="footer">
      <div className="wrap footer-in">
        <div className="footer-brand">
          <MothMark size={22} />
          <span>One project. Every role. Paid on approval.</span>
        </div>
        <nav className="footer-nav" aria-label="Footer">
          <Link href="/tables">Find work</Link>
          <Link href="/pros">Find talent</Link>
          <Link href="/human-jobs">Role market</Link>
          <Link href="/freelance-jobs">Freelance jobs</Link>
          <Link href="/hire-freelancers">Hire freelancers</Link>
          <Link href="/hire">Hire by role</Link>
          <Link href="/compare">Compare platforms</Link>
          <Link href="/blog">Blog</Link>
          <Link href="/how-it-works">How it works</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/terms">Terms</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/refunds">Refunds</Link>
          <Link href="/contact">Contact</Link>
        </nav>
        <p className="footer-copy">© {year} WhoIsMoth. All rights reserved.</p>
      </div>
    </footer>
  );
}
