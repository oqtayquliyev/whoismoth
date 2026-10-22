'use client';
import Link from 'next/link';
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { ROLES, money } from '@/lib/roles.ts';
import type { FormState } from '@/app/actions/types.ts';
import { RoundTableSvg, useBottle, type TableSeat } from './RoundTable.tsx';
import { IconBottle } from './ui.tsx';

type Claim = (prev: FormState, fd: FormData) => Promise<FormState>;

function ClaimButton({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-ember" type="submit" disabled={pending}>
      {pending ? 'Pulling up a chair…' : label}
    </button>
  );
}

function SeatBrief({ seat, funded }: { seat: TableSeat; funded: boolean }) {
  const r = ROLES[seat.role];
  return (
    <div className="row" style={{ ['--gap' as string]: '12px', alignItems: 'flex-start' }}>
      <span className="seat-badge" style={{ background: r.color }} aria-hidden="true">
        {r.name[0]}
      </span>
      <div className="grow">
        <p className="strong">{r.name} seat</p>
        <p className="small muted">
          {r.asks} · about {r.minutes} min · {seat.rewardCents ? `${money(seat.rewardCents)}${funded ? '' : ' (after funding)'}` : 'free, earns XP'}
        </p>
      </div>
    </div>
  );
}

/** Landing-page demo: spins locally, claims nothing. */
export function HeroTable({ seats }: { seats: TableSeat[] }) {
  const { rotation, spinning, spinTo } = useBottle(28);
  const [landed, setLanded] = useState<number | null>(null);
  const spin = () => {
    setLanded(null);
    const pick = Math.floor(Math.random() * seats.length);
    spinTo(pick, seats.length, () => setLanded(pick));
  };
  return (
    <div>
      <RoundTableSvg seats={seats} rotation={rotation} lit={landed} label="Review table with five seats" portraits idPrefix="hero" />
      <div className="rt-controls" style={{ gap: 10, flexWrap: 'wrap' }}>
        <button className="btn btn-ink" onClick={spin} disabled={spinning}>
          <IconBottle /> {spinning ? 'Spinning…' : landed === null ? 'Spin the bottle' : 'Spin again'}
        </button>
      </div>
      <p className="small muted" style={{ textAlign: 'center', marginTop: 10, minHeight: 24 }} aria-live="polite">
        {landed !== null ? (
          <>
            It points at <b style={{ color: ROLES[seats[landed].role].color }}>{seats[landed].person}</b>, your{' '}
            <b style={{ color: ROLES[seats[landed].role].color }}>{ROLES[seats[landed].role].name}</b>.{' '}
            <Link className="link" href="/spin">
              Spin for a real one
            </Link>
          </>
        ) : (
          'Spin to see which seat the bottle gives you.'
        )}
      </p>
    </div>
  );
}

/** Product page: pick a seat by clicking it, or let the bottle choose (spin bonus XP on approval). */
export function ProductTable({
  seats,
  claim,
  back,
  funded,
  blocked,
  productName,
}: {
  seats: TableSeat[];
  claim: Claim;
  back: string;
  funded: boolean;
  /** Why the viewer cannot claim, or null when they can. */
  blocked: { text: string; href?: string; cta?: string } | null;
  productName: string;
}) {
  const { rotation, spinning, spinTo } = useBottle(18);
  const [picked, setPicked] = useState<{ i: number; spun: boolean } | null>(null);
  const [state, action] = useActionState(claim, {});
  const open = seats.map((s, i) => (s.open ? i : -1)).filter((i) => i >= 0);
  const spin = () => {
    if (!open.length) return;
    setPicked(null);
    const pick = open[Math.floor(Math.random() * open.length)];
    spinTo(pick, seats.length, () => setPicked({ i: pick, spun: true }));
  };
  const seat = picked ? seats[picked.i] : null;
  return (
    <div>
      <RoundTableSvg seats={seats} rotation={rotation} lit={picked?.i ?? null} onSeat={spinning ? undefined : (i) => setPicked({ i, spun: false })} label={`${productName} review table`} />
      <div className="rt-controls" style={{ gap: 10 }}>
        <button className="btn btn-ink" onClick={spin} disabled={spinning || !open.length}>
          <IconBottle /> {open.length ? (spinning ? 'Spinning…' : 'Spin for a seat') : 'Table is full'}
        </button>
      </div>
      <div className="rt-result" aria-live="polite">
        {seat ? (
          <div className="card card-tight stack" style={{ ['--gap' as string]: '12px' }}>
            <SeatBrief seat={seat} funded={funded} />
            {picked?.spun ? <p className="tiny muted">The bottle chose this seat. Take it and finish the take for a spin bonus of +5 XP.</p> : null}
            {blocked ? (
              <p className="small">
                {blocked.text}{' '}
                {blocked.href ? (
                  <Link className="link" href={blocked.href}>
                    {blocked.cta}
                  </Link>
                ) : null}
              </p>
            ) : (
              <form action={action} className="row row-wrap">
                <input type="hidden" name="seatId" value={seat.id} />
                <input type="hidden" name="viaSpin" value={picked?.spun ? '1' : '0'} />
                <input type="hidden" name="back" value={back} />
                <ClaimButton label="Take this seat" />
                <button type="button" className="btn btn-ghost" onClick={() => setPicked(null)}>
                  Not this one
                </button>
              </form>
            )}
            {state.error ? <p className="notice notice-bad small">{state.error}</p> : null}
          </div>
        ) : open.length ? (
          <p className="small muted" style={{ textAlign: 'center' }}>
            Click an open seat or spin the bottle. You get 48 hours to write your take.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export interface SpinTable {
  productId: string;
  slug: string;
  name: string;
  tagline: string;
  funded: boolean;
  seats: TableSeat[];
  candidates: number[];
}

/** /spin: the bottle picks a table and a seat for you. */
export function SpinRoulette({ tables, claim, signedIn }: { tables: SpinTable[]; claim: Claim; signedIn: boolean }) {
  const { rotation, spinning, spinTo } = useBottle(0);
  const [current, setCurrent] = useState<number>(0);
  const [landed, setLanded] = useState<number | null>(null);
  const [state, action] = useActionState(claim, {});
  const flat = tables.flatMap((t, ti) => t.candidates.map((si) => ({ ti, si })));
  const spin = () => {
    if (!flat.length) return;
    const pick = flat[Math.floor(Math.random() * flat.length)];
    setLanded(null);
    setCurrent(pick.ti);
    spinTo(pick.si, tables[pick.ti].seats.length, () => setLanded(pick.si));
  };
  const table = tables[current];
  if (!table) {
    return (
      <div className="empty">
        <h3 className="h3">No open seats right now</h3>
        <p className="small">Every table is full or you already sit at all of them. Check back soon, or put your own product on the table.</p>
        <p style={{ marginTop: 14 }}>
          <Link className="btn btn-ember" href="/submit">
            Put a product on the table
          </Link>
        </p>
      </div>
    );
  }
  const seat = landed !== null ? table.seats[landed] : null;
  return (
    <div className="stack" style={{ ['--gap' as string]: '8px' }}>
      <div style={{ textAlign: 'center', minHeight: 52 }} aria-live="polite">
        {landed !== null ? (
          <>
            <p className="h3">{table.name}</p>
            <p className="small muted">{table.tagline}</p>
          </>
        ) : (
          <p className="muted small">{spinning ? 'The bottle is choosing…' : `${flat.length} open seat${flat.length === 1 ? '' : 's'} across ${tables.length} table${tables.length === 1 ? '' : 's'}`}</p>
        )}
      </div>
      <RoundTableSvg seats={table.seats} rotation={rotation} lit={landed} label="Spin table" />
      <div className="rt-controls">
        <button className="btn btn-ink btn-lg" onClick={spin} disabled={spinning}>
          <IconBottle size={18} /> {spinning ? 'Spinning…' : landed === null ? 'Spin the bottle' : 'Spin again'}
        </button>
      </div>
      {seat ? (
        <div className="card stack" style={{ ['--gap' as string]: '12px', marginTop: 16 }}>
          <SeatBrief seat={seat} funded={table.funded} />
          <div className="row row-wrap">
            {signedIn ? (
              <form action={action}>
                <input type="hidden" name="seatId" value={seat.id} />
                <input type="hidden" name="viaSpin" value="1" />
                <input type="hidden" name="back" value="/spin" />
                <ClaimButton label="Take this seat (+5 XP bonus)" />
              </form>
            ) : (
              <Link className="btn btn-ember" href="/signup?next=/spin">
                Sign up to take this seat
              </Link>
            )}
            <Link className="btn" href={`/p/${table.slug}`}>
              See the table
            </Link>
          </div>
          {state.error ? <p className="notice notice-bad small">{state.error}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
