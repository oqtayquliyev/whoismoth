import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { unreadCount } from '@/lib/notify.ts';
import { logoutAction } from '@/app/actions/auth.ts';
import { setModeAction } from '@/app/actions/account.ts';
import { getMode, registeredSide } from '@/lib/mode.ts';
import { connectsFor } from '@/lib/connects.ts';
import { MothMark, Wordmark } from './Brand.tsx';
import { MenuCloser } from './MenuCloser.tsx';
import { HeaderSearch } from './HeaderSearch.tsx';
import { Avatar } from './ui.tsx';
import { IArrowUpRight, IBell, IBolt, IBriefcase, IChevronDown, IChevronRight, IFlask, IGrid, ILogout, IMenu, IMessage, IPlus, ISearch, ISettings, IShield, ISwap, ITable, IUser, IUsers, IWallet } from './Icons.tsx';

// Header and account menu. Navigation follows the mode the person is using:
// Client → find talent, my projects, post a project. Professional → find work, my seats, connects.
export async function Header() {
  // The header is on every page, so a slow or failed lookup here must never take the page down with it:
  // each one falls back (signed-out look, no badge) and the page itself still loads.
  const soft = <T,>(p: Promise<T>, fallback: T): Promise<T> =>
    p.catch((err) => {
      unstable_rethrow(err); // Next.js's own signals (dynamic rendering, redirects) must pass through
      console.error('[header] lookup failed:', err instanceof Error ? err.message : err);
      return fallback;
    });
  const user = await soft(currentUser(), null);
  const mode = await getMode();
  const client = mode === 'creator';
  const side = await registeredSide(); // already falls back on its own
  const [unread, admin, connects] = user
    ? await Promise.all([soft(unreadCount(user.id), 0), isAdmin(user), soft<Awaited<ReturnType<typeof connectsFor>> | null>(connectsFor(user.id), null)])
    : [0, false, null];
  const photo = user?.avatar_id ? `/api/uploads/${user.avatar_id}` : null;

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
            { href: '/project-planner', label: 'Project planner', icon: <ITable />, hint: 'Map required roles, human skills & team table' },
            { href: '/signup?as=client', label: 'Post a project', icon: <IPlus />, hint: 'Add roles and a budget for each' },
            { href: '/pros', label: 'Find talent', icon: <IUsers /> },
            { href: '/hire', label: 'Hire by role', icon: <IGrid />, hint: 'Ready briefs for 20+ roles, new AI roles included' },
            { href: '/human-jobs/roles', label: 'Role market', icon: <IGrid />, hint: 'Roles and the human skills they need' },
          ],
        },
        {
          label: 'Find work',
          items: [
            { href: '/tables', label: 'Browse projects', icon: <ISearch />, hint: 'Open roles with their pay' },
            { href: '/tables/promoted', label: 'Promoted vacancies', icon: <IArrowUpRight /> },
            { href: '/signup?as=pro', label: 'Join as a professional', icon: <IUser /> },
          ],
        },
        {
          label: 'Why WhoIsMoth',
          items: [
            { href: '/how-it-works', label: 'How it works', icon: <ITable />, hint: 'One project, many roles' },
            { href: '/pricing', label: 'Pricing and fees', icon: <IWallet /> },
            { href: '/compare', label: 'Compare platforms', icon: <ISwap />, hint: 'vs Upwork, Fiverr and Toptal' },
            { href: '/blog', label: 'Blog and guides', icon: <IMessage />, hint: 'Hiring in the AI era' },
          ],
        },
        { label: 'Pricing', href: '/pricing' },
      ]
    : client
      ? [
          {
            label: 'Hire',
            items: [
              { href: '/project-planner', label: 'Project planner', icon: <ITable />, hint: 'Interactive role graph & project table' },
              { href: '/submit', label: 'Post a project', icon: <IPlus />, hint: 'Templates or your own team' },
              { href: '/dashboard?tab=tables', label: 'My projects', icon: <IBriefcase /> },
              { href: '/pros', label: 'Find talent', icon: <IUsers /> },
              { href: '/how-it-works', label: 'How it works', icon: <ITable /> },
            ],
          },
          { label: 'Find talent', href: '/pros' },
          { label: 'Role market', href: '/human-jobs/roles' },
          { label: 'Payments', items: payments },
          { label: 'Messages', href: '/inbox' },
        ]
      : [
          {
            label: 'Find work',
            items: [
              { href: '/tables', label: 'Find work', icon: <ISearch />, hint: 'All open projects' },
              { href: '/tables?mine=1', label: 'Projects for my roles', icon: <IBolt /> },
              { href: '/tables/promoted', label: 'Promoted vacancies', icon: <IArrowUpRight />, hint: 'Roles clients want filled first' },
              { href: '/dashboard?tab=seats', label: 'My seats', icon: <IBriefcase /> },
              { href: '/dashboard#connects', label: `Connects${connects ? ` · ${connects.left} left` : ''}`, icon: <IBolt /> },
              { href: '/how-it-works', label: 'How it works', icon: <ITable /> },
            ],
          },
          { label: 'Find talent', href: '/pros' },
          { label: 'Role market', href: '/human-jobs/roles' },
          { label: 'Payments', items: payments },
          { label: 'Messages', href: '/inbox' },
        ];
  const navAll = groups.flatMap((g) => (g.items ? g.items.filter((i) => !i.section) : [{ href: g.href!, label: g.label, icon: <IChevronRight /> }])).filter((x, i, a) => a.findIndex((y) => y.href === x.href) === i);
  // Phones: the account menu lists the main links once; money and settings links are already in its own group.
  const nav = navAll.filter((x) => !/^\/(earnings|settings|inbox|refunds)/.test(x.href));

  return (
    <header className="header">
      <MenuCloser />
      <div className="wrap header-in">
        <Link href="/" className="brand" aria-label="WhoIsMoth home">
          <MothMark size={28} />
          <Wordmark />
        </Link>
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
          </Link>
          {user ? (
            <>
              {client ? (
                <Link className="btn btn-ink btn-sm hide-sm" href="/submit">
                  <IPlus size={16} /> Post a project
                </Link>
              ) : null}
              <Link href="/inbox" className="hicon" aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}>
                <IBell size={20} />
                {unread ? <span className="dot">{unread > 9 ? '9+' : unread}</span> : null}
              </Link>
              <details className="menu">
                <summary aria-label="Account menu">
                  <Avatar name={user.name} seed={user.handle} size={34} src={photo} />
                </summary>
                <div className="menu-panel">
                  <div className="mp-head">
                    <Avatar name={user.name} seed={user.handle} size={40} src={photo} />
                    <span>
                      <b>{user.name}</b>
                      <i>{client ? 'Client' : 'Professional'}</i>
                    </span>
                  </div>
                  <form action={setModeAction} className="mp-switch" aria-label="Use WhoIsMoth as">
                    <input type="hidden" name="back" value="/dashboard" />
                    {(side === 'client'
                      ? ([['creator', 'Client'], ['contributor', 'Professional']] as const)
                      : ([['contributor', 'Professional'], ['creator', 'Client']] as const)
                    ).map(([v, label]) => (
                      <button key={v} type="submit" name="mode" value={v} aria-pressed={v === mode}>
                        {label}
                      </button>
                    ))}
                  </form>
                  <div className="mp-group mobile-only">
                    {nav.map((n) => (
                      <Link key={n.href} href={n.href}>
                        {n.icon}
                        {n.label}
                      </Link>
                    ))}
                    {client ? (
                      <Link href="/submit">
                        <IPlus />
                        Post a project
                      </Link>
                    ) : null}
                  </div>
                  <div className="mp-group">
                    <Link href="/dashboard">
                      <IGrid />
                      Dashboard
                    </Link>
                    <Link href={`/u/${user.handle}`}>
                      <IUser />
                      Profile
                    </Link>
                    <Link href="/inbox">
                      <IMessage />
                      Messages
                      {unread ? <em>{unread}</em> : null}
                    </Link>
                    <Link href="/earnings">
                      <IWallet />
                      Payments
                    </Link>
                    {!client && connects ? (
                      <Link href="/dashboard#connects">
                        <IBolt />
                        Connects
                        <em>{connects.left}</em>
                      </Link>
                    ) : null}
                    <Link href="/settings">
                      <ISettings />
                      Settings
                    </Link>
                  </div>
                  {admin ? (
                    <div className="mp-group">
                      <Link href="/admin">
                        <IShield />
                        Admin
                      </Link>
                      <Link href="/admin/lab">
                        <IFlask />
                        Test lab
                      </Link>
                    </div>
                  ) : null}
                  <form action={logoutAction} className="mp-group">
                    <button type="submit">
                      <ILogout />
                      Sign out
                    </button>
                  </form>
                </div>
              </details>
            </>
          ) : (
            <>
              <Link className="btn btn-ghost btn-sm" href="/login">
                Log in
              </Link>
              <Link className="btn btn-ink btn-sm" href="/signup">
                Sign up
              </Link>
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
            </>
          )}
        </div>
      </div>
    </header>
  );
}
