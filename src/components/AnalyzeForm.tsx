'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

// Mirrors the server rules for instant feedback; the server re-validates.
function quickCheck(v: string): string | null {
  const s = v.trim().replace(/^@/, '').toLowerCase();
  if (!s) return 'Enter an Instagram username.';
  if (/[/:?#\s]/.test(s) || s.includes('instagram.com')) return 'Enter just the username, not a link.';
  if (!/^[a-z0-9._]{1,30}$/.test(s)) return 'Usernames can contain only letters, numbers, periods and underscores.';
  return null;
}

export function AnalyzeForm({ price, size = 'hero' }: { price: string; size?: 'hero' | 'page' }) {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const local = quickCheck(value);
    if (local) return setError(local);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: value }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data?.error?.message ?? 'The report could not be started. Try again.');
        setBusy(false);
        return;
      }
      router.push(`/report/${data.id}`);
    } catch {
      setError('WhoIsMoth could not be reached. Check your connection and try again.');
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className={size === 'hero' ? 'max-w-[30rem]' : 'max-w-xl'}>
      <label htmlFor={`username-${size}`} className="label">
        Instagram username
      </label>
      <div className="flex flex-col gap-2.5 sm:flex-row">
        <div className="relative flex-1">
          <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ivory-faint" aria-hidden="true">
            @
          </span>
          <input
            id={`username-${size}`}
            name="username"
            className="field pl-8"
            placeholder="username"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={31}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={`username-${size}-help${error ? ` username-${size}-error` : ''}`}
          />
        </div>
        <button type="submit" className="btn-primary" disabled={busy}>
          {busy ? 'Starting…' : 'Analyze a profile'}
        </button>
      </div>
      {error && (
        <p id={`username-${size}-error`} role="alert" className="mt-2 text-sm text-alert">
          {error}
        </p>
      )}
      <p id={`username-${size}-help`} className="mt-3 text-sm text-ivory-muted">
        Free to start. {price} once to unlock a full report. No Instagram password, ever.
      </p>
    </form>
  );
}
