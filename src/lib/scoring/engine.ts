// Recommendation Signal Score — experimental.
//
// This is a heuristic ranking of accounts the user recorded seeing in
// recommendation surfaces. It has NOT been validated against consented ground
// truth, so the score is an ordering aid, not a probability, and it never
// establishes that anyone followed anyone. See docs/SCORING.md.

export const SCORING_VERSION = 'rss-0.1-experimental';

export type SourceType = 'profile_suggestions' | 'explore' | 'search_suggestions' | 'other';

export interface ObservationInput {
  batchId: string;
  username: string;
  position: number | null;
  followerCount: number | null;
  observedAt: string; // ISO timestamp
  sourceType: SourceType;
}

export interface ScoringConfig {
  celebrityFollowerThreshold: number;
  minAppearances: number;
  maxResults: number;
  confidenceSessions: number;
  weights: { frequency: number; persistence: number; position: number; emergence: number };
}

export type Confidence = 'low' | 'moderate' | 'higher';

export interface ScoreExplanation {
  observed: string[]; // facts taken directly from recorded observations
  inferred: string[]; // what the heuristic reads into them
  missing: string[]; // data gaps that weaken the score
  confidence: Confidence;
  components: { frequency: number; persistence: number | null; position: number | null; emergence: number | null };
}

export interface ScoredCandidate {
  username: string;
  score: number; // 0–100 integer, ordinal only
  rank: number;
  completeness: number; // 0–1
  appearances: number;
  followerCount: number | null;
  firstSeenAt: string;
  lastSeenAt: string;
  explanation: ScoreExplanation;
}

export interface ExcludedCandidate {
  username: string;
  reason: 'popular_account' | 'too_few_appearances';
}

export interface ScoringOutput {
  version: string;
  sessionCount: number;
  results: ScoredCandidate[];
  excluded: ExcludedCandidate[];
  notes: string[];
}

interface Session {
  id: string;
  at: number;
  members: Map<string, ObservationInput>;
  maxPosition: number;
}

function buildSessions(observations: ObservationInput[]): Session[] {
  const byBatch = new Map<string, Session>();
  for (const o of observations) {
    let s = byBatch.get(o.batchId);
    const at = Date.parse(o.observedAt);
    if (!s) {
      s = { id: o.batchId, at, members: new Map(), maxPosition: 0 };
      byBatch.set(o.batchId, s);
    }
    s.at = Math.min(s.at, at);
    // A username recorded twice in one sitting counts once (keep the best position).
    const prev = s.members.get(o.username);
    if (!prev || (o.position !== null && (prev.position === null || o.position < prev.position))) {
      s.members.set(o.username, o);
    }
    if (o.position !== null) s.maxPosition = Math.max(s.maxPosition, o.position);
  }
  return [...byBatch.values()].sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

export function scoreObservations(observations: ObservationInput[], config: ScoringConfig): ScoringOutput {
  const sessions = buildSessions(observations);
  const n = sessions.length;
  const notes: string[] = [];
  if (n === 0) return { version: SCORING_VERSION, sessionCount: 0, results: [], excluded: [], notes: ['No observations were recorded.'] };
  if (n === 1) notes.push('Only one observation set was recorded, so every score is low-confidence.');

  const effectiveMin = Math.min(config.minAppearances, n);
  if (effectiveMin < config.minAppearances) {
    notes.push(`The minimum of ${config.minAppearances} appearances was lowered to ${effectiveMin} because only ${plural(n, 'observation set')} exist.`);
  }

  const usernames = new Set<string>();
  for (const s of sessions) for (const u of s.members.keys()) usernames.add(u);

  const spanMs = sessions[n - 1].at - sessions[0].at;
  const scored: Omit<ScoredCandidate, 'rank'>[] = [];
  const excluded: ExcludedCandidate[] = [];

  for (const username of usernames) {
    const presentIdx: number[] = [];
    const positions: number[] = [];
    let followerCount: number | null = null;
    sessions.forEach((s, i) => {
      const m = s.members.get(username);
      if (!m) return;
      presentIdx.push(i);
      if (m.position !== null && s.maxPosition > 0) {
        positions.push(s.maxPosition === 1 ? 1 : 1 - (m.position - 1) / (s.maxPosition - 1 || 1));
      }
      if (m.followerCount !== null) followerCount = m.followerCount; // latest recorded value wins
    });

    if (followerCount !== null && followerCount >= config.celebrityFollowerThreshold) {
      excluded.push({ username, reason: 'popular_account' });
      continue;
    }
    const appearances = presentIdx.length;
    if (appearances < effectiveMin) {
      excluded.push({ username, reason: 'too_few_appearances' });
      continue;
    }

    const first = presentIdx[0];
    const last = presentIdx[presentIdx.length - 1];

    // Components, each 0–1. null means "cannot be computed from the data".
    const frequency = appearances / n;
    const persistence = n > 1 && spanMs > 0 ? (sessions[last].at - sessions[first].at) / spanMs : null;
    const position = positions.length ? positions.reduce((a, b) => a + b, 0) / positions.length : null;
    // Emergence: absent from the earliest set(s), then present in most later sets.
    let emergence: number | null = null;
    if (n >= 3) {
      const after = n - first;
      emergence = first > 0 && after >= 2 ? appearances / after : 0;
    }

    const parts: [number | null, number][] = [
      [frequency, config.weights.frequency],
      [persistence, config.weights.persistence],
      [position, config.weights.position],
      [emergence, config.weights.emergence],
    ];
    let weighted = 0;
    let weightUsed = 0;
    let weightTotal = 0;
    for (const [value, w] of parts) {
      weightTotal += w;
      if (value === null) continue;
      weighted += value * w;
      weightUsed += w;
    }
    const raw = weightUsed > 0 ? weighted / weightUsed : 0;

    // Completeness: share of scoring weight that had data, blended with how many sets exist.
    const weightCoverage = weightTotal > 0 ? weightUsed / weightTotal : 0;
    const followerKnown = followerCount !== null ? 1 : 0;
    const sessionCoverage = Math.min(1, n / config.confidenceSessions);
    const completeness = round2(0.5 * weightCoverage + 0.2 * followerKnown + 0.3 * sessionCoverage);

    // Thin data lowers the score so sparse evidence cannot look decisive.
    const score = Math.max(0, Math.min(100, Math.round(100 * raw * (0.6 + 0.4 * completeness))));

    const confidence: Confidence =
      n >= config.confidenceSessions && completeness >= 0.75 ? 'higher' : n >= 2 && completeness >= 0.5 ? 'moderate' : 'low';

    const observed: string[] = [`Recorded in ${appearances} of ${plural(n, 'observation set')}.`];
    if (position !== null) observed.push(`Average list position score ${round2(position)} (1 = top of the list).`);
    if (followerCount !== null) observed.push(`Public follower count recorded as ${(followerCount as number).toLocaleString('en-US')}.`);

    const inferred: string[] = [];
    if (frequency >= 0.75) inferred.push('Appears consistently across your observations.');
    else if (frequency >= 0.4) inferred.push('Appears in some of your observations but not most.');
    else inferred.push('Appears only occasionally in your observations.');
    if (emergence !== null && emergence >= 0.66 && first > 0) {
      inferred.push('Was not in your earliest observation set and appeared regularly afterward. Recommendation lists change for many reasons; this is not evidence of a follow.');
    }
    if (persistence !== null && persistence >= 0.8) inferred.push('Seen across most of the time span you recorded.');

    const missing: string[] = [];
    if (followerCount === null) missing.push('No public follower count recorded, so popular accounts may not be filtered.');
    if (position === null) missing.push('No list positions recorded.');
    if (n < config.confidenceSessions) missing.push(`Only ${plural(n, 'observation set')}; ${config.confidenceSessions} or more give a steadier ranking.`);
    if (persistence === null) missing.push('All observations share one timestamp, so change over time cannot be measured.');

    scored.push({
      username,
      score,
      completeness,
      appearances,
      followerCount,
      firstSeenAt: new Date(sessions[first].at).toISOString(),
      lastSeenAt: new Date(sessions[last].at).toISOString(),
      explanation: {
        observed,
        inferred,
        missing,
        confidence,
        components: {
          frequency: round2(frequency),
          persistence: persistence === null ? null : round2(persistence),
          position: position === null ? null : round2(position),
          emergence: emergence === null ? null : round2(emergence),
        },
      },
    });
  }

  scored.sort((a, b) => b.score - a.score || b.appearances - a.appearances || a.username.localeCompare(b.username));
  const results = scored.slice(0, config.maxResults).map((c, i) => ({ ...c, rank: i + 1 }));
  if (scored.length > config.maxResults) notes.push(`${scored.length - config.maxResults} lower-ranked accounts were cut by the result limit.`);

  return { version: SCORING_VERSION, sessionCount: n, results, excluded, notes };
}
