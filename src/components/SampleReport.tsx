// Landing-page sample. Every value here is invented to show the layout. Rows use
// generic labels instead of handles so they cannot match a real account.
import type { LockedResultView, UnlockedResultView } from '@/lib/reports.ts';
import { IllustrationNote, LockedRow, ResultRow } from './ResultCards.tsx';

const base = {
  locked: false as const,
  validCaptures: 5,
  firstSeenAt: '2026-09-02T20:00:00Z',
  lastSeenAt: '2026-09-16T20:00:00Z',
  firstCapture: 1,
  lastCapture: 5,
  completeness: 1,
  missing: [] as string[],
};

const rows: (UnlockedResultView & { label: string })[] = [
  {
    ...base,
    label: 'Sample account B',
    username: 'sample-b',
    rank: 2,
    score: 74,
    appearances: 4,
    appearanceRate: 0.8,
    longestStreak: 4,
    averagePosition: 2.5,
    trend: 'rising',
    history: [
      { capture: 1, position: null },
      { capture: 2, position: 4 },
      { capture: 3, position: 3 },
      { capture: 4, position: 2 },
      { capture: 5, position: 1 },
    ],
    components: { repeat: 80, consistency: 80, position: 78, quality: 73 },
    weightsUsed: { repeat: 0.4, consistency: 0.25, position: 0.2, quality: 0.15 },
    why: ['Appeared in 4 of 5 captures (80%).', 'Every appearance was in an unbroken run of 4 captures.', 'Average position 2.5, moving up the list over time.', 'Not in the first capture; first seen in capture 2.'],
    meta: { displayName: 'Sample B', followerCount: 1840, followingCount: 612, postCount: 88, recordedAt: '2026-09-16T20:00:00Z' },
  },
  {
    ...base,
    label: 'Sample account C',
    username: 'sample-c',
    rank: 3,
    score: 58,
    appearances: 3,
    appearanceRate: 0.6,
    longestStreak: 2,
    averagePosition: 3,
    trend: 'steady',
    history: [
      { capture: 1, position: 3 },
      { capture: 2, position: null },
      { capture: 3, position: 3 },
      { capture: 4, position: 3 },
      { capture: 5, position: null },
    ],
    components: { repeat: 60, consistency: 40, position: 62, quality: 60 },
    weightsUsed: { repeat: 0.4, consistency: 0.25, position: 0.2, quality: 0.15 },
    why: ['Appeared in 3 of 5 captures (60%).', 'Longest unbroken run: 2 captures.', 'Average position 3, roughly the same place each time.', 'Not in the latest capture; last seen in capture 4.'],
    missing: ['2 of 3 public counts (followers, following, posts) were not recorded.'],
    meta: { displayName: null, followerCount: 960, followingCount: null, postCount: null, recordedAt: '2026-09-12T20:00:00Z' },
  },
];

const lockedTop: LockedResultView = { rank: 1, locked: true, illustration: 'a' };
const lockedRest: LockedResultView = { rank: 4, locked: true, illustration: 'b' };

export function SampleReport() {
  return (
    <figure className="border border-rule bg-ink-raised/60">
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-rule px-5 py-4 sm:px-8">
        <p className="font-display text-lg">Report for a sample profile</p>
        <p className="text-sm text-lavender">Illustrative sample. These are not real accounts or real Instagram data.</p>
      </div>
      <div className="px-5 pb-6 sm:px-8">
        <div className="grid grid-cols-3 gap-4 py-5 text-sm">
          <div>
            <p className="text-ivory-faint">Captures compared</p>
            <p className="mt-1 font-display text-xl">5</p>
          </div>
          <div>
            <p className="text-ivory-faint">Accounts seen</p>
            <p className="mt-1 font-display text-xl">23</p>
          </div>
          <div>
            <p className="text-ivory-faint">Ranked</p>
            <p className="mt-1 font-display text-xl">9</p>
          </div>
        </div>
        <LockedRow r={lockedTop} featured />
        {rows.map((r) => (
          <ResultRow key={r.rank} r={r} displayLabel={r.label} />
        ))}
        <LockedRow r={lockedRest} />
        <IllustrationNote />
      </div>
    </figure>
  );
}
