'use client';
// The application form: pick the role, write to the client (with a character limit), attach one file
// (image or PDF, 5 MB), see your Connects next to the submit button.
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { applyAction } from '@/app/actions/apply.ts';
import { ATTACHMENT_LABEL, ATTACHMENT_MAX_BYTES, ATTACHMENT_TYPES, PROPOSAL_MAX, PROPOSAL_MIN } from '@/lib/requestLimits.ts';
import { IBolt } from './Icons.tsx';

type Seat = { id: string; name: string; pay: string };

const mb = (b: number) => `${(b / 1024 / 1024).toFixed(b < 1024 * 1024 ? 2 : 1)} MB`;

export function ApplyForm({ seats, initialSeat, connects, needsApproval }: { seats: Seat[]; initialSeat: string; connects: { left: number; total: number; resets: string }; needsApproval: boolean }) {
  const router = useRouter();
  const [seatId, setSeatId] = useState(initialSeat);
  const [text, setText] = useState('');
  const [link, setLink] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [terms, setTerms] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [fix, setFix] = useState<string | null>(null);
  const [done, setDone] = useState<{ kind: string; href: string } | null>(null);

  const len = text.trim().length;
  const noConnects = connects.left < 1;
  const ready = len >= PROPOSAL_MIN && len <= PROPOSAL_MAX && !noConnects && (needsApproval || terms);

  const pick = (f: File | null) => {
    setErr('');
    if (!f) return setFile(null);
    if (!(ATTACHMENT_TYPES as readonly string[]).includes(f.type)) return setErr(`That file type is not accepted. Use ${ATTACHMENT_LABEL}.`);
    if (f.size > ATTACHMENT_MAX_BYTES) return setErr(`That file is ${mb(f.size)}. The limit is ${mb(ATTACHMENT_MAX_BYTES)}.`);
    setFile(f);
  };

  const send = async () => {
    if (!ready || busy) return;
    setBusy(true);
    setErr('');
    setFix(null);
    try {
      let uploadId: string | null = null;
      if (file) {
        const fd = new FormData();
        fd.append('file', file, file.name);
        const res = await fetch('/api/uploads?purpose=proposal', { method: 'POST', body: fd });
        const j = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
        if (!res.ok || !j.id) throw new Error(j.error ?? 'The file could not be uploaded.');
        uploadId = j.id;
      }
      const r = await applyAction({ seatId, text, link: link.trim() || undefined, uploadId, terms });
      if (!r.ok) {
        setErr(r.error);
        if (r.href) setFix(r.href);
        return;
      }
      setDone(r);
      if (r.kind === 'seated') router.push(r.href);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not send.');
    } finally {
      setBusy(false);
    }
  };

  if (done?.kind === 'pending')
    return (
      <div className="ap-done">
        <b>Application sent.</b>
        <p>The client reviews your proposal. You hear back in Messages, and by email if it is on.</p>
        <a className="btn btn-ink" href={done.href}>
          Back to the project
        </a>
      </div>
    );

  return (
    <section className="ap-form" aria-label="Your application">
      <h2 className="ap-h">Your application</h2>

      <div className="ap-field">
        <span className="label">Role</span>
        <div className="ap-seats" role="radiogroup">
          {seats.map((s) => (
            <label key={s.id} className={`ap-seat${s.id === seatId ? ' on' : ''}`}>
              <input type="radio" name="seat" value={s.id} checked={s.id === seatId} onChange={() => setSeatId(s.id)} />
              <b>{s.name}</b>
              <span>{s.pay}</span>
            </label>
          ))}
        </div>
      </div>

      <label className="ap-field">
        <span className="label">Message to the client</span>
        <textarea
          className="textarea ap-text"
          value={text}
          maxLength={PROPOSAL_MAX}
          onChange={(e) => setText(e.target.value)}
          placeholder="What you will deliver, how you will approach it, and similar work you have done. No emails, phone numbers or outside links to chat."
        />
        <span className={`ap-count${len > PROPOSAL_MAX * 0.95 ? ' warn' : ''}`}>
          {len < PROPOSAL_MIN ? `At least ${PROPOSAL_MIN} characters · ` : ''}
          {len.toLocaleString()} / {PROPOSAL_MAX.toLocaleString()}
        </span>
      </label>

      <div className="ap-two">
        <label className="ap-field">
          <span className="label">Link to your work (optional)</span>
          <input className="input" value={link} maxLength={200} onChange={(e) => setLink(e.target.value.replace(/\s/g, ''))} placeholder="https://…" inputMode="url" />
        </label>
        <div className="ap-field">
          <span className="label">Attachment (optional)</span>
          {file ? (
            <span className="ap-file">
              <b>{file.name}</b>
              <i>{mb(file.size)}</i>
              <button type="button" className="btn btn-sm btn-ghost" onClick={() => setFile(null)} aria-label="Remove attachment">
                ×
              </button>
            </span>
          ) : (
            <label className="ap-drop">
              <input type="file" accept={ATTACHMENT_TYPES.join(',')} onChange={(e) => pick(e.target.files?.[0] ?? null)} />
              <span>Choose a file</span>
              <i>{ATTACHMENT_LABEL}</i>
            </label>
          )}
        </div>
      </div>

      {!needsApproval ? (
        <label className="check" style={{ marginTop: 4 }}>
          <input type="checkbox" checked={terms} onChange={(e) => setTerms(e.target.checked)} />
          <span>
            This client seats people right away. I accept the seat terms and the <a className="link" href="/guidelines" target="_blank">rules</a>, and I am ready to start.
          </span>
        </label>
      ) : null}

      {err ? (
        <p className="notice notice-bad small" role="alert">
          {err} {fix ? <a className="link" href={fix}>Fix it</a> : null}
        </p>
      ) : null}

      <div className="ap-submit">
        <button type="button" className="btn btn-ink btn-lg" disabled={!ready || busy} onClick={send}>
          {busy ? 'Sending…' : needsApproval ? 'Submit proposal' : 'Apply and start'}
        </button>
        <span className={`ap-connects${noConnects ? ' bad' : ''}`}>
          <IBolt size={16} />
          <span>
            <b>{connects.left}</b> of {connects.total} Connects left · this uses 1
            <i>Back to {connects.total} on {connects.resets}</i>
          </span>
        </span>
      </div>
    </section>
  );
}
