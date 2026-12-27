import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { MothMark, Wordmark } from './Brand.tsx';

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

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
          <Link href="/#product">Product</Link>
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
              <Link href="/dashboard" className="wm-btn wm-btn-primary wm-btn-sm">
                <span>Dashboard</span>
                <span className="wm-btn-arrow">
                  <ArrowIcon />
                </span>
              </Link>
            </>
          ) : (
            <>
              <Link href="/login" className="wm-login-link">
                Log in
              </Link>
              <Link href="/signup" className="wm-btn wm-btn-primary wm-btn-sm">
                <span>Get started</span>
                <span className="wm-btn-arrow">
                  <ArrowIcon />
                </span>
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
