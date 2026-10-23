'use client';
import { useState } from 'react';
import Link from 'next/link';
import type { AvatarLook, CitySeat, CityStore } from '@/lib/city/types.ts';
import { SKIN, HAIR, TOP, BOTTOM, SHOES, HAIR_STYLES, ACCESSORIES, BUILDS, TOP_STYLES, BOTTOM_STYLES } from '@/lib/city/look.ts';
import { PLAYER_OUTFITS, OUTFIT_LABEL } from '@/lib/city/outfits.ts';
import { ROLES, money } from '@/lib/roles.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { claimSeatAction } from '@/app/actions/tables.ts';
import { requestSeatAction, cancelRequestAction } from '@/app/actions/city.ts';

export interface NpcInfo {
  title: string;
  subtitle: string;
  lines: string[];
  links: { href: string; label: string }[];
}

function Swatches({ label, colors, value, onPick, disabled }: { label: string; colors: readonly string[]; value: number; onPick: (i: number) => void; disabled?: boolean }) {
  return (
    <div className="av-row" style={disabled ? { opacity: 0.45 } : undefined}>
      <span>{label}</span>
      <div>
        {colors.map((c, i) => (
          <button key={c} type="button" className="av-sw" style={{ background: c }} aria-pressed={i === value} aria-label={`${label} ${i + 1}`} onClick={() => onPick(i)} disabled={disabled} />
        ))}
      </div>
    </div>
  );
}

export function AvatarEditor({ look, setLook, onClose, reset, signedIn }: { look: AvatarLook; setLook: (l: AvatarLook) => void; onClose: () => void; reset: () => void; signedIn: boolean }) {
  const set = (p: Partial<AvatarLook>) => setLook({ ...look, ...p });
  const uniform = look.outfit !== 'casual';
  return (
    <div className="city-side city-avatar" role="dialog" aria-label="Avatar">
      <div className="city-side-h">
        <b>Your look</b>
        <button type="button" className="city-x" onClick={onClose} aria-label="Close">
          ×
        </button>
      </div>
      <div className="av-row">
        <span>Outfit</span>
        <div className="av-pills">
          {PLAYER_OUTFITS.map((o) => (
            <button key={o} type="button" aria-pressed={look.outfit === o} onClick={() => set({ outfit: o })}>
              {OUTFIT_LABEL[o]}
            </button>
          ))}
        </div>
      </div>
      <Swatches label="Skin" colors={SKIN} value={look.skin} onPick={(i) => set({ skin: i })} />
      <div className="av-row">
        <span>Build</span>
        <div className="av-pills">
          {BUILDS.map((b, i) => (
            <button key={b} type="button" aria-pressed={look.build === i} onClick={() => set({ build: i })}>
              {b}
            </button>
          ))}
        </div>
      </div>
      <div className="av-row">
        <span>Hair style</span>
        <div className="av-pills">
          {HAIR_STYLES.map((h) => (
            <button key={h} type="button" aria-pressed={look.hairStyle === h} onClick={() => set({ hairStyle: h })}>
              {h}
            </button>
          ))}
        </div>
      </div>
      <Swatches label="Hair colour" colors={HAIR} value={look.hair} onPick={(i) => set({ hair: i })} />
      <div className="av-row" style={uniform ? { opacity: 0.45 } : undefined}>
        <span>Clothes</span>
        <div className="av-pills">
          {TOP_STYLES.map((n, i) => (
            <button key={n} type="button" disabled={uniform} aria-pressed={look.topStyle === i} onClick={() => set({ topStyle: i })}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="av-row" style={uniform || look.topStyle === 5 ? { opacity: 0.45 } : undefined}>
        <span>Bottoms</span>
        <div className="av-pills">
          {BOTTOM_STYLES.map((n, i) => (
            <button key={n} type="button" disabled={uniform || look.topStyle === 5} aria-pressed={look.bottomStyle === i} onClick={() => set({ bottomStyle: i })}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <Swatches label={uniform ? 'Top (casual only)' : 'Top'} colors={TOP} value={look.top} onPick={(i) => set({ top: i })} disabled={uniform} />
      <Swatches label={uniform ? 'Trousers (casual only)' : 'Trousers'} colors={BOTTOM} value={look.bottom} onPick={(i) => set({ bottom: i })} disabled={uniform} />
      <Swatches label={uniform ? 'Shoes (casual only)' : 'Shoes'} colors={SHOES} value={look.shoes} onPick={(i) => set({ shoes: i })} disabled={uniform} />
      <div className="av-row">
        <span>Extra</span>
        <div className="av-pills">
          {ACCESSORIES.map((a) => (
            <button key={a} type="button" aria-pressed={look.accessory === a} onClick={() => set({ accessory: a })}>
              {a}
            </button>
          ))}
        </div>
      </div>
      <div className="av-foot">
        <button type="button" className="btn btn-ghost" onClick={reset}>
          Reset
        </button>
        <button type="button" className="btn btn-ember" onClick={onClose}>
          Done
        </button>
      </div>
      <p className="muted" style={{ fontSize: 12 }}>
        Saved on this device. {signedIn ? '' : 'Sign in to be recognised by your name.'}
      </p>
    </div>
  );
}

export function NpcDialog({ npc, onClose }: { npc: NpcInfo; onClose: () => void }) {
  return (
    <div className="city-modal" role="dialog" aria-label={npc.title}>
      <button type="button" className="city-x" onClick={onClose} aria-label="Close">
        ×
      </button>
      <p className="muted" style={{ margin: 0 }}>
        {npc.subtitle}
      </p>
      <h2 style={{ margin: '4px 0 8px' }}>{npc.title}</h2>
      {npc.lines.map((l) => (
        <p key={l}>{l}</p>
      ))}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        {npc.links.map((l) => (
          <Link key={l.href} className="btn btn-ghost" href={l.href}>
            {l.label}
          </Link>
        ))}
      </div>
    </div>
  );
}

export function DealDialog({ store, dialog, onClose, locked, onToggleLock, lockBusy, siteUrl, myRequest, onShareChat }: { store: CityStore; dialog: { kind: 'seat'; seat: CitySeat } | { kind: 'creator' }; onClose: () => void; locked: boolean; onToggleLock: () => void; lockBusy: boolean; siteUrl: string; myRequest: { id: string; status: string } | null; onShareChat: (text: string) => void }) {
  const [local, setLocal] = useState<{ id: string; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const page = store.demo ? `/${store.slug}` : `/p/${store.slug}`;
  const back = `/city?day=${store.day}&store=${encodeURIComponent(store.slug)}`;
  if (dialog.kind === 'creator') {
    return (
      <div className="city-modal" role="dialog" aria-label={store.name}>
        <button type="button" className="city-x" onClick={onClose} aria-label="Close">
          ×
        </button>
        <p className="muted" style={{ margin: 0 }}>
          {store.category}
        </p>
        <h2 style={{ margin: '4px 0 8px' }}>{store.name}</h2>
        <p>{store.tagline}</p>
        <p>
          <b>The client asks:</b> {store.question}
        </p>
        <p className="muted">
          {money(store.poolCents)} on the table · {store.seats.filter((s) => s.status === 'open').length} of {store.seats.length} seats open · by {store.ownerName}
        </p>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <Link className="btn btn-ember" href={page}>
            {store.mine ? 'Manage this table' : 'Open the full table'}
          </Link>
          {store.ownerHandle ? (
            <Link className="btn btn-ghost" href={`/u/${store.ownerHandle}`}>
              Client profile
            </Link>
          ) : null}
          {store.mine && !store.demo ? (
            <button type="button" className="btn btn-ghost" onClick={onToggleLock} disabled={lockBusy}>
              {locked ? '🔓 Unlock the door' : '🔒 Lock the door'}
            </button>
          ) : null}
        </div>
        {store.mine && !store.demo ? <p className="muted" style={{ fontSize: 12, marginTop: 8 }}>{locked ? 'The door is locked: only you and the people seated at the table can come in.' : 'Lock the door to keep visitors out while you work with your team.'}</p> : null}
      </div>
    );
  }
  const seat = dialog.seat;
  const role = ROLES[seat.role];
  const open = seat.status === 'open' && store.state === 'open' && !store.demo && !store.mine;
  const req = local ?? myRequest;
  const reqStatus = req && req.status !== 'cancelled' && req.status !== 'declined' ? req.status : null;
  const needsApproval = store.approveSeats && open && reqStatus !== 'approved';
  const seatLink = `${siteUrl.replace(/\/$/, '')}/city?day=${store.day}&store=${encodeURIComponent(store.slug)}&seat=${encodeURIComponent(seat.id)}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(seatLink);
      setNote('Seat link copied. Send it to someone to invite them to this seat.');
    } catch {
      window.prompt('Copy this link', seatLink);
    }
  };
  const ask = async () => {
    setBusy(true);
    const r = await requestSeatAction(seat.id);
    setBusy(false);
    if (r.ok) {
      setLocal({ id: req?.id ?? '', status: r.status });
      setNote('Sent! The client sees you waiting by the door and can accept.');
    } else setNote(r.error);
  };
  const cancel = async () => {
    if (!req?.id) return;
    setBusy(true);
    await cancelRequestAction(req.id);
    setBusy(false);
    setLocal({ id: req.id, status: 'cancelled' });
    setNote('Request cancelled.');
  };
  return (
    <div className="city-modal" role="dialog" aria-label={`${role?.name} seat`}>
      <button type="button" className="city-x" onClick={onClose} aria-label="Close">
        ×
      </button>
      <p className="muted" style={{ margin: 0 }}>
        {store.name} · seat {seat.step}
      </p>
      <h2 style={{ margin: '4px 0 8px', color: role?.color }}>
        {role?.name} · {money(seat.cents)}
      </h2>
      <p>{role?.asks}</p>
      {seat.status !== 'open' ? (
        <p>
          <b>{seat.name ?? 'Someone'}</b> holds this seat ({seat.status}).
          {seat.handle ? (
            <>
              {' '}
              <Link href={`/u/${seat.handle}`}>View profile</Link>
            </>
          ) : null}
        </p>
      ) : (
        <ul className="muted" style={{ paddingLeft: 18, margin: '0 0 10px' }}>
          <li>About {role?.minutes} minutes of work</li>
          <li>Task mode: {seat.mode.replace(/_/g, ' ')}</li>
          {seat.evidence ? <li>Proof needed: {seat.evidence}</li> : null}
          {seat.criteria ? <li>Accepted when: {seat.criteria}</li> : null}
          <li>Closes {new Date(store.deadline).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</li>
        </ul>
      )}
      {needsApproval ? (
        <div>
          <p className="muted" style={{ margin: '0 0 8px' }}>
            The client chooses who sits here. Ask first: you appear at the door with a speech bubble and they can accept.
          </p>
          {reqStatus === 'pending' ? (
            <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
              <span className="chip">Waiting for the client…</span>
              <button type="button" className="btn btn-ghost" onClick={cancel} disabled={busy}>
                Cancel request
              </button>
            </div>
          ) : (
            <button type="button" className="btn btn-ember" onClick={ask} disabled={busy}>
              {busy ? 'Asking…' : 'Ask the client for this seat'}
            </button>
          )}
        </div>
      ) : open ? (
        <ActionForm action={claimSeatAction}>
          <input type="hidden" name="seatId" value={seat.id} />
          <input type="hidden" name="back" value={back} />
          <label className="check" style={{ display: 'flex', gap: 8, alignItems: 'flex-start', margin: '8px 0 12px' }}>
            <input type="checkbox" name="terms" />
            <span>I agree to the seat terms and the pay shown here.</span>
          </label>
          <SubmitButton pendingText="Taking the seat…">Shake hands and sit down</SubmitButton>
        </ActionForm>
      ) : (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {seat.status === 'open' && store.mine ? <span className="muted">This is your own table.</span> : null}
          {seat.status === 'open' && store.demo ? <span className="muted">An example table: not claimable.</span> : null}
          <Link className="btn btn-ghost" href={page}>
            Open the full table
          </Link>
        </div>
      )}
      {reqStatus === 'approved' && open ? <p className="muted" style={{ margin: '8px 0 0' }}>The client approved you. Take the seat within 48 hours.</p> : null}
      {!store.demo ? (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
          <button type="button" className="btn btn-ghost" onClick={copy}>
            🔗 Copy seat link
          </button>
          <button type="button" className="btn btn-ghost" onClick={() => onShareChat(seatLink)}>
            💬 Share in chat
          </button>
        </div>
      ) : null}
      {note ? (
        <p className="muted" role="status" style={{ margin: '8px 0 0', fontSize: 13 }}>
          {note}
        </p>
      ) : null}
    </div>
  );
}
