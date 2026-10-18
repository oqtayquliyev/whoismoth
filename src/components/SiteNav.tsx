import Link from 'next/link';
import { MothEmblem } from './Moth.tsx';

export function SiteNav() {
  return (
    <header className="relative z-10 border-b border-rule">
      <nav aria-label="Main" className="mx-auto flex h-16 max-w-page items-center justify-between px-5 sm:px-8">
        <Link href="/" className="flex items-center gap-2.5 rounded-sm" aria-label="WhoIsMoth home">
          <MothEmblem size={36} />
          <span className="font-display text-lg tracking-tight">WhoIsMoth</span>
        </Link>
        <div className="flex items-center gap-1 sm:gap-6">
          <Link href="/#how-it-works" className="hidden px-2 py-2 text-sm text-ivory-muted transition-colors hover:text-ivory sm:inline">
            How it works
          </Link>
          <Link href="/privacy" className="hidden px-2 py-2 text-sm text-ivory-muted transition-colors hover:text-ivory sm:inline">
            Privacy
          </Link>
          <Link href="/analyze" className="btn-quiet !min-h-[38px] !px-4">
            Analyze
          </Link>
        </div>
      </nav>
    </header>
  );
}
