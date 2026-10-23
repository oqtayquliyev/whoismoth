'use client';
// Panels for the status line, the talent pools, other players, the client's room settings and seat proposals.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ROLES, type RoleKey } from '@/lib/roles.ts';
import { setStatusAction, talentAction, setRoomLimitAction, requestSeatAction } from '@/app/actions/city.ts';
import type { Status, StatusKind } from '@/lib/city/status.ts';

// the same limits the server enforces (kept here so the browser bundle does not pull in server code)
const STATUS_MAX = 80;
const ROOM_LIMIT_MIN = 2;
const ROOM_LIMIT_MAX = 30;
const PROPOSAL_MIN = 20;
const PROPOSAL_MAX = 600;

export const STATUS_COLOR: Record<string, string> = { work: '#2f9e6b', hiring: '#e8553d', note: '#5b6475' };
export const POOL_ROLES: RoleKey[] = ['designer', 'developer', 'copywriter', 'tester', 'analyst', 'strategist'];

const PRESETS: { kind: StatusKind; text: string }[] = [
  { kind: 'work', text: 'Looking for a job' },
  { kind: 'work', text: 'Open to small gigs this week' },
  { kind: 'hiring', text: 'Need a tester · $50' },
  { kind: 'hiring', text: 'Need a logo · $50' },
  { kind: 'note', text: 'Just looking around' },
];

function Close({ onClose }: { onClose: () => void }) {
  return (
    <button type="button" className="city-x" onClick={onClose} aria-label="Close">
      ×
    </button>
  );
}

export function StatusDialog({ current, onClose, onSaved }: { current: Status; onClose: () => void; onSaved: (s: Status) => void }) {
  const [kind, setKind] = useState<StatusKind>((current.kind || 'work') as StatusKind);
  const [text, setText] = useState(current.text);
  const [role, setRole] = useState<string>(current.role || 'designer');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const save = async (clear = false) => {
    setBusy(true);
    setErr('');
    const r = await setStatusAction({ kind, text: clear ? '' : text, role: kind === 'note' ? '' : role });
    setBusy(false);
    if (r.ok) {
      onSaved(r.status);
      onClose();
    } else setErr(r.error);
  };
  return (
    <div className="city-modal" role="dialog" aria-label="Your status">
      <Close onClose={onClose} />
      <h2 style={{ margin: '0 0 4px' }}>Your status</h2>
      <p className="muted" style={{ margin: '0 0 10px' }}>Shown above your head. Anyone can click you to see more.</p>
      <div className="av-pills" style={{ marginBottom: 10 }}>
        {([['work', 'Open to work'], ['hiring', 'Hiring'], ['note', 'Just a note']] as const).map(([k, l]) => (
          <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)}>
            {l}
          </button>
        ))}
      </div>
      {kind !== 'note' ? (
        <label style={{ display: 'block', marginBottom: 10 }}>
          <span className="muted">{kind === 'work' ? 'I work as' : 'I need a'}</span>{' '}
          <select value={role} onChange={(e) => setRole(e.target.value)}>
            {(Object.keys(ROLES) as RoleKey[]).map((r) => (
              <option key={r} value={r}>
                {ROLES[r].name}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <input value={text} maxLength={STATUS_MAX} onChange={(e) => setText(e.target.value)} placeholder="e.g. Looking for a job, or Client needs a tester for $50" aria-label="Status text" style={{ width: '100%' }} />
      <div className="muted" style={{ fontSize: 12, textAlign: 'right' }}>
        {text.length}/{STATUS_MAX}
      </div>
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '6px 0 10px' }}>
        {PRESETS.map((p) => (
          <button key={p.text} type="button" className="chip" onClick={() => { setKind(p.kind); setText(p.text); }}>
            {p.text}
          </button>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 12, margin: '0 0 10px' }}>No links, emails or phone numbers. Keep deals on WhoIsMoth.</p>
      {err ? <p role="alert" style={{ color: '#b3261e', margin: '0 0 8px' }}>{err}</p> : null}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-ember" disabled={busy || !text.trim()} onClick={() => save(false)}>
          {busy ? 'Saving…' : 'Show it'}
        </button>
        {current.text ? (
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => save(true)}>
            Clear status
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function PoolDialog({ role, onClose, myStatus, onPickMine, guest }: { role: RoleKey; onClose: () => void; myStatus: Status; onPickMine: () => void; guest: boolean }) {
  const [list, setList] = useState<{ name: string; handle: string; text: string }[] | null>(null);
  useEffect(() => {
    let live = true;
    talentAction(role).then((r) => live && setList(r)).catch(() => live && setList([]));
    return () => {
      live = false;
    };
  }, [role]);
  const r = ROLES[role];
  const inPool = myStatus.kind === 'work' && myStatus.role === role;
  return (
    <div className="city-modal" role="dialog" aria-label={`${r.name} talent pool`}>
      <Close onClose={onClose} />
      <p className="muted" style={{ margin: 0 }}>🏊 Talent pool</p>
      <h2 style={{ margin: '4px 0 8px', color: r.color }}>{r.name}s</h2>
      <p className="muted" style={{ margin: '0 0 10px' }}>People who said they are open to work as a {r.name.toLowerCase()} in the last 30 days.</p>
      {list === null ? <p>Looking…</p> : list.length === 0 ? <p>Nobody is swimming here yet.</p> : (
        <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 10px', display: 'grid', gap: 8 }}>
          {list.map((t) => (
            <li key={t.handle} style={{ display: 'flex', justifyContent: 'space-between', gap: 8, alignItems: 'center' }}>
              <span>
                <b>{t.name}</b>
                <br />
                <span className="muted" style={{ fontSize: 13 }}>{t.text}</span>
              </span>
              <Link className="btn btn-ghost" href={`/u/${t.handle}`}>Profile</Link>
            </li>
          ))}
        </ul>
      )}
      {guest ? <p className="muted">Sign in to jump in.</p> : (
        <button type="button" className="btn btn-ember" onClick={onPickMine}>
          {inPool ? 'You are in this pool · edit' : `🏊 Jump in as a ${r.name.toLowerCase()}`}
        </button>
      )}
    </div>
  );
}

export function PlayerCard({ player, onClose }: { player: { name: string; handle: string; title: string; status: Status }; onClose: () => void }) {
  const s = player.status;
  const role = s.role ? ROLES[s.role as RoleKey] : null;
  return (
    <div className="city-modal" role="dialog" aria-label={player.name}>
      <Close onClose={onClose} />
      <h2 style={{ margin: '0 0 2px' }}>{player.name}</h2>
      <p className="muted" style={{ margin: '0 0 10px' }}>@{player.handle} · {player.title}</p>
      {s.text ? (
        <div style={{ borderLeft: `4px solid ${STATUS_COLOR[s.kind] ?? '#999'}`, padding: '4px 10px', margin: '0 0 12px' }}>
          <b>{s.kind === 'work' ? 'Open to work' : s.kind === 'hiring' ? 'Hiring' : 'Says'}{role ? ` · ${role.name}` : ''}</b>
          <br />
          {s.text}
        </div>
      ) : <p className="muted">No status right now.</p>}
      <Link className="btn btn-ghost" href={`/u/${player.handle}`}>View profile</Link>
    </div>
  );
}

export function SettingsDialog({ productId, limit, locked, onLimit, onToggleLock, lockBusy, slug, onClose }: { productId: string; limit: number; locked: boolean; onLimit: (n: number) => void; onToggleLock: () => void; lockBusy: boolean; slug: string; onClose: () => void }) {
  const [n, setN] = useState(limit);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const save = async (v: number) => {
    const next = Math.max(ROOM_LIMIT_MIN, Math.min(ROOM_LIMIT_MAX, v));
    setN(next);
    setBusy(true);
    const r = await setRoomLimitAction(productId, next);
    setBusy(false);
    if (r.ok) {
      onLimit(r.limit);
      setMsg(`Saved. Up to ${r.limit} visitors at once.`);
    } else setMsg(r.error);
  };
  return (
    <div className="city-modal" role="dialog" aria-label="Room settings">
      <Close onClose={onClose} />
      <h2 style={{ margin: '0 0 8px' }}>⚙️ Room settings</h2>
      <p style={{ margin: '0 0 6px' }}><b>How many people can be in the room</b></p>
      <div className="row" style={{ gap: 10, alignItems: 'center' }}>
        <button type="button" className="btn btn-ghost" disabled={busy || n <= ROOM_LIMIT_MIN} onClick={() => save(n - 1)} aria-label="Fewer">−</button>
        <b style={{ fontSize: 22, minWidth: 32, textAlign: 'center' }}>{n}</b>
        <button type="button" className="btn btn-ghost" disabled={busy || n >= ROOM_LIMIT_MAX} onClick={() => save(n + 1)} aria-label="More">+</button>
        <span className="muted">default 8, up to {ROOM_LIMIT_MAX}</span>
      </div>
      <p className="muted" style={{ fontSize: 12, margin: '6px 0 12px' }}>You and the people seated at your table can always come in, even when the room is full.</p>
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn btn-ghost" onClick={onToggleLock} disabled={lockBusy}>{locked ? '🔓 Unlock the door' : '🔒 Lock the door'}</button>
        <Link className="btn btn-ghost" href={`/p/${slug}`} target="_blank" rel="noopener">All table settings ↗</Link>
      </div>
      {msg ? <p role="status" className="muted" style={{ margin: '8px 0 0' }}>{msg}</p> : null}
    </div>
  );
}

const ALLOWED = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/** A proposal to the client: a short message, an optional link and an optional image. One per person per table. */
export function ProposalForm({ seatId, onSent }: { seatId: string; onSent: () => void }) {
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [sent, setSent] = useState(false);
  const pick = (f: File | null) => {
    setErr('');
    if (f && (!ALLOWED.includes(f.type) || f.size > 5 * 1024 * 1024)) {
      setErr('Attach a PNG, JPG, WebP or GIF image up to 5 MB. Other file types are not accepted.');
      return;
    }
    setFile(f);
  };
  const short = text.trim().length < PROPOSAL_MIN;
  const send = async () => {
    if (busy || sent) return;
    setBusy(true);
    setErr('');
    try {
      let uploadId: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append('file', file);
        const u = await fetch('/api/uploads?purpose=proposal', { method: 'POST', body: fd });
        const j = (await u.json().catch(() => ({}))) as { id?: string; error?: string };
        if (!u.ok || !j.id) throw new Error(j.error ?? 'The image could not be uploaded.');
        uploadId = j.id;
      }
      const r = await requestSeatAction(seatId, { text, link: link.trim() || undefined, uploadId });
      if (!r.ok) throw new Error(r.error);
      setSent(true);
      onSent();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not send.');
    } finally {
      setBusy(false);
    }
  };
  if (sent) return <p role="status"><b>Proposal sent.</b> You can send one proposal per table. The client sees it at the door and can accept.</p>;
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <p className="muted" style={{ margin: 0 }}>The client chooses who sits here. Send one proposal: what you will do, and why you.</p>
      <textarea value={text} maxLength={PROPOSAL_MAX} rows={4} onChange={(e) => setText(e.target.value)} placeholder="Your proposal (20–600 characters, no contact details)" aria-label="Proposal" style={{ width: '100%' }} />
      <div className="muted" style={{ fontSize: 12, textAlign: 'right' }}>{text.trim().length}/{PROPOSAL_MAX}</div>
      <input value={link} maxLength={200} onChange={(e) => setLink(e.target.value)} placeholder="Optional link to your work (https://…)" aria-label="Link" inputMode="url" />
      <label className="muted" style={{ fontSize: 13 }}>
        Optional image (PNG, JPG, WebP, GIF · 5 MB){' '}
        <input type="file" accept={ALLOWED.join(',')} onChange={(e) => pick(e.target.files?.[0] ?? null)} />
      </label>
      {err ? <p role="alert" style={{ color: '#b3261e', margin: 0 }}>{err}</p> : null}
      <button type="button" className="btn btn-ember" disabled={busy || short} onClick={send}>
        {busy ? 'Sending…' : 'Send proposal (only once)'}
      </button>
    </div>
  );
}
