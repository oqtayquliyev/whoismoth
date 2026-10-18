import Link from 'next/link';
import { MothEmblem } from './Moth.tsx';

const LINKS = [
  ['/admin', 'Overview'],
  ['/admin/reports', 'Analyses'],
  ['/admin/payments', 'Payments'],
  ['/admin/settings', 'Settings'],
  ['/admin/audit', 'Privacy and audit'],
];

export function AdminShell({ email, active, children }: { email: string; active: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-page px-5 py-10 sm:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-5">
        <div className="flex items-center gap-3">
          <MothEmblem size={30} />
          <p className="font-display text-lg">Admin</p>
        </div>
        <form action="/api/auth/logout" method="post" className="flex items-center gap-3 text-sm text-ivory-muted">
          <span className="hidden sm:inline">{email}</span>
          <button className="btn-quiet !min-h-[34px] !px-3">Sign out</button>
        </form>
      </div>
      <nav aria-label="Admin" className="-mx-1 mt-4 flex gap-1 overflow-x-auto pb-1">
        {LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={active === href ? 'page' : undefined}
            className={`whitespace-nowrap rounded-[3px] px-3 py-2 text-sm transition-colors ${active === href ? 'bg-ivory/10 text-ivory' : 'text-ivory-muted hover:text-ivory'}`}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="mt-8">{children}</div>
    </div>
  );
}

export function Metric({ label, value, note }: { label: string; value: string | number; note?: string }) {
  return (
    <div className="bg-ink p-5">
      <p className="text-sm text-ivory-faint">{label}</p>
      <p className="mt-1.5 font-display text-2xl tabular-nums">{value}</p>
      {note && <p className="mt-1 text-xs text-ivory-faint">{note}</p>}
    </div>
  );
}

export const th = 'border-b border-rule px-3 py-2.5 text-left text-xs font-medium text-ivory-faint';
export const td = 'border-b border-rule px-3 py-2.5 align-top text-sm';

export function money(cents: number, currency = 'usd') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currency.toUpperCase() }).format(cents / 100);
}
export function when(iso: string | null) {
  return iso ? new Date(iso).toLocaleString('en-US', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'UTC' }) + ' UTC' : '—';
}
