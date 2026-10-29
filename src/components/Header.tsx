import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { unreadCount } from '@/lib/notify.ts';
import { logoutAction } from '@/app/actions/auth.ts';
import { setModeAction } from '@/app/actions/account.ts';
import { getMode } from '@/lib/mode.ts';
import { MothMark, Wordmark } from './Brand.tsx';
import { MenuCloser } from './MenuCloser.tsx';
import { Avatar, IconBell, IconCity, IconSearch } from './ui.tsx';

export async function Header() {
  const user = await currentUser();
  const mode = await getMode();
  const [unread, admin] = user ? await Promise.all([unreadCount(user.id), isAdmin(user)]) : [0, false];
  return (
    <header className="header">
      <MenuCloser />
      <div className="wrap header-in">
        <Link href="/" className="brand" aria-label="WHOISMOTH home">
          <MothMark size={34} />
          <Wordmark />
        </Link>
        <form className="search" action="/" role="search">
          <IconSearch />
          <label className="sr-only" htmlFor="q">
            Search tables
          </label>
          <input id="q" name="q" placeholder="Search tables" autoComplete="off" />
        </form>
        <nav className="nav" aria-label="Main">
          <Link className="navlink hide-sm" href="/tables">
            Tables
          </Link>
          <Link className="navlink hide-sm" href="/pros">
            Find talent
          </Link>
          <Link className="nav-city hide-sm" href="/city">
            <IconCity size={17} />
            City
            <span>3D</span>
          </Link>
          <Link className="navlink hide-sm" href="/leaderboard">
            Leaderboard
          </Link>
          {user ? (
            <>
              {mode === 'creator' ? (
                <Link className="btn btn-ember btn-sm hide-sm" href="/submit" style={{ margin: '0 6px' }}>
                  New table
                </Link>
              ) : (
                <Link className="btn btn-ember btn-sm hide-sm" href="/spin" style={{ margin: '0 6px' }}>
                  Find a seat
                </Link>
              )}
              <Link href="/inbox" className="bell" aria-label={unread ? `Inbox, ${unread} unread` : 'Inbox'}>
                <IconBell />
                {unread ? <span className="dot">{unread > 9 ? '9+' : unread}</span> : null}
              </Link>
              <details className="menu">
                <summary aria-label="Account menu">
                  <Avatar name={user.name} seed={user.handle} size={36} />
                </summary>
                <div className="menu-panel">
                  <p className="small" style={{ padding: '8px 12px 4px' }}>
                    <b>{user.name}</b>
                    <br />
                    <span className="muted">@{user.handle}</span>
                  </p>
                  <hr />
                  <form action={setModeAction} className="mode-switch" aria-label="Switch mode">
                    <input type="hidden" name="back" value="/dashboard" />
                    <button type="submit" name="mode" value="creator" aria-pressed={mode === 'creator'}>
                      Creator
                    </button>
                    <button type="submit" name="mode" value="contributor" aria-pressed={mode === 'contributor'}>
                      Contributor
                    </button>
                  </form>
                  <Link href="/dashboard">Dashboard</Link>
                  <Link href="/submit" className="mobile-only">
                    Submit a product
                  </Link>
                  <Link href="/spin" className="mobile-only">
                    Spin for a seat
                  </Link>
                  <Link href="/tables" className="mobile-only">
                    Tables
                  </Link>
                  <Link href="/pros" className="mobile-only">
                    Find talent
                  </Link>
                  <Link href="/how-it-works" className="mobile-only">
                    How it works
                  </Link>
                  <Link href="/city" className="mobile-only">
                    City (3D)
                  </Link>
                  <Link href="/leaderboard" className="mobile-only">
                    Leaderboard
                  </Link>
                  <Link href={`/u/${user.handle}`}>Profile</Link>
                  <Link href="/earnings">Earnings</Link>
                  <Link href="/settings">Settings</Link>
                  <Link href="/pro/setup">Professional profile</Link>
                  {admin ? <Link href="/admin">Admin</Link> : null}
                  {admin ? <Link href="/admin/lab">Test lab</Link> : null}
                  <hr />
                  <form action={logoutAction}>
                    <button type="submit">Sign out</button>
                  </form>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link className="btn btn-ghost btn-sm" href="/login">
                Sign in
              </Link>
              <Link className="btn btn-ember btn-sm" href="/signup">
                Sign up
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
