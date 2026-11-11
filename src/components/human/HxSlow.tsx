// Shown instead of hanging when the database does not answer within the page's time budget.
import Link from 'next/link';
import { HxNav, type HxNavKey } from './HxNav.tsx';
import { HxIcon } from './HxIcon.tsx';

export function HxSlow({ active, href }: { active: HxNavKey; href: string }) {
  return (
    <>
      <HxNav active={active} />
      <div className="wrap ha">
        <div className="ha-empty" role="status" style={{ display: 'grid', gap: 12, justifyItems: 'center', padding: 40 }}>
          <HxIcon name="clock" size={28} />
          <b style={{ color: 'var(--ink)' }}>This view is taking longer than usual to load.</b>
          <span>The data is still being prepared. Try again in a few seconds.</span>
          <span style={{ display: 'flex', gap: 8 }}>
            <a className="btn btn-ink btn-sm" href={href}>
              Try again
            </a>
            <Link className="btn btn-sm" href="/human-jobs">
              Overview
            </Link>
          </span>
        </div>
      </div>
    </>
  );
}
