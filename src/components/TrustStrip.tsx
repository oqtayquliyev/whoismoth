// Payment protection and the one rule that keeps it working, shown on the landing page, tables and the workspace.
import Link from 'next/link';

export function TrustStrip({ compact = false }: { compact?: boolean }) {
  return (
    <ul className={`trust${compact ? ' trust-compact' : ''}`} aria-label="How payments are protected">
      <li>
        <ShieldIcon />
        <span>
          <b>Payment protection</b>
          {compact ? null : <i>The client pays first. The money is held until they approve the work.</i>}
        </span>
      </li>
      <li>
        <LockIcon />
        <span>
          <b>Secure and private</b>
          {compact ? null : <i>Private table chat, contact details hidden, every profile and project reviewed by WhoIsMoth.</i>}
        </span>
      </li>
      <li className="trust-warn">
        <BanIcon />
        <span>
          <b>Paying outside WhoIsMoth = permanent ban</b>
          {compact ? null : (
            <i>
              Off-platform payments lose all protection and close both accounts for good. <Link href="/terms#off-platform">Terms</Link>
            </i>
          )}
        </span>
      </li>
    </ul>
  );
}

const ShieldIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
    <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />
    <path d="M8.5 12l2.5 2.5 4.5-5" strokeLinecap="round" />
  </svg>
);
const LockIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="5" y="10" width="14" height="10" rx="2" />
    <path d="M8 10V7a4 4 0 0 1 8 0v3" />
  </svg>
);
const BanIcon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill="none" stroke="currentColor" strokeWidth="2">
    <circle cx="12" cy="12" r="9" />
    <path d="M5.6 5.6l12.8 12.8" />
  </svg>
);
