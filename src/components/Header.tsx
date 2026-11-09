import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { unreadCount } from '@/lib/notify.ts';
import { logoutAction } from '@/app/actions/auth.ts';
import { setModeAction } from '@/app/actions/account.ts';
import { getMode } from '@/lib/mode.ts';
import { MothMark, Wordmark } from './Brand.tsx';
import { MenuCloser } from './MenuCloser.tsx';
<<<<<<< HEAD
import { HeaderSearch } from './HeaderSearch.tsx';
import { Avatar } from './ui.tsx';
import { IArrowUpRight, IBell, IBolt, IBriefcase, IChevronDown, IChevronRight, IFlask, IGrid, ILogout, IMenu, IMessage, IPlus, ISearch, ISettings, IShield, ISwap, ITable, IUser, IUsers, IWallet } from './Icons.tsx';
=======
import { Avatar, IconBell, IconSearch } from './ui.tsx';
>>>>>>> parent of 5981b62 (redesign layout)

export async function Header() {
  const user = await currentUser();
  const mode = await getMode();
<<<<<<< HEAD
  const client = mode === 'creator';
  const [unread, admin, connects] = user ? await Promise.all([unreadCount(user.id), isAdmin(user), connectsFor(user.id)]) : [0, false, null];

  type Item = { href: string; label: string; icon: React.ReactNode; hint?: string; section?: string };
  type Group = { label: string; href?: string; items?: Item[] };
  const payments: Item[] = [
    { href: '/earnings#overview', label: client ? 'Payments overview' : 'Earnings overview', icon: <IGrid />, hint: client ? 'Spent, held and refunds' : 'Earned, clearing and payable' },
    { href: '/earnings#transactions', label: 'Transactions', icon: <IWallet /> },
    ...(client ? [{ href: '/refunds', label: 'Refunds', icon: <ISwap /> }] : [{ href: '/earnings#payouts', label: 'Withdraw earnings', icon: <IArrowUpRight /> }, { href: '/settings#payout', label: 'Payout method', icon: <ISettings /> }]),
    { href: '/settings#tax', label: 'Tax information', icon: <IShield />, section: 'Taxes' },
    { href: '/pricing', label: 'Fees and pricing', icon: <IBolt /> },
  ];
  const groups: Group[] = !user
    ? [
        {
          label: 'Hire talent',
          items: [
            { href: '/signup?as=client', label: 'Post a project', icon: <IPlus />, hint: 'Add roles and a budget for each' },
            { href: '/pros', label: 'Find talent', icon: <IUsers /> },
            { href: '/human-jobs', label: 'Role market', icon: <IGrid />, hint: 'Roles by industry' },
          ],
        },
        {
          label: 'Find work',
          items: [
            { href: '/tables', label: 'Browse projects', icon: <ISearch />, hint: 'Open roles with their pay' },
            { href: '/signup?as=pro', label: 'Join as a professional', icon: <IUser /> },
          ],
        },
        {
          label: 'Why WhoIsMoth',
          items: [
            { href: '/how-it-works', label: 'How it works', icon: <ITable />, hint: 'One project, many roles' },
            { href: '/pricing', label: 'Pricing and fees', icon: <IWallet /> },
          ],
        },
        { label: 'Pricing', href: '/pricing' },
      ]
    : client
      ? [
          {
            label: 'Hire',
            items: [
              { href: '/submit', label: 'Post a project', icon: <IPlus />, hint: 'Templates or your own team' },
              { href: '/dashboard?tab=tables', label: 'My projects', icon: <IBriefcase /> },
              { href: '/pros', label: 'Find talent', icon: <IUsers /> },
              { href: '/how-it-works', label: 'How it works', icon: <ITable /> },
            ],
          },
          { label: 'Find talent', href: '/pros' },
          { label: 'Role market', href: '/human-jobs' },
          { label: 'Payments', items: payments },
          { label: 'Messages', href: '/inbox' },
        ]
      : [
          {
            label: 'Find work',
            items: [
              { href: '/tables', label: 'Find work', icon: <ISearch />, hint: 'All open projects' },
              { href: '/tables?mine=1', label: 'Projects for my roles', icon: <IBolt /> },
              { href: '/dashboard?tab=seats', label: 'My seats', icon: <IBriefcase /> },
              { href: '/dashboard#connects', label: `Connects${connects ? ` · ${connects.left} left` : ''}`, icon: <IBolt /> },
              { href: '/how-it-works', label: 'How it works', icon: <ITable /> },
            ],
          },
          { label: 'Find talent', href: '/pros' },
          { label: 'Role market', href: '/human-jobs' },
          { label: 'Payments', items: payments },
          { label: 'Messages', href: '/inbox' },
        ];
  const navAll = groups.flatMap((g) => (g.items ? g.items.filter((i) => !i.section) : [{ href: g.href!, label: g.label, icon: <IChevronRight /> }])).filter((x, i, a) => a.findIndex((y) => y.href === x.href) === i);
  // Phones: the account menu lists the main links once; money and settings links are already in its own group.
  const nav = navAll.filter((x) => !/^\/(earnings|settings|inbox|refunds)/.test(x.href));

=======
  const [unread, admin] = user ? await Promise.all([unreadCount(user.id), isAdmin(user)]) : [0, false];
>>>>>>> parent of 5981b62 (redesign layout)
  return (
    <header className="header">
      <MenuCloser />
      <div className="wrap header-in">
        <Link href="/" className="brand" aria-label="WHOISMOTH home">
          <MothMark size={34} />
          <Wordmark />
        </Link>
<<<<<<< HEAD
        <nav className="hnav" aria-label="Main">
          {groups.map((g) =>
            g.items ? (
              <div key={g.label} className="hdd">
                <button type="button" className="hnav-link hdd-btn" aria-haspopup="true">
                  {g.label}
                  <IChevronDown size={15} />
                </button>
                <div className="hdd-panel">
                  {g.items.map((it) => (
                    <div key={it.href + it.label}>
                      {it.section ? <p className="hdd-sec">{it.section}</p> : null}
                      <Link href={it.href} className="hdd-item">
                        {it.icon}
                        <span>
                          <b>{it.label}</b>
                          {it.hint ? <i>{it.hint}</i> : null}
                        </span>
                      </Link>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <Link key={g.label} className="hnav-link" href={g.href!}>
                {g.label}
              </Link>
            ),
          )}
        </nav>
        <div className="hright">
          <HeaderSearch defaultScope={user && client ? 'pros' : 'projects'} />
          <Link href={user && client ? '/pros' : '/tables'} className="hicon mobile-only-flex" aria-label="Search">
            <ISearch size={20} />
=======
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
          <Link className="navlink hide-sm" href="/human-jobs">
            Role market
          </Link>
          <Link className="navlink hide-sm" href="/leaderboard">
            Leaderboard
>>>>>>> parent of 5981b62 (redesign layout)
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
                  <Link href="/human-jobs" className="mobile-only">
                    Role market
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
<<<<<<< HEAD
              <details className="menu mobile-only-flex">
                <summary aria-label="Menu" className="hicon">
                  <IMenu size={20} />
                </summary>
                <div className="menu-panel">
                  <div className="mp-group">
                    {nav.map((n) => (
                      <Link key={n.href} href={n.href}>
                        {n.icon}
                        {n.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </details>
=======
>>>>>>> parent of 5981b62 (redesign layout)
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
