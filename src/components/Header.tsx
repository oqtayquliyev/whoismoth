import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { MothMark, Wordmark } from './Brand.tsx';
import { AccountMenu } from './AccountMenu.tsx';

export async function Header() {
  const user = await currentUser().catch(() => null);
  const admin = user ? await isAdmin(user).catch(() => false) : false;

  return (
    <header className="wm-header">
      <div className="wm-container wm-header-in">
        <Link href="/" className="wm-brand" aria-label="Whoismoth home">
          <MothMark size={26} />
          <Wordmark />
        </Link>

        <nav className="wm-nav" aria-label="Primary">
          <Link href="/opportunities">Opportunities</Link>
          <Link href="/discover">Discover</Link>
          <Link href="/fetcher">Source products</Link>
          <Link href="/#how">How it works</Link>
          <Link href="/pricing">Pricing</Link>
        </nav>

        <div className="wm-header-right">
          {user ? (
            <>
              <Link href="/dashboard" className="wm-login-link">
                Dashboard
              </Link>
              <AccountMenu name={user.name} email={user.email} isAdmin={admin} />
            </>
          ) : (
            <>
              <Link href="/login" className="wm-login-link">
                Log in
              </Link>
              <Link href="/signup" className="wm-btn wm-btn-white-pill">
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
