'use client';

import { useState } from 'react';

export function LoginForm() {
  const [email, setEmail] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch('/api/auth/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email }) });
      const data = await res.json().catch(() => ({}));
      setMsg(res.ok ? { ok: true, text: data.message } : { ok: false, text: data?.error?.message ?? 'The link could not be sent.' });
    } catch {
      setMsg({ ok: false, text: 'WhoIsMoth could not be reached.' });
    }
    setBusy(false);
  }
  return (
    <form onSubmit={submit}>
      <label className="label" htmlFor="email">Email</label>
      <input id="email" type="email" autoComplete="email" required className="field" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="btn-primary mt-4 w-full" disabled={busy}>{busy ? 'Sending…' : 'Email me a sign-in link'}</button>
      {msg && <p role={msg.ok ? 'status' : 'alert'} className={`mt-3 text-sm ${msg.ok ? 'text-ivory-muted' : 'text-alert'}`}>{msg.text}</p>}
    </form>
  );
}
