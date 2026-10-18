// Presentational result rows, shared by the live report and the landing-page sample.
import type { LockedResultView, UnlockedResultView } from '@/lib/reports.ts';
import { SyntheticAvatar } from './SyntheticAvatar.tsx';
import { MothCompanion } from './Moth.tsx';

const CONFIDENCE_LABEL = { low: 'Low confidence', moderate: 'Moderate confidence', higher: 'Higher confidence' } as const;

export function SignalDots({ score, label = true }: { score: number; label?: boolean }) {
  const filled = Math.round(score / 10);
  return (
    <div className="flex items-center gap-3">
      <div className="flex gap-[5px]" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => (
          <span key={i} className={`h-[6px] w-[6px] rounded-full ${i < filled ? 'bg-lavender' : 'bg-ivory/15'}`} />
        ))}
      </div>
      {label && (
        <span className="text-sm tabular-nums text-ivory">
          {score}
          <span className="sr-only"> out of 100</span>
        </span>
      )}
    </div>
  );
}

function Monogram({ name }: { name: string }) {
  const letter = name.replace(/[^a-z0-9]/gi, '').charAt(0).toUpperCase() || '·';
  return (
    <div className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-full border border-rule bg-ink-deep font-display text-2xl text-ivory-muted" aria-hidden="true">
      {letter}
    </div>
  );
}

function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function ResultRow({ r, sessionCount, displayName }: { r: UnlockedResultView; sessionCount: number; displayName?: string }) {
  const name = displayName ?? `@${r.username}`;
  return (
    <article className="grid gap-5 border-t border-rule py-7 sm:grid-cols-[3rem_auto_1fr_auto] sm:items-start sm:gap-6">
      <div className="font-display text-2xl text-ivory-faint sm:pt-3" aria-label={`Rank ${r.rank}`}>
        {r.rank}
      </div>
      <Monogram name={displayName ?? r.username} />
      <div className="min-w-0">
        <h3 className="truncate text-lg font-medium text-ivory">{name}</h3>
        <p className="mt-0.5 text-sm text-ivory-muted">
          {r.followerCount !== null ? `${r.followerCount.toLocaleString('en-US')} followers recorded` : 'Follower count not recorded'}
        </p>
        <ul className="mt-4 space-y-1.5 text-sm text-ivory-muted">
          {r.explanation.observed.slice(0, 2).map((t) => (
            <li key={t}>{t}</li>
          ))}
          {r.explanation.inferred.slice(0, 2).map((t) => (
            <li key={t} className="text-ivory/90">{t}</li>
          ))}
        </ul>
        {r.explanation.missing.length > 0 && (
          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-ivory-faint hover:text-ivory-muted">What this score is missing</summary>
            <ul className="mt-2 space-y-1 text-ivory-faint">
              {r.explanation.missing.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </details>
        )}
        <p className="mt-4 text-xs text-ivory-faint">
          Seen in {r.appearances} of {sessionCount} sets, first on {fmtDate(r.firstSeenAt)}, last on {fmtDate(r.lastSeenAt)}.
        </p>
      </div>
      <div className="sm:pt-3 sm:text-right">
        <SignalDots score={r.score} />
        <p className="mt-1.5 text-xs text-ivory-faint">{CONFIDENCE_LABEL[r.explanation.confidence]}</p>
      </div>
    </article>
  );
}

export function LockedRow({ r, featured = false }: { r: LockedResultView; featured?: boolean }) {
  return (
    <article className="relative grid gap-5 overflow-hidden border-t border-rule py-7 sm:grid-cols-[3rem_auto_1fr_auto] sm:items-center sm:gap-6" aria-label={`Rank ${r.rank}, locked`}>
      <div className="font-display text-2xl text-ivory-faint">{r.rank}</div>
      <div className="relative">
        <div className="locked-blur">
          <SyntheticAvatar variant={r.illustration} />
        </div>
      </div>
      <div aria-hidden="true" className="locked-blur space-y-2.5">
        <div className="h-4 w-40 rounded-sm bg-ivory/25" />
        <div className="h-3 w-28 rounded-sm bg-ivory/15" />
        <div className="h-3 w-64 max-w-full rounded-sm bg-ivory/10" />
      </div>
      <div aria-hidden="true" className="locked-blur">
        <SignalDots score={featured ? 80 : 50} label={false} />
      </div>
      {featured && (
        <div className="absolute inset-0 flex items-center justify-center gap-3 bg-ink/40 sm:justify-end sm:pr-6">
          <MothCompanion size={44} still />
          <div className="text-sm">
            <p className="font-medium text-ivory">Highest ranked signal</p>
            <p className="text-ivory-muted">Unlocks with the full report</p>
          </div>
        </div>
      )}
    </article>
  );
}

export function IllustrationNote() {
  return <p className="mt-2 text-xs text-ivory-faint">Portraits on locked rows are generic illustrations, not the people behind the results.</p>;
}
