import Link from 'next/link';
import { MothEmblem } from './Moth.tsx';

export function SiteFooter() {
  return (
    <footer className="border-t border-rule">
      <div className="mx-auto grid max-w-page gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1fr_auto]">
        <div className="max-w-sm">
          <div className="flex items-center gap-2.5">
            <MothEmblem size={30} />
            <span className="font-display text-base">WhoIsMoth</span>
          </div>
          <p className="mt-3 text-xs text-ivory-faint">
            WhoIsMoth is an independent service. It is not affiliated with, endorsed by, or operated by Instagram or Meta.
          </p>
        </div>
        <nav aria-label="Legal" className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-ivory-muted">
          <Link className="hover:text-ivory" href="/privacy">Privacy Policy</Link>
          <Link className="hover:text-ivory" href="/terms">Terms of Service</Link>
          <Link className="hover:text-ivory" href="/refunds">Refund Policy</Link>
          <Link className="hover:text-ivory" href="/contact">Contact</Link>
        </nav>
      </div>
    </footer>
  );
}
