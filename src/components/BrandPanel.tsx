'use client';
// The client's brand on a table: a logo (shown on the table page, its workspace and the company page), a colour, and whether people must
// ask before they sit.
import { useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { setBrandAction, decideRequestAction } from '@/app/actions/workspace.ts';
import { ProposalForm } from '@/components/ProposalForm.tsx';
import { shrinkImage } from './ImagePicker.tsx';

export function BrandPanel({ productId, back, logoUrl, color, approveSeats }: { productId: string; back: string; logoUrl: string | null; color: string; approveSeats: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [c, setC] = useState(color || '#ff5a1f');
  const [useColor, setUseColor] = useState(Boolean(color));
  const [approve, setApprove] = useState(approveSeats);
  const [logo, setLogo] = useState<string | null>(logoUrl);
  const [busy, setBusy] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const save = (extra: { logoId?: string | null } = {}) =>
    start(async () => {
      setMsg(null);
      const r = await setBrandAction(productId, { color: useColor ? c : '', approveSeats: approve, ...extra }, back);
      setMsg(r.ok ? { ok: true, text: 'Saved.' } : { ok: false, text: r.error });
      if (r.ok) router.refresh();
    });
  const upload = async (f: File | undefined) => {
    if (!f) return;
    setMsg(null);
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return setMsg({ ok: false, text: 'Choose a PNG, JPG, WebP or GIF image.' });
    if (f.size > 5 * 1024 * 1024) return setMsg({ ok: false, text: 'That file is over 5 MB.' });
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append('file', await shrinkImage(f), f.name);
      const res = await fetch('/api/uploads?purpose=logo', { method: 'POST', body: fd });
      const j = (await res.json().catch(() => ({}))) as { id?: string; url?: string; error?: string };
      if (!res.ok || !j.id) setMsg({ ok: false, text: j.error ?? 'Upload failed. Try again.' });
      else {
        setLogo(j.url ?? null);
        save({ logoId: j.id });
      }
    } catch {
      setMsg({ ok: false, text: 'Upload failed. Check your connection and try again.' });
    } finally {
      setBusy(false);
      if (file.current) file.current.value = '';
    }
  };
  return (
    <div className="stack" style={{ ['--gap' as string]: '10px' }}>
      <span className="label small">Your brand</span>
      <div className="row" style={{ ['--gap' as string]: '12px' }}>
        <div className="brand-prev" style={{ background: useColor ? c : '#f1ece3' }}>
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt="Your logo" />
          ) : (
            <span aria-hidden="true">Logo</span>
          )}
        </div>
        <div className="stack" style={{ ['--gap' as string]: '6px' }}>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp,image/gif" hidden onChange={(e) => upload(e.target.files?.[0])} />
          <button type="button" className="btn btn-sm" disabled={busy || pending} onClick={() => file.current?.click()}>
            {busy ? 'Uploading…' : logo ? 'Change logo' : 'Upload logo'}
          </button>
          {logo ? (
            <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={() => (setLogo(null), save({ logoId: null }))}>
              Remove logo
            </button>
          ) : null}
        </div>
      </div>
      <label className="row" style={{ ['--gap' as string]: '8px' }}>
        <input type="checkbox" checked={useColor} onChange={(e) => setUseColor(e.target.checked)} />
        <span className="small">Use a brand colour</span>
        <input type="color" value={c} onChange={(e) => setC(e.target.value)} disabled={!useColor} aria-label="Brand colour" />
      </label>
      <label className="row" style={{ ['--gap' as string]: '8px', alignItems: 'flex-start' }}>
        <input type="checkbox" checked={approve} onChange={(e) => setApprove(e.target.checked)} />
        <span className="small">Approve who sits at my table. People ask first, you say yes. The spin-the-bottle draw is not affected.</span>
      </label>
      <button type="button" className="btn btn-sm btn-ember" disabled={pending || busy} onClick={() => save()}>
        {pending ? 'Saving…' : 'Save'}
      </button>
      {msg ? (
        <p className={`notice ${msg.ok ? 'notice-ok' : 'notice-bad'} small`} role="status">
          {msg.text}
        </p>
      ) : null}
    </div>
  );
}

export function RequestRow({ id, who, role, ago, note, link, imageUrl }: { id: string; who: string; role: string; ago: string; note?: string; link?: string; imageUrl?: string | null }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [err, setErr] = useState<string | null>(null);
  const decide = (yes: boolean) =>
    start(async () => {
      const r = await decideRequestAction(id, yes);
      if (!r.ok) setErr(r.error);
      else router.refresh();
    });
  return (
    <li className="rq">
      <span className="small">
        <b>{who}</b> proposes for the <b>{role}</b> seat <span className="muted">· {ago}</span>
        {note ? <span style={{ display: 'block', whiteSpace: 'pre-wrap', marginTop: 4 }}>{note}</span> : null}
        {link ? (
          <a className="link" href={link} target="_blank" rel="noopener noreferrer nofollow ugc" style={{ display: 'block' }}>
            🔗 {link}
          </a>
        ) : null}
        {imageUrl ? (
          <a className="link" href={imageUrl} target="_blank" rel="noopener" style={{ display: 'block' }}>
            🖼 Attached image ↗
          </a>
        ) : null}
      </span>
      <span className="row" style={{ ['--gap' as string]: '6px' }}>
        <button type="button" className="btn btn-sm btn-ember" disabled={pending} onClick={() => decide(true)}>
          Approve
        </button>
        <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => decide(false)}>
          Decline
        </button>
      </span>
      {err ? <span className="tiny" style={{ color: 'var(--bad, #b3261e)' }}>{err}</span> : null}
    </li>
  );
}

export function AskSeats({ seats, signedIn, loginHref }: { seats: { id: string; name: string; cents: number; status: 'none' | 'pending' | 'approved' }[]; signedIn: boolean; loginHref: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [state, setState] = useState<Record<string, string>>({});
  const [err, setErr] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  return (
    <div className="stack" style={{ ['--gap' as string]: '8px' }}>
      {seats.map((s) => {
        const st = state[s.id] ?? s.status;
        return (
          <div key={s.id} className="row spread" style={{ flexWrap: 'wrap' }}>
            <span className="small">
              <b>{s.name}</b> · ${s.cents / 100}
            </span>
            {!signedIn ? (
              <a className="btn btn-sm" href={loginHref}>
                Sign in to ask
              </a>
            ) : st === 'pending' ? (
              <span className="pill">Waiting for the client</span>
            ) : st === 'approved' ? (
              <span className="pill pill-ok">Approved · take the seat above</span>
            ) : (
              <button type="button" className="btn btn-sm" onClick={() => setOpenId(openId === s.id ? null : s.id)} aria-expanded={openId === s.id}>
                Send a proposal
              </button>
            )}
            {openId === s.id && st === 'none' ? (
              <div style={{ flexBasis: '100%' }}>
                <ProposalForm seatId={s.id} onSent={() => { setState((x) => ({ ...x, [s.id]: 'pending' })); setOpenId(null); router.refresh(); }} />
              </div>
            ) : null}
          </div>
        );
      })}
      {err ? <p className="notice notice-bad small">{err}</p> : null}
    </div>
  );
}
