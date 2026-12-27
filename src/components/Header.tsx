import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { MothMark, Wordmark } from './Brand.tsx';

export async function Header() {
  const user = await currentUser().catch(() => null);
  const admin = await isAdmin(user).catch(() => false);
  return (
    <header className="wm-header">
      <div className="wm-container wm-header-in">
        <Link href="/" className="wm-brand" aria-label="Whoismoth home">
          <MothMark size={28} />
          <Wordmark />
        </Link>

        <nav className="wm-nav" aria-label="Primary">
          <Link href="/#why-whoismoth">Why Whoismoth</Link>
          <Link href="/discover">Discover</Link>
          <Link href="/pricing">Pricing</Link>
          <Link href="/resources">Resources</Link>
        </nav>

        <div className="wm-header-right">
          {user ? (
            <>
              {admin && (
                <Link href="/admin" className="wm-login-link">
                  Admin
                </Link>
              )}
              <Link href="/dashboard" className="wm-btn wm-btn-white-pill">
                Dashboard
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="wm-login-link">
                Log in
              </Link>
              <Link href="/signup" className="wm-btn wm-btn-white-pill">
                Start for free
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
