import Link from 'next/link';
import { MothMark } from './Brand.tsx';

export function Footer() {
  return (
    <footer className="footer">
      <div className="wrap row row-wrap spread" style={{ ['--gap' as string]: '16px' }}>
        <div className="row" style={{ ['--gap' as string]: '10px' }}>
          <MothMark size={22} />
          <span>Payments protected. Paying outside WhoIsMoth = permanent ban.</span>
        </div>
        <nav className="row row-wrap" style={{ ['--gap' as string]: '18px' }} aria-label="Footer">
          <Link href="/how-it-works">How it works</Link>
          <Link href="/tables">Tables</Link>
          <Link href="/pros">Find talent</Link>
          <Link href="/human-jobs">Role market</Link>
<<<<<<< HEAD
          <Link href="/how-it-works">How it works</Link>
          <Link href="/pricing">Pricing</Link>
=======
          <Link href="/guidelines">Reviewer rules</Link>
>>>>>>> parent of 5981b62 (redesign layout)
          <Link href="/terms">Terms</Link>
          <Link href="/refunds">Refunds</Link>
          <Link href="/privacy">Privacy</Link>
          <Link href="/contact">Contact</Link>
          <Link href="/bug">Report a bug</Link>
        </nav>
      </div>
    </footer>
  );
}
