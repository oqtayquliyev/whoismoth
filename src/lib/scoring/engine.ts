// Recommendation evidence score, plus capture-to-capture comparison.
//
// Pure functions over recorded captures: no I/O, deterministic, versioned.
// The weights are initial product heuristics, NOT validated probabilities.
// A high score means "kept showing up in the suggestions you captured"; it
// never means two people know each other or that anyone followed anyone.
// Follower counts, posts, photos and similar are not used as evidence.

export const SCORING_VERSION = 'evidence-2.0-experimental';

export type SourceType = 'profile_suggestions' | 'explore' | 'search_suggestions' | 'other';

export interface CaptureInput {
  id: string;
  number: number;
  capturedAt: string; // ISO
  usernames: string[]; // ordered as shown, position = index + 1
}

export interface AccountMeta {
  displayName: string | null;
  followerCount: number | null;
  followingCount: number | null;
  postCount: number | null;
}

export interface EvidenceWeights {
  repeat: number;
  consistency: number;
  position: number;
  quality: number;
}

export interface ScoringConfig {
  weights: EvidenceWeights;
  minAppearances: number;
  maxResults: number;
  targetCaptures: number;
  celebrityFollowerThreshold: number;
}

export type Trend = 'rising' | 'falling' | 'steady' | 'single';
export type Coverage = 'limited' | 'partial' | 'full';

export interface Components {
  repeat: number; // 0–100
  consistency: number | null;
  position: number | null;
  quality: number;
}

export interface AccountEvidence {
  username: string;
  rank: number;
  score: number; // 0–100, ordinal
  components: Components;
  weightsUsed: EvidenceWeights; // after renormalization (sums to 1)
  appearances: number;
  validCaptures: number;
  appearanceRate: number; // 0–1
  longestStreak: number;
  firstSeenAt: string;
  lastSeenAt: string;
  firstCapture: number;
  lastCapture: number;
  averagePosition: number;
  trend: Trend;
  history: { capture: number; position: number | null }[];
  why: string[];
  missing: string[];
  completeness: number; // 0–1 (share of evidence weight that had data)
}

export interface ExcludedAccount {
  username: string;
  reason: 'popular_account' | 'too_few_appearances';
  appearances: number;
}

export interface CaptureDiff {
  capture: number;
  previous: number | null;
  added: string[];
  removed: string[];
  moved: { username: string; from: number; to: number }[];
  unchanged: number;
}

export interface Sections {
  newlyAppearing: string[]; // in the latest capture, never seen before it
  disappeared: { username: string; lastCapture: number; appearances: number }[];
  mostConsistent: string[];
  biggestMoves: { username: string; from: number; to: number; change: number }[];
}

export interface EvidenceOutput {
  version: string;
  validCaptures: number;
  targetCaptures: number;
  coverage: Coverage;
  uniqueAccounts: number;
  results: AccountEvidence[];
  excluded: ExcludedAccount[];
  diffs: CaptureDiff[];
  sections: Sections;
  notes: string[];
}

const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Normalized username list; duplicates within one capture keep their first position. */
export function normalizeCapture(usernames: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const u of usernames) {
    if (!seen.has(u)) {
      seen.add(u);
      out.push(u);
    }
  }
  return out;
}

export function diffCaptures(captures: CaptureInput[]): CaptureDiff[] {
  const sorted = [...captures].sort((a, b) => a.number - b.number);
  return sorted.map((c, i) => {
    const prev = i > 0 ? sorted[i - 1] : null;
    const now = normalizeCapture(c.usernames);
    if (!prev) return { capture: c.number, previous: null, added: now, removed: [], moved: [], unchanged: 0 };
    const before = normalizeCapture(prev.usernames);
    const beforePos = new Map(before.map((u, j) => [u, j + 1]));
    const nowSet = new Set(now);
    const moved: CaptureDiff['moved'] = [];
    let unchanged = 0;
    now.forEach((u, j) => {
      const from = beforePos.get(u);
      if (from === undefined) return;
      if (from !== j + 1) moved.push({ username: u, from, to: j + 1 });
      else unchanged += 1;
    });
    moved.sort((a, b) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from) || a.username.localeCompare(b.username));
    return {
      capture: c.number,
      previous: prev.number,
      added: now.filter((u) => !beforePos.has(u)),
      removed: before.filter((u) => !nowSet.has(u)),
      moved,
      unchanged,
    };
  });
}

function slope(xs: number[], ys: number[]): number {
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  return den === 0 ? 0 : num / den;
}

export function scoreEvidence(capturesIn: CaptureInput[], meta: Map<string, AccountMeta>, config: ScoringConfig): EvidenceOutput {
  const captures = [...capturesIn]
    .map((c) => ({ ...c, usernames: normalizeCapture(c.usernames) }))
    .filter((c) => c.usernames.length > 0)
    .sort((a, b) => a.number - b.number);
  const n = captures.length;
  const target = Math.max(2, config.targetCaptures);
  const coverage: Coverage = n < 3 ? 'limited' : n < target ? 'partial' : 'full';
  const notes: string[] = [];
  const diffs = diffCaptures(captures);
  const empty: Sections = { newlyAppearing: [], disappeared: [], mostConsistent: [], biggestMoves: [] };

  if (n === 0) {
    return { version: SCORING_VERSION, validCaptures: 0, targetCaptures: target, coverage, uniqueAccounts: 0, results: [], excluded: [], diffs, sections: empty, notes: ['No captures recorded yet.'] };
  }
  if (n === 1) notes.push('Only one capture exists, so nothing can be compared yet. Every score is provisional.');
  else if (n < target) notes.push(`${plural(n, 'capture')} of the ${target} suggested. More captures make the comparison steadier.`);

  const effectiveMin = Math.min(config.minAppearances, n);
  if (effectiveMin < config.minAppearances) notes.push(`The minimum of ${config.minAppearances} appearances was lowered to ${effectiveMin} because only ${plural(n, 'capture')} exist.`);

  const all = new Set<string>();
  for (const c of captures) for (const u of c.usernames) all.add(u);

  const scored: Omit<AccountEvidence, 'rank'>[] = [];
  const excluded: ExcludedAccount[] = [];

  for (const username of all) {
    const history = captures.map((c) => {
      const idx = c.usernames.indexOf(username);
      return { capture: c.number, position: idx === -1 ? null : idx + 1 };
    });
    const presentIdx = history.map((h, i) => (h.position === null ? -1 : i)).filter((i) => i >= 0);
    const appearances = presentIdx.length;
    const m = meta.get(username) ?? { displayName: null, followerCount: null, followingCount: null, postCount: null };

    if (m.followerCount !== null && m.followerCount >= config.celebrityFollowerThreshold) {
      excluded.push({ username, reason: 'popular_account', appearances });
      continue;
    }
    if (appearances < effectiveMin) {
      excluded.push({ username, reason: 'too_few_appearances', appearances });
      continue;
    }

    // 1. Repeat appearance.
    const rate = appearances / n;
    const repeat = 100 * rate;

    // 2. Consistency: the longest unbroken run of appearances, relative to all captures.
    let longest = 0;
    let run = 0;
    for (const h of history) {
      run = h.position === null ? 0 : run + 1;
      longest = Math.max(longest, run);
    }
    const consistency = n >= 2 ? (100 * longest) / n : null;

    // 3. Position and its trend (position 1 = first suggested).
    const posScores = presentIdx.map((i) => {
      const len = captures[i].usernames.length;
      const p = history[i].position!;
      return len === 1 ? 1 : 1 - (p - 1) / (len - 1);
    });
    const avgPosScore = posScores.reduce((a, b) => a + b, 0) / posScores.length;
    const positions = presentIdx.map((i) => history[i].position!);
    const averagePosition = positions.reduce((a, b) => a + b, 0) / positions.length;
    let trend: Trend = 'single';
    let trendScore: number | null = null;
    if (appearances >= 2) {
      const s = slope(presentIdx, positions); // positions per capture; negative = moving up
      trend = s <= -0.5 ? 'rising' : s >= 0.5 ? 'falling' : 'steady';
      trendScore = trend === 'rising' ? 1 : trend === 'steady' ? 0.6 : 0.3;
    }
    const position = 100 * (trendScore === null ? avgPosScore : 0.8 * avgPosScore + 0.2 * trendScore);

    // 4. Observation completeness and data quality.
    const metaKnown = [m.followerCount, m.followingCount, m.postCount].filter((v) => v !== null).length;
    const quality = 100 * (0.6 * Math.min(1, n / target) + 0.4 * (metaKnown / 3));

    const parts: [keyof EvidenceWeights, number | null][] = [
      ['repeat', repeat],
      ['consistency', consistency],
      ['position', position],
      ['quality', quality],
    ];
    const weightTotal = parts.reduce((a, [k]) => a + config.weights[k], 0);
    const weightAvail = parts.reduce((a, [k, v]) => a + (v === null ? 0 : config.weights[k]), 0);
    const weightsUsed = Object.fromEntries(parts.map(([k, v]) => [k, v === null || weightAvail === 0 ? 0 : round(config.weights[k] / weightAvail, 3)])) as unknown as EvidenceWeights;
    const score = weightAvail === 0 ? 0 : Math.round(parts.reduce((a, [k, v]) => a + (v === null ? 0 : v * config.weights[k]), 0) / weightAvail);

    const first = presentIdx[0];
    const last = presentIdx[presentIdx.length - 1];

    const why: string[] = [`Appeared in ${appearances} of ${plural(n, 'capture')} (${Math.round(rate * 100)}%).`];
    if (n >= 2) why.push(longest === appearances && appearances > 1 ? `Every appearance was in an unbroken run of ${longest} captures.` : `Longest unbroken run: ${plural(longest, 'capture')}.`);
    why.push(
      `Average position ${round(averagePosition, 1)}` +
        (trend === 'rising' ? ', moving up the list over time.' : trend === 'falling' ? ', moving down the list over time.' : trend === 'steady' ? ', roughly the same place each time.' : '.'),
    );
    if (first > 0) why.push(`Not in the first capture; first seen in capture ${captures[first].number}.`);
    if (last < n - 1) why.push(`Not in the latest capture; last seen in capture ${captures[last].number}.`);

    const missing: string[] = [];
    if (consistency === null) missing.push('Consistency needs at least two captures, so its weight was redistributed.');
    if (metaKnown < 3) missing.push(`${3 - metaKnown} of 3 public counts (followers, following, posts) were not recorded.`);
    if (n < target) missing.push(`${plural(n, 'capture')} recorded; ${target} are suggested.`);

    scored.push({
      username,
      score,
      components: {
        repeat: Math.round(repeat),
        consistency: consistency === null ? null : Math.round(consistency),
        position: Math.round(position),
        quality: Math.round(quality),
      },
      weightsUsed,
      appearances,
      validCaptures: n,
      appearanceRate: round(rate, 3),
      longestStreak: longest,
      firstSeenAt: captures[first].capturedAt,
      lastSeenAt: captures[last].capturedAt,
      firstCapture: captures[first].number,
      lastCapture: captures[last].number,
      averagePosition: round(averagePosition, 2),
      trend,
      history,
      why,
      missing,
      completeness: weightTotal === 0 ? 0 : round(weightAvail / weightTotal, 2),
    });
  }

  scored.sort((a, b) => b.score - a.score || b.appearances - a.appearances || a.averagePosition - b.averagePosition || a.username.localeCompare(b.username));
  const results = scored.slice(0, config.maxResults).map((r, i) => ({ ...r, rank: i + 1 }));
  if (scored.length > config.maxResults) notes.push(`${scored.length - config.maxResults} lower-ranked accounts were cut by the result limit.`);

  // Report sections, computed from all captures (not just ranked accounts).
  const latest = captures[n - 1];
  const earlier = new Set(captures.slice(0, -1).flatMap((c) => c.usernames));
  const appearanceCount = new Map<string, number>();
  const lastSeen = new Map<string, number>();
  for (const c of captures) for (const u of c.usernames) {
    appearanceCount.set(u, (appearanceCount.get(u) ?? 0) + 1);
    lastSeen.set(u, c.number);
  }
  const latestSet = new Set(latest.usernames);
  const sections: Sections = {
    newlyAppearing: n >= 2 ? latest.usernames.filter((u) => !earlier.has(u)) : [],
    disappeared:
      n >= 2
        ? [...earlier]
            .filter((u) => !latestSet.has(u))
            .map((u) => ({ username: u, lastCapture: lastSeen.get(u)!, appearances: appearanceCount.get(u)! }))
            .sort((a, b) => b.appearances - a.appearances || b.lastCapture - a.lastCapture || a.username.localeCompare(b.username))
        : [],
    mostConsistent: [...results]
      .filter((r) => r.appearances >= 2)
      .sort((a, b) => b.appearanceRate - a.appearanceRate || b.longestStreak - a.longestStreak || a.username.localeCompare(b.username))
      .slice(0, 5)
      .map((r) => r.username),
    biggestMoves: results
      .filter((r) => r.appearances >= 2)
      .map((r) => {
        const seen = r.history.filter((h) => h.position !== null);
        const from = seen[0].position!;
        const to = seen[seen.length - 1].position!;
        return { username: r.username, from, to, change: from - to };
      })
      .filter((m) => m.change !== 0)
      .sort((a, b) => Math.abs(b.change) - Math.abs(a.change) || a.username.localeCompare(b.username))
      .slice(0, 5),
  };

  return { version: SCORING_VERSION, validCaptures: n, targetCaptures: target, coverage, uniqueAccounts: all.size, results, excluded, diffs, sections, notes };
}
