'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReportView } from '@/lib/reports.ts';
import { MothCompanion } from './Moth.tsx';
import { IllustrationNote, LockedRow, ResultRow } from './ResultCards.tsx';

interface Payload {
  report: ReportView;
  priceDisplay: string;
  checkoutAvailable: boolean;
}

const SOURCES: [string, string][] = [
  ['profile_suggestions', 'Suggested accounts on the profile'],
  ['explore', 'Explore or feed suggestions'],
  ['search_suggestions', 'Search suggestions'],
  ['other', 'Other place I could see'],
];
const SOURCE_LABEL = Object.fromEntries(SOURCES);

async function call(url: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data: any }> {
  try {
    const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) } });
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  } catch {
    return { ok: false, status: 0, data: { error: { message: 'WhoIsMoth could not be reached. Check your connection.' } } };
  }
}

const errMsg = (d: any, fallback: string) => d?.error?.message ?? fallback;

/** "name", "name 12400", "name 12.4k", "@name\t1,240" → entry. Position is the line order. */
function parseLines(text: string) {
  return text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line, i) => {
      const [first, ...rest] = line.split(/\s+/);
      const raw = rest.join('').replace(/,/g, '').toLowerCase();
      let followerCount: number | undefined;
      const m = raw.match(/^(\d+(?:\.\d+)?)([km]?)$/);
      if (m) followerCount = Math.round(Number(m[1]) * (m[2] === 'k' ? 1e3 : m[2] === 'm' ? 1e6 : 1));
      return { username: first, position: i + 1, followerCount };
    });
}

function fmt(iso: string) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

export function ReportClient({ id }: { id: string }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [justFinished, setJustFinished] = useState(false);

  const load = useCallback(async () => {
    const r = await call(`/api/reports/${encodeURIComponent(id)}`);
    if (!r.ok) {
      setLoadError(errMsg(r.data, 'This report could not be loaded.'));
      return null;
    }
    setPayload(r.data as Payload);
    setLoadError(null);
    return r.data as Payload;
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  // While a purchase is pending, poll for the server-side verification.
  const pollStarted = useRef<number | null>(null);
  const pending = payload?.report.purchaseStatus === 'pending';
  useEffect(() => {
    if (!pending) {
      pollStarted.current = null;
      return;
    }
    pollStarted.current ??= Date.now();
    const t = setInterval(async () => {
      if (Date.now() - (pollStarted.current ?? 0) > 10 * 60_000) return clearInterval(t);
      const p = await load();
      if (p?.report.unlocked) setJustFinished(true);
    }, 5000);
    return () => clearInterval(t);
  }, [pending, load]);

  if (loadError) {
    return (
      <div className="mx-auto max-w-prose px-5 py-24 text-center">
        <div className="flex justify-center">
          <MothCompanion size={64} still />
        </div>
        <h1 className="display mt-6 text-2xl">Report not available</h1>
        <p className="mt-3 text-ivory-muted">{loadError}</p>
        <p className="mt-2 text-sm text-ivory-faint">Reports open only in the browser that created them and are deleted after the retention period.</p>
        <Link href="/analyze" className="btn-primary mt-8">
          Start a new report
        </Link>
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4" role="status" aria-live="polite">
        <MothCompanion size={64} />
        <p className="text-ivory-muted">Opening the report…</p>
      </div>
    );
  }

  const { report, priceDisplay, checkoutAvailable } = payload;
  return (
    <div className="mx-auto max-w-page px-5 py-12 sm:px-8 md:py-16">
      <ReportHeader report={report} />
      <div className="mt-12 grid gap-14 lg:grid-cols-[1fr_22rem]">
        <div className="min-w-0">
          {report.status === 'complete' ? (
            <Results report={report} priceDisplay={priceDisplay} checkoutAvailable={checkoutAvailable} justFinished={justFinished} reload={load} />
          ) : (
            <BeforeAnalysis report={report} onAnalyzed={async () => {
              await load();
              setJustFinished(true);
            }} />
          )}
        </div>
        <aside className="lg:border-l lg:border-rule lg:pl-10">
          <Recorder report={report} onSaved={load} />
          <Batches report={report} onChanged={load} />
        </aside>
      </div>
    </div>
  );
}

function ReportHeader({ report }: { report: ReportView }) {
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function remove() {
    const r = await call(`/api/reports/${report.id}`, { method: 'DELETE' });
    if (r.ok) window.location.href = '/';
    else setError(errMsg(r.data, 'The report could not be deleted.'));
  }
  return (
    <header className="flex flex-wrap items-end justify-between gap-6 border-b border-rule pb-8">
      <div>
        <p className="text-sm text-ivory-faint">Report</p>
        <h1 className="display mt-1 break-all text-3xl sm:text-4xl">@{report.targetUsername}</h1>
        <p className="mt-3 text-sm text-ivory-muted">
          Started {fmt(report.createdAt)}. Deleted automatically on {new Date(report.expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.
        </p>
      </div>
      <div className="text-right">
        {confirming ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-ivory-muted">Delete this report and its observations?</span>
            <button className="btn-quiet !min-h-[38px] !px-3 text-alert" onClick={remove}>
              Delete
            </button>
            <button className="btn-quiet !min-h-[38px] !px-3" onClick={() => setConfirming(false)}>
              Keep
            </button>
          </div>
        ) : (
          <button className="text-sm text-ivory-faint underline-offset-4 hover:text-ivory hover:underline" onClick={() => setConfirming(true)}>
            Delete report
          </button>
        )}
        {error && <p role="alert" className="mt-2 text-sm text-alert">{error}</p>}
      </div>
    </header>
  );
}

function BeforeAnalysis({ report, onAnalyzed }: { report: ReportView; onAnalyzed: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const sets = report.batches.length;

  async function analyze() {
    setBusy(true);
    setError(null);
    const r = await call(`/api/reports/${report.id}/analyze`, { method: 'POST' });
    setBusy(false);
    if (!r.ok) return setError(errMsg(r.data, 'The analysis could not be completed.'));
    await onAnalyzed();
  }

  if (busy) {
    return (
      <div className="flex flex-col items-start gap-4 py-10" role="status" aria-live="polite">
        <MothCompanion size={64} />
        <p className="text-ivory-muted">Comparing {sets} observation {sets === 1 ? 'set' : 'sets'}…</p>
      </div>
    );
  }

  return (
    <section aria-labelledby="next-heading">
      {report.status === 'failed' && (
        <p role="alert" className="mb-6 border-l-2 border-alert pl-4 text-sm text-alert">
          The last analysis did not complete. Your observations are saved, so you can run it again.
        </p>
      )}
      {sets === 0 ? (
        <div className="max-w-prose">
          <MothCompanion size={56} still />
          <h2 id="next-heading" className="display mt-5 text-2xl">
            Record your first observation set
          </h2>
          <p className="mt-3 text-ivory-muted">
            Open @{report.targetUsername} in Instagram and note the accounts in its suggested row, top to bottom. Paste them into the form on this page. Nothing is ranked until you have recorded something.
          </p>
        </div>
      ) : (
        <div className="max-w-prose">
          <h2 id="next-heading" className="display text-2xl">
            {report.analyzedAt ? 'New observations recorded' : `${sets} observation ${sets === 1 ? 'set' : 'sets'} recorded`}
          </h2>
          <p className="mt-3 text-ivory-muted">
            {report.analyzedAt
              ? 'Analyze again to update the ranking with everything you have recorded.'
              : sets < 3
                ? 'You can analyze now, but rankings from fewer than three sets are low-confidence. Recording another set later in the day or tomorrow helps.'
                : 'You have enough sets for a useful ranking. You can still add more later and re-run the analysis.'}
          </p>
          <button className="btn-primary mt-7" onClick={analyze}>
            Analyze observations
          </button>
          {error && <p role="alert" className="mt-3 text-sm text-alert">{error}</p>}
        </div>
      )}
    </section>
  );
}

function Results({
  report,
  priceDisplay,
  checkoutAvailable,
  justFinished,
  reload,
}: {
  report: ReportView;
  priceDisplay: string;
  checkoutAvailable: boolean;
  justFinished: boolean;
  reload: () => Promise<unknown>;
}) {
  if (report.totalResults === 0) {
    return (
      <section className="max-w-prose">
        <MothCompanion size={56} still />
        <h2 className="display mt-5 text-2xl">No account recurred often enough to rank</h2>
        <p className="mt-3 text-ivory-muted">
          Accounts need to appear in more than one of your observation sets, and very popular accounts are set aside. Record another set later and analyze again. There is nothing to pay for in an empty report.
        </p>
        {report.notes.length > 0 && (
          <ul className="mt-4 space-y-1 text-sm text-ivory-faint">
            {report.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        )}
      </section>
    );
  }

  const unlocked = report.unlocked;
  return (
    <section aria-labelledby="results-heading">
      <div className="flex items-center gap-4">
        <MothCompanion size={48} flutter={justFinished} still={!justFinished} />
        <div>
          <h2 id="results-heading" className="display text-2xl">
            {unlocked ? 'Full report' : 'Ranked signals'}
          </h2>
          <p className="text-sm text-ivory-muted">
            Recommendation Signal Score, experimental. Analyzed {report.analyzedAt ? fmt(report.analyzedAt) : ''}.
          </p>
        </div>
      </div>

      <dl className="mt-8 grid grid-cols-3 gap-4 border-y border-rule py-5 text-sm">
        <div>
          <dt className="text-ivory-faint">Observation sets</dt>
          <dd className="mt-1 font-display text-xl">{report.sessionCount}</dd>
        </div>
        <div>
          <dt className="text-ivory-faint">Ranked accounts</dt>
          <dd className="mt-1 font-display text-xl">{report.totalResults}</dd>
        </div>
        <div>
          <dt className="text-ivory-faint">Set aside</dt>
          <dd className="mt-1 font-display text-xl">{report.excludedCount}</dd>
        </div>
      </dl>
      {report.notes.length > 0 && (
        <ul className="mt-4 space-y-1 text-sm text-ivory-faint">
          {report.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}

      {report.purchaseStatus === 'pending' && <PendingPanel reportId={report.id} onUnlocked={reload} />}
      {report.purchaseStatus === 'refunded' && (
        <p className="mt-6 border-l-2 border-rule pl-4 text-sm text-ivory-muted">The purchase for this report was refunded, so it is locked again.</p>
      )}
      {unlocked && justFinished && (
        <p role="status" className="mt-6 border-l-2 border-lavender pl-4 text-sm text-ivory">
          Purchase confirmed by Gumroad. Every result is now visible.
        </p>
      )}

      <div className="mt-6 border-b border-rule">
        {report.results.map((r) =>
          r.locked ? <LockedRow key={r.rank} r={r} featured={r.rank === 1} /> : <ResultRow key={r.rank} r={r} sessionCount={report.sessionCount} />,
        )}
      </div>
      {report.lockedCount > 0 && <IllustrationNote />}

      {!unlocked && report.lockedCount > 0 && (
        <UnlockPanel report={report} priceDisplay={priceDisplay} checkoutAvailable={checkoutAvailable} />
      )}

      <p className="mt-10 max-w-prose text-sm text-ivory-faint">
        Recommendation patterns are not confirmation of a follow. Scores are experimental rankings and may be inaccurate.
      </p>
    </section>
  );
}

function UnlockPanel({ report, priceDisplay, checkoutAvailable }: { report: ReportView; priceDisplay: string; checkoutAvailable: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hiddenOthers = report.lockedCount - (report.results.some((r) => r.rank === 1 && r.locked) ? 1 : 0);

  async function checkout() {
    setBusy(true);
    setError(null);
    const r = await call(`/api/reports/${report.id}/checkout`, { method: 'POST' });
    setBusy(false);
    if (!r.ok) return setError(errMsg(r.data, 'Checkout could not be started.'));
    window.location.assign(r.data.url);
  }

  return (
    <div className="mt-10 border border-rule bg-ink-raised/60 p-6 sm:p-8">
      <h3 className="display text-xl">Unlock the full report</h3>
      <p className="mt-3 text-ivory-muted">
        One payment of {priceDisplay} reveals the highest ranked signal{hiddenOthers > 0 ? ` and ${hiddenOthers} more ${hiddenOthers === 1 ? 'account' : 'accounts'}` : ''}, with their scores, explanations and observation history. It also shows your recorded entries again. It does not add data WhoIsMoth does not have.
      </p>
      {checkoutAvailable ? (
        <>
          <button className="btn-primary mt-6" onClick={checkout} disabled={busy}>
            {busy ? 'Opening checkout…' : `Unlock full report · ${priceDisplay}`}
          </button>
          <p className="mt-3 text-sm text-ivory-faint">
            Checkout happens on <span className="text-ivory-muted">Gumroad</span>; WhoIsMoth never sees your card details. After paying, return to this page. It unlocks once Gumroad confirms the sale to our server.
          </p>
        </>
      ) : (
        <p className="mt-6 text-sm text-ivory-muted">Checkout is not available yet. The site owner has not finished setting up payments.</p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-alert">{error}</p>}
    </div>
  );
}

function PendingPanel({ reportId, onUnlocked }: { reportId: string; onUnlocked: () => Promise<unknown> }) {
  const [key, setKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function redeem(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await call(`/api/reports/${reportId}/license`, { method: 'POST', body: JSON.stringify({ licenseKey: key }) });
    setBusy(false);
    if (!r.ok) return setError(errMsg(r.data, 'The purchase could not be verified.'));
    await onUnlocked();
  }
  return (
    <div className="mt-6 border border-rule p-6" role="status" aria-live="polite">
      <div className="flex items-center gap-3">
        <MothCompanion size={40} />
        <p className="font-medium">Waiting for Gumroad to confirm your purchase</p>
      </div>
      <p className="mt-3 text-sm text-ivory-muted">
        This page checks every few seconds. If you closed checkout without paying, nothing is charged and the report stays as it is; the pending checkout lapses after a day.
      </p>
      <form onSubmit={redeem} className="mt-5">
        <label htmlFor="license" className="label">
          Paid but still locked? Paste the license key from your Gumroad receipt
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="license" className="field" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} maxLength={64} />
          <button className="btn-quiet" disabled={busy || key.trim().length < 8}>
            {busy ? 'Checking…' : 'Verify purchase'}
          </button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-alert">{error}</p>}
      </form>
    </div>
  );
}

function Recorder({ report, onSaved }: { report: ReportView; onSaved: () => Promise<unknown> }) {
  const [text, setText] = useState('');
  const [source, setSource] = useState('profile_suggestions');
  const [when, setWhen] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const entries = parseLines(text);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setSaved(null);
    const r = await call(`/api/reports/${report.id}/observations`, {
      method: 'POST',
      body: JSON.stringify({ sourceType: source, observedAt: when ? new Date(when).toISOString() : undefined, entries }),
    });
    setBusy(false);
    if (!r.ok) return setError(errMsg(r.data, 'The observation set could not be saved.'));
    setText('');
    setWhen('');
    setSaved(`Saved ${r.data.recorded} ${r.data.recorded === 1 ? 'account' : 'accounts'}.`);
    await onSaved();
  }

  return (
    <section aria-labelledby="record-heading">
      <h2 id="record-heading" className="font-display text-xl">
        Record an observation set
      </h2>
      <p className="mt-2 text-sm text-ivory-muted">One account per line, in the order shown. Add a follower count after a space if you can see it.</p>
      <form onSubmit={save} className="mt-5 space-y-4">
        <div>
          <label htmlFor="obs-text" className="label">
            Accounts you saw
          </label>
          <textarea
            id="obs-text"
            className="field min-h-[9rem] py-2.5 font-sans"
            placeholder={'first.suggested 2.4k\nsecond_suggested\nthird.one 980'}
            value={text}
            onChange={(e) => setText(e.target.value)}
            spellCheck={false}
            autoCapitalize="none"
          />
          <p className="mt-1 text-xs text-ivory-faint">{entries.length} {entries.length === 1 ? 'account' : 'accounts'} in this set</p>
        </div>
        <div>
          <label htmlFor="obs-source" className="label">
            Where you saw them
          </label>
          <select id="obs-source" className="field" value={source} onChange={(e) => setSource(e.target.value)}>
            {SOURCES.map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="obs-when" className="label">
            When you saw them <span className="text-ivory-faint">(leave empty for now)</span>
          </label>
          <input id="obs-when" type="datetime-local" className="field" value={when} onChange={(e) => setWhen(e.target.value)} />
        </div>
        <button className="btn-quiet w-full" disabled={busy || entries.length === 0}>
          {busy ? 'Saving…' : 'Save observation set'}
        </button>
        {error && <p role="alert" className="text-sm text-alert">{error}</p>}
        {saved && <p role="status" className="text-sm text-lavender">{saved}</p>}
      </form>
    </section>
  );
}

function Batches({ report, onChanged }: { report: ReportView; onChanged: () => Promise<unknown> }) {
  const [error, setError] = useState<string | null>(null);
  if (report.batches.length === 0) return null;
  async function remove(batchId: string) {
    setError(null);
    const r = await call(`/api/reports/${report.id}/observations?batch=${encodeURIComponent(batchId)}`, { method: 'DELETE' });
    if (!r.ok) setError(errMsg(r.data, 'That set could not be removed.'));
    await onChanged();
  }
  return (
    <section aria-labelledby="sets-heading" className="mt-12">
      <h2 id="sets-heading" className="font-display text-xl">
        Your observation sets
      </h2>
      {report.observationsWithheld && (
        <p className="mt-2 text-sm text-ivory-faint">Entries are hidden after analysis so they do not reveal locked results. They return when the report is unlocked.</p>
      )}
      <ol className="mt-4">
        {report.batches.map((b, i) => (
          <li key={b.id} className="border-t border-rule py-4 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-ivory">
                Set {i + 1}: {b.count} {b.count === 1 ? 'account' : 'accounts'}
              </p>
              <button className="text-xs text-ivory-faint hover:text-alert" onClick={() => remove(b.id)} aria-label={`Remove set ${i + 1}`}>
                Remove
              </button>
            </div>
            <p className="mt-0.5 text-xs text-ivory-faint">
              {fmt(b.observedAt)}, {SOURCE_LABEL[b.sourceType] ?? b.sourceType}
            </p>
            {b.entries && (
              <p className="mt-2 break-words text-xs text-ivory-muted">{b.entries.map((e) => `@${e.username}`).join(', ')}</p>
            )}
          </li>
        ))}
      </ol>
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    </section>
  );
}
