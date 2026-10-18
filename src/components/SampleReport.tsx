// Landing-page sample. Every value here is invented to show the layout; the
// rows use generic labels instead of handles so they cannot match a real account.
import type { LockedResultView, UnlockedResultView } from '@/lib/reports.ts';
import { IllustrationNote, LockedRow, ResultRow } from './ResultCards.tsx';

const base = { locked: false as const, completeness: 0.8, firstSeenAt: '2026-09-02T20:00:00Z', lastSeenAt: '2026-09-16T20:00:00Z' };

const rows: (UnlockedResultView & { label: string })[] = [
  {
    ...base,
    label: 'Sample account B',
    rank: 2,
    username: 'sample-b',
    score: 71,
    followerCount: 1840,
    appearances: 4,
    explanation: {
      observed: ['Recorded in 4 of 5 observation sets.', 'Average list position score 0.78 (1 = top of the list).'],
      inferred: ['Appears consistently across your observations.'],
      missing: [],
      confidence: 'higher',
      components: { frequency: 0.8, persistence: 1, position: 0.78, emergence: 0.2 },
    },
  },
  {
    ...base,
    label: 'Sample account C',
    rank: 3,
    username: 'sample-c',
    score: 58,
    followerCount: null,
    appearances: 3,
    firstSeenAt: '2026-09-09T20:00:00Z',
    explanation: {
      observed: ['Recorded in 3 of 5 observation sets.'],
      inferred: ['Was not in your earliest observation set and appeared regularly afterward. Recommendation lists change for many reasons; this is not evidence of a follow.'],
      missing: ['No public follower count recorded, so popular accounts may not be filtered.'],
      confidence: 'moderate',
      components: { frequency: 0.6, persistence: 0.5, position: null, emergence: 1 },
    },
  },
];

const lockedTop: LockedResultView = { rank: 1, locked: true, illustration: 'a' };
const lockedRest: LockedResultView = { rank: 4, locked: true, illustration: 'b' };

export function SampleReport() {
  return (
    <figure className="border border-rule bg-ink-raised/60">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule px-5 py-4 sm:px-8">
        <p className="font-display text-lg">Report for a sample profile</p>
        <p className="text-sm text-lavender">Illustrative sample. These are not real accounts.</p>
      </div>
      <div className="px-5 pb-6 sm:px-8">
        <div className="grid grid-cols-3 gap-4 py-5 text-sm">
          <div>
            <p className="text-ivory-faint">Observation sets</p>
            <p className="mt-1 font-display text-xl">5</p>
          </div>
          <div>
            <p className="text-ivory-faint">Ranked accounts</p>
            <p className="mt-1 font-display text-xl">9</p>
          </div>
          <div>
            <p className="text-ivory-faint">Popular accounts set aside</p>
            <p className="mt-1 font-display text-xl">4</p>
          </div>
        </div>
        <LockedRow r={lockedTop} featured />
        {rows.map((r) => (
          <ResultRow key={r.rank} r={r} sessionCount={5} displayName={r.label} />
        ))}
        <LockedRow r={lockedRest} />
        <IllustrationNote />
      </div>
    </figure>
  );
}
