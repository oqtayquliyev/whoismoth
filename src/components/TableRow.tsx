import Link from 'next/link';
import type { TableCard } from '@/lib/tables.ts';
import { money } from '@/lib/roles.ts';
import { upvoteAction } from '@/app/actions/tables.ts';
import { IconChair, IconUp, SeatBar, Tile, timeLeft } from './ui.tsx';

export function UpvoteButton({ productId, count, on, back, large = false }: { productId: string; count: number; on: boolean; back: string; large?: boolean }) {
  return (
    <form action={upvoteAction}>
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="back" value={back} />
      <button type="submit" className={`counter${on ? ' on' : ''}`} style={large ? { width: 72, height: 64 } : undefined} aria-pressed={on} aria-label={`${on ? 'Remove upvote' : 'Upvote'}, ${count} upvotes`}>
        <IconUp />
        <span className="num">{count}</span>
      </button>
    </form>
  );
}

export function TableRow({ card, rank, upvoted, back }: { card: TableCard; rank?: number; upvoted: boolean; back: string }) {
  const p = card.product;
  const open = card.seats.filter((s) => s.status === 'open').length;
  return (
    <div className="trow">
      <Link href={`/p/${p.slug}`} tabIndex={-1} aria-hidden="true">
        <Tile name={p.name} seed={p.id} />
      </Link>
      <div style={{ minWidth: 0 }}>
        <Link href={`/p/${p.slug}`} className="trow-title">
          {rank ? `${rank}. ` : ''}
          {p.name}
        </Link>
        <p className="trow-tag">{p.tagline}</p>
        <div className="tags">
          <SeatBar seats={card.seats} />
          <span className="sep" />
          <span>{open ? `${open} open seat${open === 1 ? '' : 's'}` : 'Table full'}</span>
          <span className="sep" />
          <span>{p.category}</span>
          {p.reward_pool_cents > 0 ? (
            <>
              <span className="sep" />
              <span style={{ color: 'var(--ok)', fontWeight: 600 }}>{money(p.reward_pool_cents)} in rewards</span>
            </>
          ) : null}
          {p.status === 'open' ? (
            <>
              <span className="sep" />
              <span>{timeLeft(p.deadline_at)}</span>
            </>
          ) : null}
        </div>
      </div>
      <div className="counters">
        <Link href={`/p/${p.slug}#table`} className="counter counter-static hide-xs" aria-label={`${5 - open} of 5 seats taken`}>
          <IconChair />
          <span className="num">{5 - open}/5</span>
        </Link>
        <UpvoteButton productId={p.id} count={p.upvote_count} on={upvoted} back={back} />
      </div>
    </div>
  );
}
