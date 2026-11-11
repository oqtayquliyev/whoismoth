// Shown instead of hanging when the database does not answer within the page's time budget.
// It retries by itself a few times (most slow loads are a cold start or one dropped connection), and on the
// Role Market it keeps the page's own layout, with the menu on the right.
import Link from 'next/link';
import { HxNav, HxRailNav, type HxNavKey } from './HxNav.tsx';
import { HxIcon } from './HxIcon.tsx';
import { AutoRetry } from './AutoRetry.tsx';

function Panel({ href }: { href: string }) {
  return (
    <div className="ha-empty" role="status" style={{ display: 'grid', gap: 12, justifyItems: 'center', padding: 40 }}>
      <HxIcon name="clock" size={28} />
      <b style={{ color: 'var(--ink)' }}>Still loading…</b>
      <AutoRetry />
      <span style={{ display: 'flex', gap: 8 }}>
        <a className="btn btn-ink btn-sm" href={href}>
          Try again
        </a>
        <Link className="btn btn-sm" href="/human-jobs">
          Overview
        </Link>
      </span>
    </div>
  );
}

export function HxSlow({ active, href, rail = false }: { active: HxNavKey; href: string; rail?: boolean }) {
  if (rail) {
    return (
      <div className="wrap mk">
        <div className="mk-main">
          <Panel href={href} />
        </div>
        <aside className="mk-rail">
          <HxRailNav active={active} />
        </aside>
      </div>
    );
  }
  return (
    <>
      <HxNav active={active} />
      <div className="wrap ha">
        <Panel href={href} />
      </div>
    </>
  );
}
