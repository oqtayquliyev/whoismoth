// Presentational pieces shared by the live report and the landing-page sample.
import type { LockedResultView, UnlockedResultView } from '@/lib/reports.ts';
import { SyntheticAvatar } from './SyntheticAvatar.tsx';
import { MothCompanion } from './Moth.tsx';

export function fmtCount(n: number | null | undefined): string {
  if (n === null || n === undefined) return 'Unavailable';
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  if (n >= 1000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

export function fmtTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

/** Neutral placeholder. WhoIsMoth never fetches Instagram profile photos. */
export function Monogram({ name, size = 56 }: { name: string; size?: number }) {
  const letter = name.replace(/[^a-z0-9]/gi, '').charAt(0).toUpperCase() || '·';
  return (
    <div
      className="grid shrink-0 place-items-center rounded-full border border-rule bg-ink-deep font-display text-ivory-muted"
      style={{ width: size, height: size, fontSize: size * 0.4 }}
      aria-hidden="true"
    >
      {letter}
    </div>
  );
}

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

/** Position across captures: up is closer to the top of Instagram's list; gaps are captures where the account was absent. */
export function PositionSparkline({ history, width = 132, height = 36 }: { history: { capture: number; position: number | null }[]; width?: number; height?: number }) {
  const positions = history.map((h) => h.position).filter((p): p is number => p !== null);
  if (!positions.length) return null;
  const maxPos = Math.max(3, ...positions);
  const step = history.length > 1 ? (width - 8) / (history.length - 1) : 0;
  const y = (p: number) => 4 + ((p - 1) / (maxPos - 1)) * (height - 8);
  const segments: string[] = [];
  let current = '';
  history.forEach((h, i) => {
    const x = 4 + i * step;
    if (h.position === null) {
      if (current) segments.push(current);
      current = '';
    } else current += `${current ? 'L' : 'M'}${x.toFixed(1)} ${y(h.position).toFixed(1)} `;
  });
  if (current) segments.push(current);
  const label = history.map((h) => `capture ${h.capture}: ${h.position === null ? 'absent' : `position ${h.position}`}`).join(', ');
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Position by capture. ${label}`}>
      <line x1="4" x2={width - 4} y1={height - 4} y2={height - 4} stroke="rgba(237,230,216,0.12)" />
      {segments.map((d) => (
        <path key={d} d={d} fill="none" stroke="#A79BC6" strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
      ))}
      {history.map((h, i) =>
        h.position === null ? (
          <circle key={i} cx={4 + i * step} cy={height - 4} r="1.6" fill="rgba(237,230,216,0.25)" />
        ) : (
          <circle key={i} cx={4 + i * step} cy={y(h.position)} r="2.4" fill="#EDE6D8" />
        ),
      )}
    </svg>
  );
}

const COMPONENT_LABELS = [
  ['repeat', 'Repeat appearance'],
  ['consistency', 'Consistency'],
  ['position', 'Position and trend'],
  ['quality', 'Data completeness'],
] as const;

export function ComponentBars({ r }: { r: Pick<UnlockedResultView, 'components' | 'weightsUsed'> }) {
  return (
    <dl className="grid gap-2 text-xs">
      {COMPONENT_LABELS.map(([k, label]) => {
        const v = r.components[k];
        const w = r.weightsUsed[k];
        return (
          <div key={k} className="grid grid-cols-[8.5rem_1fr_2.5rem] items-center gap-3">
            <dt className="text-ivory-muted">
              {label} <span className="text-ivory-faint">{Math.round(w * 100)}%</span>
            </dt>
            <dd className="h-[5px] overflow-hidden rounded-full bg-ivory/10" aria-hidden="true">
              {v !== null && <div className="h-full rounded-full bg-lavender/80" style={{ width: `${v}%` }} />}
            </dd>
            <dd className="text-right tabular-nums text-ivory-muted">{v === null ? 'n/a' : v}</dd>
          </div>
        );
      })}
    </dl>
  );
}

const TREND = { rising: 'Moving up', falling: 'Moving down', steady: 'Steady position', single: 'One appearance' } as const;

export function ResultRow({ r, displayLabel }: { r: UnlockedResultView; displayLabel?: string }) {
  const name = displayLabel ?? `@${r.username}`;
  const metric = (label: string, v: number | null) => (
    <div>
      <dt className="text-ivory-faint">{label}</dt>
      <dd className={`mt-0.5 tabular-nums ${v === null ? 'text-ivory-faint' : 'text-ivory'}`}>{fmtCount(v)}</dd>
    </div>
  );
  return (
    <article className="appear border-t border-rule py-7">
      <div className="grid gap-5 sm:grid-cols-[2.5rem_auto_1fr_auto] sm:items-start sm:gap-6">
        <div className="font-display text-2xl text-ivory-faint sm:pt-2" aria-label={`Rank ${r.rank}`}>
          {r.rank}
        </div>
        <Monogram name={displayLabel ?? r.username} />
        <div className="min-w-0">
          <h3 className="truncate text-lg font-medium text-ivory">{name}</h3>
          <p className="truncate text-sm text-ivory-muted">{r.meta.displayName ?? 'Display name not recorded'}</p>
          <dl className="mt-3 grid max-w-sm grid-cols-3 gap-3 text-xs">
            {metric('Followers', r.meta.followerCount)}
            {metric('Following', r.meta.followingCount)}
            {metric('Posts', r.meta.postCount)}
          </dl>
        </div>
        <div className="sm:text-right">
          <SignalDots score={r.score} />
          <p className="mt-1.5 text-xs text-ivory-faint">Recommendation evidence score</p>
        </div>
      </div>

      <div className="mt-6 grid gap-6 sm:ml-[calc(2.5rem+56px+3rem)] lg:grid-cols-[auto_1fr]">
        <div>
          <p className="text-xs text-ivory-faint">
            Seen in {r.appearances} of {r.validCaptures} captures
          </p>
          <PositionSparkline history={r.history} />
          <p className="text-xs text-ivory-muted">
            {TREND[r.trend]}, average position {r.averagePosition}
          </p>
          <p className="mt-1 text-xs text-ivory-faint">Last seen {fmtTime(r.lastSeenAt)}</p>
        </div>
        <div className="min-w-0">
          <ComponentBars r={r} />
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer text-ivory-muted hover:text-ivory">Why this appeared here</summary>
            <ul className="mt-2 space-y-1 text-ivory-muted">
              {r.why.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            {r.missing.length > 0 && (
              <>
                <p className="mt-3 text-xs text-ivory-faint">Missing evidence</p>
                <ul className="mt-1 space-y-1 text-xs text-ivory-faint">
                  {r.missing.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </>
            )}
          </details>
        </div>
      </div>
    </article>
  );
}

export function LockedRow({ r, featured = false }: { r: LockedResultView; featured?: boolean }) {
  return (
    <article className="relative grid gap-5 overflow-hidden border-t border-rule py-7 sm:grid-cols-[2.5rem_auto_1fr_auto] sm:items-center sm:gap-6" aria-label={`Rank ${r.rank}, locked`}>
      <div className="font-display text-2xl text-ivory-faint">{r.rank}</div>
      <div className="locked-blur">
        <SyntheticAvatar variant={r.illustration} size={56} />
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
            <p className="font-medium text-ivory">Strongest recurring suggestion</p>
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
