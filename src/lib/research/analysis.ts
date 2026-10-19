/**
 * Descriptive analysis for a research prototype. Inputs must be manually
 * recorded observations with lawful provenance or explicitly synthetic data.
 * This module never fetches Instagram data and makes no causal/relationship claims.
 */
export type ObservationProvenance = 'lawfully_observed' | 'synthetic';

export interface RecommendationObservation {
  id: string;
  targetUsername: string;
  viewerId: string; // pseudonymous study participant/context ID, never an IG token
  surface: string; // exact UI label/location; do not merge unlike surfaces
  observedAt: string; // ISO timestamp
  provenance: ObservationProvenance;
  accounts: Array<{ username: string; position: number; followerCount?: number | null }>;
}

export interface ResearchAnalysis {
  provenance: ObservationProvenance;
  observationCount: number;
  pairwiseOverlap: Array<{ targetUsername: string; surface: string; viewerA: string; viewerB: string; observationA: string; observationB: string; jaccard: number }>;
  accounts: Array<{ username: string; appearances: number; observationRate: number; meanPosition: number; meanFollowerCount: number | null; popularityBand: 'lower' | 'middle' | 'upper' | 'unknown' }>;
  viewerDifferences: Array<{ targetUsername: string; surface: string; viewerA: string; viewerB: string; jaccard: number; shared: number; uniqueToA: string[]; uniqueToB: string[] }>;
  rankingChanges: Array<{ before: string; after: string; username: string; positionBefore: number | null; positionAfter: number | null; change: number | null }>;
  caveats: string[];
}

const norm = (s: string) => s.trim().replace(/^@/, '').toLowerCase();
const mean = (xs: number[]) => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;

function jaccard(a: Set<string>, b: Set<string>): number {
  const union = new Set([...a, ...b]);
  if (!union.size) return 1;
  let intersection = 0;
  for (const value of a) if (b.has(value)) intersection++;
  return intersection / union.size;
}

/** Analyze observations without pooling different targets or UI surfaces. */
export function analyzeRecommendations(input: RecommendationObservation[]): ResearchAnalysis {
  if (!input.length) throw new Error('At least one observation is required.');
  const provenances = new Set(input.map((o) => o.provenance));
  if (provenances.size !== 1) throw new Error('Synthetic and observed records must be analyzed separately.');
  for (const o of input) {
    if (!o.targetUsername.trim() || !o.viewerId.trim() || !o.surface.trim()) throw new Error('Target, viewer, and surface are required.');
    if (!Number.isFinite(Date.parse(o.observedAt))) throw new Error(`Invalid observation timestamp: ${o.id}`);
    if (o.accounts.some((a) => !norm(a.username) || !Number.isInteger(a.position) || a.position < 1)) throw new Error(`Invalid account entry: ${o.id}`);
  }
  const observations = [...input].sort((a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt));
  const groups = new Map<string, RecommendationObservation[]>();
  const groupKey = (o: RecommendationObservation) => `${norm(o.targetUsername)}\0${o.surface}`;
  for (const o of observations) groups.set(groupKey(o), [...(groups.get(groupKey(o)) ?? []), o]);

  const pairwiseOverlap: ResearchAnalysis['pairwiseOverlap'] = [];
  const viewerDifferences: ResearchAnalysis['viewerDifferences'] = [];
  const rankingChanges: ResearchAnalysis['rankingChanges'] = [];
  for (const group of groups.values()) {
    // Within-viewer repeated observations estimate temporal stability.
    for (let i = 0; i < group.length; i++) for (let j = i + 1; j < group.length; j++) {
      const a = group[i], b = group[j];
      const listA = new Set(a.accounts.map((x) => norm(x.username)));
      const listB = new Set(b.accounts.map((x) => norm(x.username)));
      const overlap = jaccard(listA, listB);
      if (a.viewerId === b.viewerId) {
        pairwiseOverlap.push({ targetUsername: norm(a.targetUsername), surface: a.surface, viewerA: a.viewerId, viewerB: b.viewerId, observationA: a.id, observationB: b.id, jaccard: overlap });
        const byA = new Map(a.accounts.map((x) => [norm(x.username), x.position]));
        const byB = new Map(b.accounts.map((x) => [norm(x.username), x.position]));
        for (const username of new Set([...byA.keys(), ...byB.keys()])) {
          const pa = byA.get(username) ?? null, pb = byB.get(username) ?? null;
          rankingChanges.push({ before: a.id, after: b.id, username, positionBefore: pa, positionAfter: pb, change: pa === null || pb === null ? null : pb - pa });
        }
      } else {
        const shared = [...listA].filter((x) => listB.has(x)).length;
        viewerDifferences.push({ targetUsername: norm(a.targetUsername), surface: a.surface, viewerA: a.viewerId, viewerB: b.viewerId, jaccard: overlap, shared, uniqueToA: [...listA].filter((x) => !listB.has(x)), uniqueToB: [...listB].filter((x) => !listA.has(x)) });
      }
    }
  }

  const accountRows = new Map<string, { positions: number[]; followers: number[]; appearances: number }>();
  for (const o of observations) for (const item of o.accounts) {
    const username = norm(item.username);
    const row = accountRows.get(username) ?? { positions: [], followers: [], appearances: 0 };
    row.positions.push(item.position); row.appearances++;
    if (item.followerCount != null && Number.isFinite(item.followerCount) && item.followerCount >= 0) row.followers.push(item.followerCount);
    accountRows.set(username, row);
  }
  const followerMeans = [...accountRows.values()].filter((r) => r.followers.length).map((r) => mean(r.followers)).sort((a, b) => a - b);
  const quantile = (p: number) => followerMeans.length ? followerMeans[Math.min(followerMeans.length - 1, Math.floor((followerMeans.length - 1) * p))] : null;
  const low = quantile(1 / 3), high = quantile(2 / 3);
  const accounts = [...accountRows].map(([username, row]) => {
    const followerCount = row.followers.length ? mean(row.followers) : null;
    return { username, appearances: row.appearances, observationRate: row.appearances / observations.length, meanPosition: mean(row.positions), meanFollowerCount: followerCount,
      popularityBand: followerCount === null ? 'unknown' as const : followerCount <= (low ?? 0) ? 'lower' as const : followerCount <= (high ?? 0) ? 'middle' as const : 'upper' as const };
  }).sort((a, b) => b.appearances - a.appearances || a.meanPosition - b.meanPosition || a.username.localeCompare(b.username));

  return {
    provenance: observations[0].provenance,
    observationCount: observations.length,
    pairwiseOverlap, accounts, viewerDifferences, rankingChanges,
    caveats: [
      'Descriptive associations do not establish why Instagram showed an account.',
      'Repeated appearances are not evidence of profile visits, mutual follows, or personal relationships.',
      'Popularity bands are relative to accounts with recorded follower counts in this analysis; missing counts may bias comparisons.',
      'Synthetic records validate calculations only and cannot establish Instagram behavior.',
    ],
  };
}
