'use client';

import { useMemo, useRef, useState } from 'react';
import { parseCaptureText } from '@/lib/capture/parse.ts';
import { call, errMsg } from './api.ts';
import { Monogram } from './ResultCards.tsx';

const SOURCES: [string, string][] = [
  ['profile_suggestions', 'Suggested accounts on the profile'],
  ['explore', 'Explore or feed suggestions'],
  ['search_suggestions', 'Search suggestions'],
  ['other', 'Somewhere else I could see'],
];

interface Row {
  username: string;
  displayName: string;
  followerCount: string;
}

const newKey = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '') : String(Date.now()) + Math.random().toString(36).slice(2));
const isValid = (u: string) => /^(?!.*\.\.)(?!\.)(?!.*\.$)[a-z0-9._]{1,30}$/.test(u);

export function CaptureComposer({
  reportId,
  captureNumber,
  targetCaptures,
  editing,
  onSaved,
  onCancel,
}: {
  reportId: string;
  captureNumber: number;
  targetCaptures: number;
  editing?: { id: string; number: number; rows: Row[] } | null;
  onSaved: (savedNumber: number) => Promise<unknown>;
  onCancel?: () => void;
}) {
  const [mode, setMode] = useState<'paste' | 'type'>(editing ? 'type' : 'paste');
  const [pasted, setPasted] = useState('');
  const [rows, setRows] = useState<Row[]>(editing?.rows ?? []);
  const [typed, setTyped] = useState('');
  const [source, setSource] = useState('profile_suggestions');
  const [when, setWhen] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicateOf, setDuplicateOf] = useState<number | null>(null);
  const [usedPaste, setUsedPaste] = useState(false);
  const clientKey = useRef(newKey());

  const fromPaste = useMemo(() => parseCaptureText(pasted), [pasted]);

  function usePasted() {
    const existing = new Set(rows.map((r) => r.username));
    setRows([...rows, ...fromPaste.filter((e) => !existing.has(e.username)).map((e) => ({ username: e.username, displayName: e.displayName ?? '', followerCount: '' }))]);
    setPasted('');
    setUsedPaste(true);
  }

  function addTyped(e?: React.FormEvent) {
    e?.preventDefault();
    const u = typed.trim().replace(/^@/, '').toLowerCase();
    if (!u) return;
    if (!isValid(u)) return setError('Usernames contain only letters, numbers, periods and underscores.');
    if (rows.some((r) => r.username === u)) return setError(`@${u} is already in this capture.`);
    setError(null);
    setRows([...rows, { username: u, displayName: '', followerCount: '' }]);
    setTyped('');
  }

  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= rows.length) return;
    const next = [...rows];
    [next[i], next[j]] = [next[j], next[i]];
    setRows(next);
  };
  const update = (i: number, patch: Partial<Row>) => setRows(rows.map((r, k) => (k === i ? { ...r, ...patch } : r)));

  async function save(confirmDuplicate = false) {
    setBusy(true);
    setError(null);
    const body = JSON.stringify({
      clientKey: editing ? undefined : clientKey.current,
      confirmDuplicate,
      sourceType: source,
      method: usedPaste ? 'pasted_text' : 'manual_entry',
      capturedAt: when ? new Date(when).toISOString() : undefined,
      entries: rows.map((r) => ({ username: r.username, displayName: r.displayName || undefined, followerCount: r.followerCount.replace(/[,\s]/g, '') || undefined })),
    });
    const r = editing
      ? await call(`/api/reports/${reportId}/captures/${editing.id}`, { method: 'PUT', body })
      : await call(`/api/reports/${reportId}/captures`, { method: 'POST', body });
    setBusy(false);
    if (r.status === 409 && r.data?.error?.code === 'duplicate_snapshot') {
      setDuplicateOf(r.data.error.matchesCapture);
      return;
    }
    if (!r.ok) return setError(errMsg(r.data, 'The capture could not be saved.'));
    const saved = editing?.number ?? r.data.captureNumber;
    setRows([]);
    setWhen('');
    setDuplicateOf(null);
    setUsedPaste(false);
    clientKey.current = newKey();
    await onSaved(saved);
  }

  const invalid = rows.filter((r) => !isValid(r.username));

  return (
    <section aria-labelledby="composer-heading" className="border border-rule p-5 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h3 id="composer-heading" className="font-display text-xl">
          {editing ? `Correct capture ${editing.number}` : `Capture ${captureNumber} of ${targetCaptures}`}
        </h3>
        {!editing && (
          <div role="tablist" aria-label="How to add accounts" className="flex rounded-[3px] border border-rule p-0.5 text-sm">
            {(['paste', 'type'] as const).map((m) => (
              <button
                key={m}
                role="tab"
                aria-selected={mode === m}
                onClick={() => setMode(m)}
                className={`rounded-[2px] px-3 py-1.5 transition-colors ${mode === m ? 'bg-ivory/10 text-ivory' : 'text-ivory-muted hover:text-ivory'}`}
              >
                {m === 'paste' ? 'Paste' : 'Type'}
              </button>
            ))}
          </div>
        )}
      </div>
      {editing && <p className="mt-2 text-sm text-ivory-muted">Saving creates a corrected version. The original stays on record, and the comparison uses the correction.</p>}

      {mode === 'paste' && !editing && (
        <div className="mt-4">
          <label htmlFor="paste" className="label">
            Copy the suggested accounts from Instagram and paste them here
          </label>
          <textarea
            id="paste"
            className="field min-h-[6rem] py-2.5"
            placeholder={'Paste the copied “Suggested for you” text, or a list of usernames'}
            value={pasted}
            onChange={(e) => setPasted(e.target.value)}
            spellCheck={false}
            autoCapitalize="none"
          />
          {pasted && (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-sm">
              <p className="text-ivory-muted">
                Found {fromPaste.length} {fromPaste.length === 1 ? 'username' : 'usernames'} in order. You can check them next.
              </p>
              <button className="btn-quiet !min-h-[36px]" onClick={usePasted} disabled={!fromPaste.length}>
                Review {fromPaste.length} {fromPaste.length === 1 ? 'account' : 'accounts'}
              </button>
            </div>
          )}
        </div>
      )}

      {(mode === 'type' || editing) && (
        <form onSubmit={addTyped} className="mt-4">
          <label htmlFor="typed" className="label">
            Add accounts in the order Instagram shows them
          </label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ivory-faint" aria-hidden="true">@</span>
              <input id="typed" className="field pl-8" value={typed} onChange={(e) => setTyped(e.target.value)} autoCapitalize="none" spellCheck={false} maxLength={31} placeholder="username, then Enter" />
            </div>
            <button className="btn-quiet">Add</button>
          </div>
        </form>
      )}

      {rows.length > 0 && (
        <div className="appear mt-5">
          <p className="text-sm text-ivory-muted">Check the order and remove anything that is not a suggested account.</p>
          <ol className="mt-3 divide-y divide-rule border-y border-rule">
            {rows.map((r, i) => (
              <li key={r.username + i} className="grid grid-cols-[1.5rem_auto_1fr_auto] items-center gap-3 py-2.5">
                <span className="text-right text-xs tabular-nums text-ivory-faint">{i + 1}</span>
                <Monogram name={r.username} size={32} />
                <div className="grid min-w-0 gap-1.5 sm:grid-cols-[1fr_9rem_6rem]">
                  <input
                    aria-label={`Username at position ${i + 1}`}
                    className={`field !min-h-[34px] text-sm ${isValid(r.username) ? '' : '!border-alert'}`}
                    value={r.username}
                    onChange={(e) => update(i, { username: e.target.value.trim().replace(/^@/, '').toLowerCase() })}
                    spellCheck={false}
                  />
                  <input aria-label={`Display name of ${r.username}`} className="field !min-h-[34px] text-sm" value={r.displayName} placeholder="Name (optional)" onChange={(e) => update(i, { displayName: e.target.value })} maxLength={80} />
                  <input aria-label={`Followers of ${r.username}`} className="field !min-h-[34px] text-sm tabular-nums" value={r.followerCount} placeholder="Followers" inputMode="numeric" onChange={(e) => update(i, { followerCount: e.target.value })} />
                </div>
                <div className="flex items-center gap-0.5">
                  <button className="rounded px-1.5 py-1 text-ivory-faint hover:text-ivory disabled:opacity-30" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${r.username} up`}>
                    ↑
                  </button>
                  <button className="rounded px-1.5 py-1 text-ivory-faint hover:text-ivory disabled:opacity-30" onClick={() => move(i, 1)} disabled={i === rows.length - 1} aria-label={`Move ${r.username} down`}>
                    ↓
                  </button>
                  <button className="rounded px-1.5 py-1 text-ivory-faint hover:text-alert" onClick={() => setRows(rows.filter((_, k) => k !== i))} aria-label={`Remove ${r.username}`}>
                    ×
                  </button>
                </div>
              </li>
            ))}
          </ol>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="c-source" className="label">Where you saw them</label>
              <select id="c-source" className="field" value={source} onChange={(e) => setSource(e.target.value)}>
                {SOURCES.map(([v, l]) => (
                  <option key={v} value={v}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="c-when" className="label">When <span className="text-ivory-faint">(empty = now)</span></label>
              <input id="c-when" type="datetime-local" className="field" value={when} onChange={(e) => setWhen(e.target.value)} />
            </div>
          </div>

          {duplicateOf !== null ? (
            <div role="alert" className="mt-5 border-l-2 border-lavender pl-4 text-sm">
              <p className="text-ivory">This list is identical to capture {duplicateOf}.</p>
              <p className="mt-1 text-ivory-muted">If you refreshed Instagram and it really showed the same accounts in the same order, save it anyway. If you pasted the same text twice, cancel.</p>
              <div className="mt-3 flex gap-2">
                <button className="btn-quiet !min-h-[36px]" onClick={() => save(true)} disabled={busy}>Save anyway</button>
                <button className="btn-quiet !min-h-[36px]" onClick={() => setDuplicateOf(null)}>Cancel</button>
              </div>
            </div>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button className="btn-primary" onClick={() => save()} disabled={busy || invalid.length > 0}>
                {busy ? 'Saving…' : editing ? 'Save correction' : `Save capture ${captureNumber}`}
              </button>
              {editing && onCancel && <button className="btn-quiet" onClick={onCancel}>Cancel</button>}
              {invalid.length > 0 && <p className="text-sm text-alert">Fix {invalid.length} invalid {invalid.length === 1 ? 'username' : 'usernames'} first.</p>}
            </div>
          )}
        </div>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-alert">{error}</p>}
    </section>
  );
}
