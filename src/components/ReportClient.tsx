'use client';

import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { CaptureView, ReportView, SectionsView } from '@/lib/reports.ts';
import { summarizeResearch, type ResearchCapture } from '@/lib/research/analysis.ts';
import { call, errMsg } from './api.ts';
import { MothCompanion } from './Moth.tsx';
import { ProfileCard } from './ProfileCard.tsx';
import { CaptureComposer } from './CaptureComposer.tsx';
import { fmtCount, fmtTime, IllustrationNote, LockedRow, Monogram, ResultRow } from './ResultCards.tsx';

interface Payload {
  report: ReportView;
  priceDisplay: string;
  checkoutAvailable: boolean;
}

const SOURCE_LABEL: Record<string, string> = {
  profile_suggestions: 'Profile suggestions',
  explore: 'Explore or feed',
  search_suggestions: 'Search suggestions',
  other: 'Other',
};

export function ReportClient({ id }: { id: string }) {
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [flutter, setFlutter] = useState(false);

  const load = useCallback(async () => {
    const r = await call<Payload>(`/api/reports/${encodeURIComponent(id)}`);
    if (!r.ok) {
      setLoadError(errMsg(r.data, 'This report could not be loaded.'));
      return null;
    }
    setPayload(r.data);
    setLoadError(null);
    return r.data;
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
      if (p?.report.unlocked) setFlutter(true);
    }, 5000);
    return () => clearInterval(t);
  }, [pending, load]);

  if (loadError) {
    return (
      <div className="mx-auto max-w-prose px-5 py-24 text-center">
        <div className="flex justify-center"><MothCompanion size={64} still /></div>
        <h1 className="display mt-6 text-2xl">Report not available</h1>
        <p className="mt-3 text-ivory-muted">{loadError}</p>
        <p className="mt-2 text-sm text-ivory-faint">Reports open only in the browser that created them and are deleted after the retention period.</p>
        <Link href="/analyze" className="btn-primary mt-8">Start a new report</Link>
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

  const { report } = payload;
  return (
    <div className="mx-auto max-w-page px-5 py-10 sm:px-8 md:py-14">
      <ReportHeader report={report} />
      <div className="mt-10 grid gap-10 lg:grid-cols-[22rem_1fr]">
        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <ProfileCard reportId={report.id} target={report.target} onSaved={load} />
          <CaptureHistory report={report} onChanged={load} />
        </aside>
        <div className="min-w-0 space-y-12">
          {report.status === 'complete' ? (
            <Results payload={payload} flutter={flutter} reload={load} />
          ) : (
            <Workspace
              report={report}
              reload={load}
              onFinished={async () => {
                await load();
                setFlutter(true);
              }}
            />
          )}
        </div>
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
    <header className="flex flex-wrap items-end justify-between gap-6 border-b border-rule pb-6">
      <div>
        <p className="text-sm text-ivory-faint">{report.status === 'complete' ? 'Analysis report' : 'Analysis workspace'}</p>
        <h1 className="display mt-1 text-3xl sm:text-4xl">Suggestions around @{report.targetUsername}</h1>
        <p className="mt-2 text-sm text-ivory-muted">
          Started {fmtTime(report.createdAt)}. Deleted automatically on {new Date(report.expiresAt).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}.
        </p>
      </div>
      <div className="text-right">
        {confirming ? (
          <div className="flex items-center gap-2">
            <span className="text-sm text-ivory-muted">Delete this report and every capture?</span>
            <button className="btn-quiet !min-h-[36px] !px-3 text-alert" onClick={remove}>Delete</button>
            <button className="btn-quiet !min-h-[36px] !px-3" onClick={() => setConfirming(false)}>Keep</button>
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

// ---------- Capture workspace ----------

function ProgressTimeline({ report }: { report: ReportView }) {
  const { captures, target } = report.progress;
  const slots = Math.max(target, captures + (report.status === 'complete' ? 0 : 1));
  return (
    <div>
      <div className="flex items-baseline justify-between">
        <p className="font-display text-2xl">
          {captures === 0 ? 'No captures yet' : `${captures} of ${target} captures`}
        </p>
        <p className="text-sm text-ivory-faint">
          Coverage: {report.progress.coverage === 'full' ? 'full' : report.progress.coverage === 'partial' ? 'partial' : 'limited'}
        </p>
      </div>
      <ol className="mt-4 flex items-center" aria-label="Capture progress">
        {Array.from({ length: slots }, (_, i) => {
          const c = report.captures[i];
          const done = i < captures;
          const next = i === captures;
          return (
            <li key={i} className="flex flex-1 items-center last:flex-none">
              <span
                className={`grid h-8 w-8 shrink-0 place-items-center rounded-full border text-xs tabular-nums ${
                  done ? 'border-lavender bg-lavender/20 text-ivory' : next ? 'border-lavender/70 text-lavender' : 'border-rule text-ivory-faint'
                }`}
                title={c ? `Capture ${c.number}, ${fmtTime(c.capturedAt)}` : `Capture ${i + 1}`}
                aria-label={done ? `Capture ${i + 1} saved` : next ? `Capture ${i + 1}, next` : `Capture ${i + 1}, not yet`}
              >
                {i + 1}
              </span>
              {i < slots - 1 && <span className={`mx-1 h-px flex-1 ${done ? 'bg-lavender/50' : 'bg-rule'}`} aria-hidden="true" />}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Guide({ username }: { username: string }) {
  const steps = [
    ['Open the profile', `Open @${username} in the Instagram app or website, signed in to your own account.`],
    ['Find the suggestions', 'Tap the arrow next to Follow, or scroll to “Suggested for you”, to see the suggested accounts.'],
    ['Record them', 'Copy the row and paste it here, or type the usernames in order. Review, then save.'],
    ['Refresh and repeat', 'Come back later, refresh Instagram and capture again. Five captures over a few days work best.'],
  ];
  return (
    <ol className="grid gap-px overflow-hidden border border-rule bg-rule sm:grid-cols-2 xl:grid-cols-4">
      {steps.map(([t, d], i) => (
        <li key={t} className="bg-ink p-4">
          <span className="grid h-7 w-7 place-items-center rounded-full border border-lavender/50 text-xs text-lavender">{i + 1}</span>
          <p className="mt-3 font-medium">{t}</p>
          <p className="mt-1 text-sm text-ivory-muted">{d}</p>
        </li>
      ))}
    </ol>
  );
}

function Workspace({ report, reload, onFinished }: { report: ReportView; reload: () => Promise<unknown>; onFinished: () => Promise<void> }) {
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justSaved, setJustSaved] = useState<number | null>(null);
  const latest = report.captures.at(-1) ?? null;
  const nextNumber = (report.captures.at(-1)?.number ?? 0) + 1;

  async function finish() {
    setFinishing(true);
    setError(null);
    const r = await call(`/api/reports/${report.id}/finish`, { method: 'POST' });
    setFinishing(false);
    if (!r.ok) return setError(errMsg(r.data, 'The analysis could not be completed.'));
    await onFinished();
  }

  if (finishing) {
    return (
      <div className="flex flex-col items-start gap-4 py-10" role="status" aria-live="polite">
        <MothCompanion size={64} />
        <p className="text-ivory-muted">Comparing {report.progress.captures} captures…</p>
      </div>
    );
  }

  const needed = Math.max(0, report.progress.minToFinish - report.progress.captures);
  return (
    <>
      <section aria-label="Progress" className="space-y-6">
        <ProgressTimeline report={report} />
        {report.progress.captures === 0 && <Guide username={report.targetUsername} />}
      </section>

      {report.status === 'failed' && (
        <p role="alert" className="border-l-2 border-alert pl-4 text-sm text-alert">The last analysis did not complete. Your captures are saved, so you can finish again.</p>
      )}

      <CaptureComposer
        reportId={report.id}
        captureNumber={nextNumber}
        targetCaptures={report.progress.target}
        onSaved={async (n) => {
          setJustSaved(n);
          await reload();
        }}
      />

      {latest && <LatestCapture capture={latest} highlight={justSaved === latest.number} withheld={report.observationsWithheld} />}

      <section aria-labelledby="finish-heading" className="flex flex-wrap items-center justify-between gap-4 border-t border-rule pt-8">
        <div className="max-w-prose">
          <h2 id="finish-heading" className="font-display text-xl">
            {report.progress.canFinish ? 'Ready to compare' : 'Keep capturing'}
          </h2>
          <p className="mt-1 text-sm text-ivory-muted">
            {report.progress.canFinish
              ? `${report.live.uniqueAccounts} accounts seen so far, ${report.live.recurringAccounts} of them more than once. You can finish now or add more captures for a steadier ranking.`
              : `Record ${needed} more ${needed === 1 ? 'capture' : 'captures'} to finish. Comparisons need several refreshes of Instagram’s suggestions.`}
          </p>
        </div>
        <button className="btn-primary" onClick={finish} disabled={!report.progress.canFinish}>
          Finish analysis
        </button>
        {error && <p role="alert" className="w-full text-sm text-alert">{error}</p>}
      </section>
    </>
  );
}

function Chip({ children, tone = 'neutral' }: { children: React.ReactNode; tone?: 'new' | 'gone' | 'neutral' }) {
  const cls = tone === 'new' ? 'border-lavender/50 text-lavender' : tone === 'gone' ? 'border-rule text-ivory-faint line-through decoration-ivory/30' : 'border-rule text-ivory-muted';
  return <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs ${cls}`}>{children}</span>;
}

function LatestCapture({ capture, highlight, withheld }: { capture: CaptureView; highlight: boolean; withheld: boolean }) {
  const d = capture.diff;
  const added = new Set(d?.added ?? []);
  const moved = new Map((d?.moved ?? []).map((m) => [m.username, m]));
  return (
    <section aria-labelledby="latest-heading" className={highlight ? 'appear' : ''}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="latest-heading" className="font-display text-xl">Capture {capture.number}</h2>
        <p className="text-sm text-ivory-faint">
          {fmtTime(capture.capturedAt)}, {SOURCE_LABEL[capture.sourceType] ?? capture.sourceType}, {capture.count} accounts
        </p>
      </div>

      {d && (
        <div className="mt-4 grid gap-px overflow-hidden border border-rule bg-rule sm:grid-cols-3">
          <div className="bg-ink p-4">
            <p className="text-xs text-ivory-faint">New since capture {capture.number - 1}</p>
            <p className="mt-1 font-display text-2xl tabular-nums">{d.addedCount}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{d.added?.slice(0, 8).map((u) => <Chip key={u} tone="new">@{u}</Chip>)}</div>
          </div>
          <div className="bg-ink p-4">
            <p className="text-xs text-ivory-faint">No longer shown</p>
            <p className="mt-1 font-display text-2xl tabular-nums">{d.removedCount}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{d.removed?.slice(0, 8).map((u) => <Chip key={u} tone="gone">@{u}</Chip>)}</div>
          </div>
          <div className="bg-ink p-4">
            <p className="text-xs text-ivory-faint">Changed position</p>
            <p className="mt-1 font-display text-2xl tabular-nums">{d.movedCount}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {d.moved?.slice(0, 6).map((m) => (
                <Chip key={m.username}>@{m.username} {m.from}→{m.to}</Chip>
              ))}
            </div>
          </div>
        </div>
      )}

      {withheld ? (
        <p className="mt-4 text-sm text-ivory-faint">Account names are hidden for this finished, locked report. Unlocking shows every capture again.</p>
      ) : (
        <ul className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {capture.entries?.map((e) => {
            const m = moved.get(e.username);
            return (
              <li key={e.username} className="flex items-center gap-3 border border-rule bg-ink-raised/40 p-3">
                <span className="w-5 text-right text-xs tabular-nums text-ivory-faint">{e.position}</span>
                <Monogram name={e.username} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">@{e.username}</p>
                  <p className="truncate text-xs text-ivory-faint">
                    {e.meta.displayName ?? 'Name not recorded'}
                    {e.meta.followerCount !== null ? `, ${fmtCount(e.meta.followerCount)} followers` : ''}
                  </p>
                </div>
                {d && added.has(e.username) && <Chip tone="new">New</Chip>}
                {m && <Chip>{m.to < m.from ? `↑${m.from - m.to}` : `↓${m.to - m.from}`}</Chip>}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function CaptureHistory({ report, onChanged }: { report: ReportView; onChanged: () => Promise<unknown> }) {
  const [open, setOpen] = useState<string | null>(null);
  const [editing, setEditing] = useState<CaptureView | null>(null);
  const [error, setError] = useState<string | null>(null);
  if (report.captures.length === 0) return null;

  async function remove(c: CaptureView) {
    setError(null);
    const r = await call(`/api/reports/${report.id}/captures/${c.id}`, { method: 'DELETE' });
    if (!r.ok) setError(errMsg(r.data, 'That capture could not be removed.'));
    await onChanged();
  }

  return (
    <section aria-labelledby="history-heading">
      <h2 id="history-heading" className="font-display text-lg">Capture timeline</h2>
      <ol className="mt-3 border-l border-rule">
        {report.captures.map((c) => (
          <li key={c.id} className="relative pb-4 pl-5">
            <span className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-lavender" aria-hidden="true" />
            <div className="flex items-baseline justify-between gap-2">
              <button className="text-left text-sm text-ivory hover:text-lavender" onClick={() => setOpen(open === c.id ? null : c.id)} aria-expanded={open === c.id}>
                Capture {c.number}
                {c.version > 1 && <span className="ml-1.5 text-xs text-ivory-faint">corrected v{c.version}</span>}
              </button>
              <span className="text-xs tabular-nums text-ivory-faint">
                {c.count}
                {c.diff ? ` · +${c.diff.addedCount} −${c.diff.removedCount}` : ''}
              </span>
            </div>
            <p className="text-xs text-ivory-faint">{fmtTime(c.capturedAt)}</p>
            {open === c.id && (
              <div className="appear mt-2 text-xs">
                {c.entries ? (
                  <p className="break-words text-ivory-muted">{c.entries.map((e) => `${e.position}. @${e.username}`).join('  ')}</p>
                ) : (
                  <p className="text-ivory-faint">Hidden until the report is unlocked.</p>
                )}
                {c.qualityNotes.length > 0 && <p className="mt-1 text-ivory-faint">{c.qualityNotes.join(' ')}</p>}
                <div className="mt-2 flex gap-3">
                  {c.entries && (
                    <button className="text-ivory-muted underline-offset-4 hover:text-ivory hover:underline" onClick={() => setEditing(c)}>
                      Correct
                    </button>
                  )}
                  <button className="text-ivory-faint underline-offset-4 hover:text-alert hover:underline" onClick={() => remove(c)}>
                    Remove
                  </button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ol>
      {editing && editing.entries && (
        <div className="mt-4">
          <CaptureComposer
            reportId={report.id}
            captureNumber={editing.number}
            targetCaptures={report.progress.target}
            editing={{ id: editing.id, number: editing.number, rows: editing.entries.map((e) => ({ username: e.username, displayName: e.meta.displayName ?? '', followerCount: e.meta.followerCount?.toString() ?? '' })) }}
            onSaved={async () => {
              setEditing(null);
              await onChanged();
            }}
            onCancel={() => setEditing(null)}
          />
        </div>
      )}
      {error && <p role="alert" className="text-sm text-alert">{error}</p>}
    </section>
  );
}

// ---------- Results ----------

function Results({ payload, flutter, reload }: { payload: Payload; flutter: boolean; reload: () => Promise<unknown> }) {
  const { report, priceDisplay, checkoutAvailable } = payload;
  const [adding, setAdding] = useState(false);
  const nextNumber = (report.captures.at(-1)?.number ?? 0) + 1;

  return (
    <>
      <section aria-labelledby="results-heading">
        <div className="flex items-center gap-4">
          <MothCompanion size={48} flutter={flutter} still={!flutter} />
          <div>
            <h2 id="results-heading" className="display text-2xl">Recurring suggestions</h2>
            <p className="text-sm text-ivory-muted">Smaller accounts that kept appearing across your captures. Recommendation evidence score, experimental. Updated {report.analyzedAt ? fmtTime(report.analyzedAt) : ''}.</p>
          </div>
        </div>

        <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden border border-rule bg-rule sm:grid-cols-4">
          {[
            ['Captures compared', String(report.progress.captures)],
            ['Accounts seen', String(report.live.uniqueAccounts)],
            ['Ranked', String(report.totalResults)],
            ['Set aside', String(report.excludedCount)],
          ].map(([k, v]) => (
            <div key={k} className="bg-ink p-4">
              <dt className="text-xs text-ivory-faint">{k}</dt>
              <dd className="mt-1 font-display text-2xl tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>

        {report.purchaseStatus === 'pending' && <PendingPanel reportId={report.id} onUnlocked={reload} />}
        {report.purchaseStatus === 'refunded' && <p className="mt-6 border-l-2 border-rule pl-4 text-sm text-ivory-muted">The purchase for this report was refunded, so it is locked again.</p>}
        {report.unlocked && flutter && <p role="status" className="mt-6 border-l-2 border-lavender pl-4 text-sm">Purchase confirmed by Gumroad. Every result is now visible.</p>}

        {report.totalResults === 0 ? (
          <div className="mt-8 max-w-prose">
            <h3 className="font-display text-xl">No account recurred often enough to rank</h3>
            <p className="mt-2 text-ivory-muted">An account needs to appear in at least two captures, and very popular accounts are set aside. Add another capture after refreshing Instagram. There is nothing to pay for in an empty report.</p>
          </div>
        ) : (
          <>
            <div className="mt-6 border-b border-rule">
              {report.results.map((r) => (r.locked ? <LockedRow key={r.rank} r={r} featured={r.rank === 1} /> : <ResultRow key={r.rank} r={r} />))}
            </div>
            {report.lockedCount > 0 && <IllustrationNote />}
            {!report.unlocked && report.lockedCount > 0 && <UnlockPanel report={report} priceDisplay={priceDisplay} checkoutAvailable={checkoutAvailable} />}
          </>
        )}
      </section>

      {report.sections && <SectionsGrid sections={report.sections} unlocked={report.unlocked} />}

      <TimelineChart captures={report.captures} />
      <ResearchSignals captures={report.captures} />

      <section aria-labelledby="quality-heading">
        <h2 id="quality-heading" className="font-display text-xl">Coverage and data quality</h2>
        <ul className="mt-3 space-y-1.5 text-sm text-ivory-muted">
          <li>
            Coverage is {report.progress.coverage}: {report.progress.captures} of {report.progress.target} suggested captures.
          </li>
          {report.notes.map((n) => <li key={n}>{n}</li>)}
          {[...new Set(report.captures.flatMap((c) => c.qualityNotes))].map((n) => <li key={n}>{n}</li>)}
          <li>Profile photos are not shown because WhoIsMoth does not fetch anything from Instagram.</li>
        </ul>
        <p className="mt-6 max-w-prose text-sm text-ivory-faint">
          Recommendation patterns are not confirmation of a follow. Repeated suggestions reflect Instagram’s own algorithm, which uses your activity as well as the profile’s, and do not prove a personal relationship, communication or a recent follow. Scores are experimental rankings and may be inaccurate.
        </p>
      </section>

      <section aria-label="Add another capture" className="border-t border-rule pt-8">
        {adding ? (
          <CaptureComposer
            reportId={report.id}
            captureNumber={nextNumber}
            targetCaptures={report.progress.target}
            onSaved={async () => {
              setAdding(false);
              await reload();
            }}
          />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="max-w-prose text-sm text-ivory-muted">Refreshed Instagram again? Add another capture and the ranking updates immediately.</p>
            <button className="btn-quiet" onClick={() => setAdding(true)}>Add capture {nextNumber}</button>
          </div>
        )}
      </section>
    </>
  );
}

function HiddenNote({ n }: { n: number }) {
  return n > 0 ? <p className="mt-2 text-xs text-ivory-faint">{n} more {n === 1 ? 'account is' : 'accounts are'} in the full report.</p> : null;
}

function SectionsGrid({ sections, unlocked }: { sections: SectionsView; unlocked: boolean }) {
  const empty = (s: { visible: unknown[]; hidden: number }) => s.visible.length === 0 && s.hidden === 0;
  return (
    <section aria-labelledby="changes-heading">
      <h2 id="changes-heading" className="font-display text-xl">What changed across captures</h2>
      <div className="mt-4 grid gap-px overflow-hidden border border-rule bg-rule md:grid-cols-2">
        <div className="bg-ink p-5">
          <h3 className="text-sm font-medium">Newly appearing</h3>
          <p className="text-xs text-ivory-faint">In the latest capture for the first time</p>
          {empty(sections.newlyAppearing) ? <p className="mt-3 text-sm text-ivory-faint">None.</p> : (
            <div className="mt-3 flex flex-wrap gap-1.5">{sections.newlyAppearing.visible.map((u) => <Chip key={u} tone="new">@{u}</Chip>)}</div>
          )}
          <HiddenNote n={sections.newlyAppearing.hidden} />
        </div>
        <div className="bg-ink p-5">
          <h3 className="text-sm font-medium">Disappeared</h3>
          <p className="text-xs text-ivory-faint">Seen before, missing from the latest capture</p>
          {empty(sections.disappeared) ? <p className="mt-3 text-sm text-ivory-faint">None.</p> : (
            <ul className="mt-3 space-y-1 text-sm text-ivory-muted">
              {sections.disappeared.visible.slice(0, 6).map((d) => (
                <li key={d.username}>@{d.username} <span className="text-ivory-faint">seen {d.appearances}×, last in capture {d.lastCapture}</span></li>
              ))}
            </ul>
          )}
          <HiddenNote n={sections.disappeared.hidden} />
        </div>
        <div className="bg-ink p-5">
          <h3 className="text-sm font-medium">Most consistent</h3>
          <p className="text-xs text-ivory-faint">Highest share of captures</p>
          {empty(sections.mostConsistent) ? <p className="mt-3 text-sm text-ivory-faint">None yet.</p> : (
            <div className="mt-3 flex flex-wrap gap-1.5">{sections.mostConsistent.visible.map((u) => <Chip key={u}>@{u}</Chip>)}</div>
          )}
          <HiddenNote n={sections.mostConsistent.hidden} />
        </div>
        <div className="bg-ink p-5">
          <h3 className="text-sm font-medium">Biggest position changes</h3>
          <p className="text-xs text-ivory-faint">First appearance to latest appearance</p>
          {empty(sections.biggestMoves) ? <p className="mt-3 text-sm text-ivory-faint">No account changed position.</p> : (
            <ul className="mt-3 space-y-1 text-sm text-ivory-muted">
              {sections.biggestMoves.visible.map((m) => (
                <li key={m.username}>@{m.username} <span className="text-ivory-faint">{m.from} → {m.to} ({m.change > 0 ? `up ${m.change}` : `down ${-m.change}`})</span></li>
              ))}
            </ul>
          )}
          <HiddenNote n={sections.biggestMoves.hidden} />
        </div>
      </div>
      {!unlocked && <p className="mt-2 text-xs text-ivory-faint">Only the free results are named here until the report is unlocked.</p>}
    </section>
  );
}

function ResearchSignals({ captures }: { captures: CaptureView[] }) {
  if (captures.length === 0) return null;
  const canAnalyzeNames = captures.every((capture) => Array.isArray(capture.entries));
  const summary = canAnalyzeNames
    ? summarizeResearch(captures.map((capture) => ({
        id: capture.id,
        number: capture.number,
        capturedAt: capture.capturedAt,
        sourceType: capture.sourceType,
        usernames: (capture.entries ?? []).map((entry) => entry.username),
      } satisfies ResearchCapture)))
    : null;

  const comparisons = captures.slice(1).map((current, index) => {
    const previous = captures[index];
    const diff = current.diff;
    const shared = diff ? Math.max(0, previous.count - diff.removedCount) : 0;
    const union = diff ? previous.count + diff.addedCount : 0;
    const overlap = union > 0 ? shared / union : previous.count === 0 && current.count === 0 ? 1 : null;
    return {
      key: `${previous.id}-${current.id}`,
      previous: previous.number,
      current: current.number,
      shared,
      added: diff?.addedCount ?? Math.max(0, current.count - shared),
      removed: diff?.removedCount ?? Math.max(0, previous.count - shared),
      moved: diff?.movedCount ?? 0,
      overlap,
      correlation: summary?.pairwise[index]?.rankCorrelation ?? null,
    };
  });

  return (
    <section aria-labelledby="research-signals-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="research-signals-heading" className="font-display text-xl">Recommendation research signals</h2>
          <p className="mt-1 max-w-prose text-sm text-ivory-muted">Descriptive measurements of the lists you recorded. These do not reveal Instagram’s internal ranking logic.</p>
        </div>
        {summary && <span className="text-xs text-ivory-faint">{Math.round(summary.recurrenceRate * 100)}% of unique accounts recurred</span>}
      </div>
      <div className="mt-4 grid gap-px overflow-hidden border border-rule bg-rule sm:grid-cols-3">
        <div className="bg-ink p-4">
          <p className="text-xs text-ivory-faint">Adjacent-list overlap</p>
          <p className="mt-1 font-display text-2xl tabular-nums">{comparisons.length === 0 || comparisons.some((comparison) => comparison.overlap == null) ? '—' : `${Math.round((comparisons.reduce((sum, comparison) => sum + (comparison.overlap ?? 0), 0) / comparisons.length) * 100)}%`}</p>
          <p className="mt-1 text-xs text-ivory-muted">Average Jaccard similarity across consecutive captures.</p>
        </div>
        <div className="bg-ink p-4">
          <p className="text-xs text-ivory-faint">Recurring accounts</p>
          <p className="mt-1 font-display text-2xl tabular-nums">{summary ? `${summary.recurringAccounts} / ${summary.uniqueAccounts}` : 'Hidden'}</p>
          <p className="mt-1 text-xs text-ivory-muted">Accounts observed in at least two captures.</p>
        </div>
        <div className="bg-ink p-4">
          <p className="text-xs text-ivory-faint">Observation count</p>
          <p className="mt-1 font-display text-2xl tabular-nums">{summary ? summary.totalObservations : captures.reduce((sum, capture) => sum + capture.count, 0)}</p>
          <p className="mt-1 text-xs text-ivory-muted">Account appearances across recorded lists.</p>
        </div>
      </div>
      {comparisons.length > 0 ? (
        <div className="mt-4 overflow-hidden border border-rule">
          <div className="grid grid-cols-[1fr_repeat(3,minmax(0,1fr))] gap-2 border-b border-rule px-3 py-2 text-[11px] uppercase tracking-wide text-ivory-faint sm:px-4">
            <span>Capture pair</span><span>Overlap</span><span>Added / gone</span><span>Moved</span>
          </div>
          {comparisons.map((comparison) => (
            <div key={comparison.key} className="grid grid-cols-[1fr_repeat(3,minmax(0,1fr))] gap-2 border-b border-rule/60 px-3 py-3 text-sm last:border-0 sm:px-4">
              <span className="text-ivory-muted">{comparison.previous} → {comparison.current}</span>
              <span className="tabular-nums">{comparison.overlap == null ? '—' : `${Math.round(comparison.overlap * 100)}%`}</span>
              <span className="tabular-nums"><span className="text-lavender">+{comparison.added}</span> / −{comparison.removed}</span>
              <span className="tabular-nums">{comparison.moved}</span>
            </div>
          ))}
        </div>
      ) : <p className="mt-3 text-sm text-ivory-faint">Capture at least twice to compare recommendation stability.</p>}
      <p className="mt-3 text-xs text-ivory-faint">Results are observations, not causal explanations. To study personalization, record the viewing account and recommendation surface consistently; this version does not yet collect a viewer identifier.</p>
    </section>
  );
}

function TimelineChart({ captures }: { captures: CaptureView[] }) {
  if (captures.length === 0) return null;
  const max = Math.max(1, ...captures.map((c) => c.count));
  return (
    <section aria-labelledby="timeline-heading">
      <h2 id="timeline-heading" className="font-display text-xl">Capture timeline</h2>
      <div className="mt-4 flex h-40 items-end gap-3 border-b border-rule" role="img" aria-label={captures.map((c) => `Capture ${c.number}: ${c.count} accounts${c.diff ? `, ${c.diff.addedCount} new, ${c.diff.removedCount} gone` : ''}`).join('; ')}>
        {captures.map((c) => {
          const kept = c.diff ? c.count - c.diff.addedCount : c.count;
          return (
            <div key={c.id} className="flex flex-1 flex-col items-center justify-end gap-1">
              <span className="text-[11px] tabular-nums text-ivory-faint">{c.diff ? `+${c.diff.addedCount} −${c.diff.removedCount}` : c.count}</span>
              <div className="flex w-full max-w-[44px] flex-col justify-end overflow-hidden rounded-t-[2px]" style={{ height: `${(c.count / max) * 112}px` }}>
                <div className="bg-lavender/80" style={{ height: `${((c.count - kept) / Math.max(1, c.count)) * 100}%` }} />
                <div className="flex-1 bg-ivory/25" />
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-1.5 flex gap-3">
        {captures.map((c) => (
          <p key={c.id} className="flex-1 text-center text-[11px] text-ivory-faint">{c.number}</p>
        ))}
      </div>
      <p className="mt-2 text-xs text-ivory-faint">Bar height is the number of accounts captured. The lavender part is accounts that were new compared with the previous capture.</p>
    </section>
  );
}

function UnlockPanel({ report, priceDisplay, checkoutAvailable }: { report: ReportView; priceDisplay: string; checkoutAvailable: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const others = report.lockedCount - (report.results.some((r) => r.rank === 1 && r.locked) ? 1 : 0);
  async function checkout() {
    setBusy(true);
    setError(null);
    const r = await call(`/api/reports/${report.id}/checkout`, { method: 'POST' });
    setBusy(false);
    if (!r.ok) return setError(errMsg(r.data, 'Checkout could not be started.'));
    window.location.assign(r.data.url);
  }
  return (
    <div className="mt-8 border border-rule bg-ink-raised/60 p-6 sm:p-8">
      <h3 className="display text-xl">Unlock the full report</h3>
      <p className="mt-3 max-w-prose text-ivory-muted">
        One payment of {priceDisplay} reveals the strongest recurring suggestion{others > 0 ? ` and ${others} more ${others === 1 ? 'account' : 'accounts'}` : ''}, with scores, position history and the evidence behind each one, and names every account in the change sections and captures. It does not add any data WhoIsMoth does not have.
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
      <p className="mt-3 text-sm text-ivory-muted">This page checks every few seconds. If you left checkout without paying, nothing is charged; the pending checkout lapses after a day.</p>
      <form onSubmit={redeem} className="mt-5">
        <label htmlFor="license" className="label">Paid but still locked? Paste the license key from your Gumroad receipt</label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input id="license" className="field" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="off" spellCheck={false} maxLength={64} />
          <button className="btn-quiet" disabled={busy || key.trim().length < 8}>{busy ? 'Checking…' : 'Verify purchase'}</button>
        </div>
        {error && <p role="alert" className="mt-2 text-sm text-alert">{error}</p>}
      </form>
    </div>
  );
}
