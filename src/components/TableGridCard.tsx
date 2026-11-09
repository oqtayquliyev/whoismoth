// A project card, shaped and laid out like the professional cards on Find Talent: the small round table sits where
// the profile picture would be, next to the project name, company and key numbers; then a grey description, the
// roles as tags, and a green outline button. Green rings on the table = people working now.
import Link from 'next/link';
import type { TableCard } from '@/lib/tables.ts';
import { money, seatName } from '@/lib/roles.ts';
import { MiniTable } from './MiniTable.tsx';
import { CompanyLogo } from './CompanyLogo.tsx';

const LIVE = ['taken', 'revision', 'submitted'];

export function TableGridCard({ card }: { card: TableCard }) {
  const p = card.product;
  const seats = card.seats as (TableCard['seats'][number] & { working_at?: string | null })[];
  const isWorking = (s: (typeof seats)[number]) => Boolean(s.working_at && s.judge_id && LIVE.includes(s.status));
  const pool = seats.reduce((a, s) => a + s.reward_cents, 0);
  const open = seats.filter((s) => s.status === 'open').length;
  const working = seats.filter(isWorking).length;
  const company = (p.company_name ?? '').trim();
  return (
    <Link href={`/p/${p.slug}`} className="tl-card tg-card">
      <span className="tl-top">
        <span className="tg-table">
          <MiniTable seats={seats.map((s) => ({ role: s.role, cents: s.reward_cents, open: s.status === 'open', working: isWorking(s) }))} total={pool} size={84} moth={false} />
        </span>
        <span className="tl-id">
          <b>{p.name}</b>
          <span className="tg-co">
            <CompanyLogo logoId={p.logo_id} name={company || card.ownerName} color={p.brand_color} size={20} />
            <span>{company || card.ownerName}</span>
          </span>
          <span className="tl-stats">
            <b>{money(pool)}</b>
            <span>{open ? `${open} open of ${seats.length}` : `${seats.length} roles filled`}</span>
            {working ? <span className="tg-live">● {working} working</span> : null}
          </span>
        </span>
      </span>
      <span className="tl-bio tg-desc">{p.tagline}</span>
      <span className="tl-tags">
        {seats.slice(0, 5).map((s) => (
          <span key={s.id} className={`tg-role${s.status === 'open' ? ' open' : ''}${isWorking(s) ? ' working' : ''}`}>
            {seatName(s)}
          </span>
        ))}
        {seats.length > 5 ? <span className="tg-role more">+{seats.length - 5}</span> : null}
      </span>
      <span className="tl-btn">{open ? 'See open roles' : 'See project'}</span>
    </Link>
  );
}
