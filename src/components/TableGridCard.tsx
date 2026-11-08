// A table as a card in the project grid: project name, a small round table (green = working now), the company's
// logo and name, a short grey description, and the roles with their state. The whole card opens the project.
import Link from 'next/link';
import type { TableCard } from '@/lib/tables.ts';
import { money, seatName } from '@/lib/roles.ts';
import { MiniTable } from './MiniTable.tsx';
import { CompanyLogo } from './CompanyLogo.tsx';

const LIVE = ['taken', 'revision', 'submitted'];

export function TableGridCard({ card }: { card: TableCard }) {
  const p = card.product;
  const seats = card.seats as (TableCard['seats'][number] & { working_at?: string | null })[];
  const pool = seats.reduce((a, s) => a + s.reward_cents, 0);
  const open = seats.filter((s) => s.status === 'open').length;
  const working = seats.filter((s) => s.working_at && s.judge_id && LIVE.includes(s.status)).length;
  const company = (p.company_name ?? '').trim();
  return (
    <Link href={`/p/${p.slug}`} className="tg-card">
      <span className="tg-name">{p.name}</span>
      <span className="tg-table">
        <MiniTable seats={seats.map((s) => ({ role: s.role, cents: s.reward_cents, open: s.status === 'open', working: Boolean(s.working_at && s.judge_id && LIVE.includes(s.status)) }))} total={pool} size={150} moth={false} />
      </span>
      <span className="tg-co">
        <CompanyLogo logoId={p.logo_id} name={company || card.ownerName} color={p.brand_color} size={26} />
        <b>{company || card.ownerName}</b>
      </span>
      <span className="tg-desc">{p.tagline}</span>
      <span className="tg-roles">
        {seats.slice(0, 6).map((s) => (
          <span key={s.id} className={`tg-role${s.status === 'open' ? ' open' : ''}${s.working_at && LIVE.includes(s.status) ? ' working' : ''}`}>
            {seatName(s)}
          </span>
        ))}
        {seats.length > 6 ? <span className="tg-role more">+{seats.length - 6}</span> : null}
      </span>
      <span className="tg-foot">
        <span>{open ? `${open} open of ${seats.length}` : `${seats.length} roles filled`}</span>
        {working ? <span className="tg-live">{working} working</span> : null}
        <span className="tg-pool">{money(pool)}</span>
      </span>
    </Link>
  );
}
