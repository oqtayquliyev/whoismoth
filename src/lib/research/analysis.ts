/**
 * Descriptive analysis of user-recorded Instagram recommendation observations.
 * These metrics describe the captured lists only; they do not reveal Instagram's
 * internal ranking signals or imply relationships between accounts.
 */

export interface ResearchCapture {
  id: string;
  number: number;
  capturedAt: string;
  sourceType: string;
  usernames: string[];
}

export interface PairwiseComparison {
  previousCapture: number;
  currentCapture: number;
  previousCount: number;
  currentCount: number;
  sharedCount: number;
  addedCount: number;
  removedCount: number;
  jaccardSimilarity: number;
  rankCorrelation: number | null;
  rankChangedCount: number;
}

export interface ResearchSummary {
  captureCount: number;
  uniqueAccounts: number;
  totalObservations: number;
  recurringAccounts: number;
  recurrenceRate: number;
  pairwise: PairwiseComparison[];
  meanJaccardSimilarity: number | null;
  interpretation: string[];
}

function uniqueNormalized(values: string[]): string[] {
  const seen = new Set<string>();
  for (const value of values) {
    const username = value.trim().replace(/^@/, '').toLowerCase();
    if (username && /^[a-z0-9._]{1,30}$/.test(username)) seen.add(username);
  }
  return [...seen];
}

function rankMap(values: string[]): Map<string, number> {
  const map = new Map<string, number>();
  uniqueNormalized(values).forEach((username, index) => map.set(username, index + 1));
  return map;
}

function pearson(xs: number[], ys: number[]): number | null {
  if (xs.length < 2 || xs.length !== ys.length) return null;
  const xMean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const yMean = ys.reduce((a, b) => a + b, 0) / ys.length;
  const numerator = xs.reduce((sum, x, i) => sum + (x - xMean) * (ys[i] - yMean), 0);
  const xVariance = xs.reduce((sum, x) => sum + (x - xMean) ** 2, 0);
  const yVariance = ys.reduce((sum, y) => sum + (y - yMean) ** 2, 0);
  if (xVariance === 0 || yVariance === 0) return null;
  return numerator / Math.sqrt(xVariance * yVariance);
}

/** Compare two ordered recommendation lists using overlap and shared-account ranks. */
export function compareResearchCaptures(previous: ResearchCapture, current: ResearchCapture): PairwiseComparison {
  const a = uniqueNormalized(previous.usernames);
  const b = uniqueNormalized(current.usernames);
  const aSet = new Set(a);
  const bSet = new Set(b);
  const shared = a.filter((u) => bSet.has(u));
  const addedCount = b.filter((u) => !aSet.has(u)).length;
  const removedCount = a.filter((u) => !bSet.has(u)).length;
  const unionCount = new Set([...a, ...b]).size;
  const prevRanks = rankMap(a);
  const currRanks = rankMap(b);
  const prevSharedRanks = shared.map((u) => prevRanks.get(u)!);
  const currSharedRanks = shared.map((u) => currRanks.get(u)!);
  const rankChangedCount = shared.filter((u) => prevRanks.get(u) !== currRanks.get(u)).length;
  const correlation = pearson(prevSharedRanks, currSharedRanks);

  return {
    previousCapture: previous.number,
    currentCapture: current.number,
    previousCount: a.length,
    currentCount: b.length,
    sharedCount: shared.length,
    addedCount,
    removedCount,
    jaccardSimilarity: unionCount ? shared.length / unionCount : 1,
    rankCorrelation: correlation,
    rankChangedCount,
  };
}

/** Summarize repeated captures. Captures should belong to the same target and observation context. */
export function summarizeResearch(captures: ResearchCapture[]): ResearchSummary {
  const ordered = [...captures].sort((a, b) => a.number - b.number || a.capturedAt.localeCompare(b.capturedAt));
  const normalized = ordered.map((capture) => ({ ...capture, usernames: uniqueNormalized(capture.usernames) }));
  const counts = new Map<string, number>();
  let totalObservations = 0;
  for (const capture of normalized) {
    totalObservations += capture.usernames.length;
    for (const username of capture.usernames) counts.set(username, (counts.get(username) ?? 0) + 1);
  }
  const uniqueAccounts = counts.size;
  const recurringAccounts = [...counts.values()].filter((count) => count >= 2).length;
  const pairwise = normalized.slice(1).map((capture, i) => compareResearchCaptures(normalized[i], capture));
  const meanJaccardSimilarity = pairwise.length
    ? pairwise.reduce((sum, comparison) => sum + comparison.jaccardSimilarity, 0) / pairwise.length
    : null;
  const interpretation = [
    'These measurements describe the lists you recorded, not Instagram’s internal algorithm or its hidden inputs.',
    'Recommendation lists may depend on the viewing account, session, surface, and time. Comparisons are strongest when those conditions are kept consistent and recorded.',
  ];
  if (normalized.length < 2) interpretation.unshift('Capture at least two observations to measure change over time.');
  if (normalized.some((capture) => !capture.sourceType)) interpretation.push('Some observations do not identify their recommendation surface, which limits comparisons.');

  return {
    captureCount: normalized.length,
    uniqueAccounts,
    totalObservations,
    recurringAccounts,
    recurrenceRate: uniqueAccounts ? recurringAccounts / uniqueAccounts : 0,
    pairwise,
    meanJaccardSimilarity,
    interpretation,
  };
}
