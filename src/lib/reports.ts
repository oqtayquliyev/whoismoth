// Report repository and the access-controlled view returned to browsers.
//
// Access rules (enforced here, on the server):
//   * A report is only readable by the visitor whose cookie created it.
//   * Until a verified, non-refunded payment exists, rank 1 and ranks 4+ are
//     returned as { locked: true } with no username, score or explanation.
//   * Once a report has been analyzed while locked, the raw observation
//     usernames are no longer returned either, so they cannot reveal locked rows.
import { getDb, nowIso, transaction } from './db.ts';
import { randomId } from './crypto.ts';
import { scoreObservations, SCORING_VERSION, type ObservationInput, type ScoreExplanation, type SourceType } from './scoring/engine.ts';
import type { Settings } from './settings.ts';

export const FREE_VISIBLE_RANKS = new Set([2, 3]);
export const MAX_BATCHES_PER_REPORT = 20;

export type ReportStatus = 'collecting' | 'complete' | 'failed';
export type PurchaseStatus = 'free' | 'pending' | 'paid' | 'refunded';

export interface ReportRow {
  id: string;
  target_username: string;
  status: ReportStatus;
  created_at: string;
  updated_at: string;
  analyzed_at: string | null;
  scoring_version: string | null;
  observation_count: number;
  result_count: number;
  session_count: number;
  excluded_count: number;
  analysis_notes_json: string;
  owner_visitor_hash: string;
  purchase_status: PurchaseStatus;
  failure_code: string | null;
  expires_at: string;
}

interface ObservationRow {
  batch_id: string;
  observed_username: string;
  position: number | null;
  follower_count: number | null;
  observed_at: string;
  source_type: SourceType;
}

interface ResultRow {
  candidate_username: string;
  score: number;
  explanation_json: string;
  rank: number;
  completeness: number;
  follower_count: number | null;
  appearances: number;
  first_seen_at: string;
  last_seen_at: string;
}

export function ensureVisitor(visitorHash: string): void {
  getDb().prepare('INSERT OR IGNORE INTO visitors (id_hash, created_at) VALUES (?, ?)').run(visitorHash, nowIso());
}

export function createReport(visitorHash: string, targetUsername: string, retentionDays: number, now = new Date()): string {
  ensureVisitor(visitorHash);
  const id = randomId(16);
  const created = nowIso(now);
  const expires = nowIso(new Date(now.getTime() + retentionDays * 86_400_000));
  getDb()
    .prepare(
      `INSERT INTO reports (id, target_username, status, created_at, updated_at, owner_visitor_hash, expires_at)
       VALUES (?, ?, 'collecting', ?, ?, ?, ?)`,
    )
    .run(id, targetUsername, created, created, visitorHash, expires);
  return id;
}

/** Returns the report only if `visitorHash` owns it. Unknown and foreign IDs look identical. */
export function getOwnedReport(reportId: string, visitorHash: string | null): ReportRow | null {
  if (!visitorHash || typeof reportId !== 'string' || !/^[A-Za-z0-9_-]{10,40}$/.test(reportId)) return null;
  const row = getDb()
    .prepare('SELECT * FROM reports WHERE id = ? AND owner_visitor_hash = ? AND expires_at > ?')
    .get(reportId, visitorHash, nowIso()) as ReportRow | undefined;
  return row ?? null;
}

export function getReportById(reportId: string): ReportRow | null {
  return (getDb().prepare('SELECT * FROM reports WHERE id = ?').get(reportId) as ReportRow | undefined) ?? null;
}

export function batchCount(reportId: string): number {
  const r = getDb().prepare('SELECT COUNT(DISTINCT batch_id) AS n FROM observations WHERE report_id = ?').get(reportId) as { n: number };
  return r.n;
}

export function addObservationBatch(reportId: string, observations: Omit<ObservationInput, 'batchId'>[]): string {
  const db = getDb();
  const batchId = randomId(9);
  const created = nowIso();
  transaction(db, () => {
    const insert = db.prepare(
      `INSERT OR IGNORE INTO observations
       (id, report_id, batch_id, observed_username, position, follower_count, observed_at, source_type, provenance, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'user_recorded', ?)`,
    );
    for (const o of observations) {
      insert.run(randomId(), reportId, batchId, o.username, o.position, o.followerCount, o.observedAt, o.sourceType, created);
    }
    refreshCounts(reportId);
    db.prepare("UPDATE reports SET status = 'collecting', updated_at = ? WHERE id = ?").run(created, reportId);
  });
  return batchId;
}

export function deleteObservationBatch(reportId: string, batchId: string): boolean {
  const db = getDb();
  return transaction(db, () => {
    const res = db.prepare('DELETE FROM observations WHERE report_id = ? AND batch_id = ?').run(reportId, batchId);
    if (Number(res.changes) === 0) return false;
    refreshCounts(reportId);
    db.prepare("UPDATE reports SET status = 'collecting', updated_at = ? WHERE id = ?").run(nowIso(), reportId);
    return true;
  });
}

function refreshCounts(reportId: string): void {
  getDb()
    .prepare('UPDATE reports SET observation_count = (SELECT COUNT(*) FROM observations WHERE report_id = ?) WHERE id = ?')
    .run(reportId, reportId);
}

function loadObservations(reportId: string): ObservationRow[] {
  return getDb()
    .prepare(
      `SELECT batch_id, observed_username, position, follower_count, observed_at, source_type
       FROM observations WHERE report_id = ? ORDER BY observed_at, batch_id, position`,
    )
    .all(reportId) as unknown as ObservationRow[];
}

export type AnalyzeOutcome = { ok: true; resultCount: number } | { ok: false; code: 'no_observations' | 'scoring_failed' };

export function analyzeReport(reportId: string, settings: Settings): AnalyzeOutcome {
  const db = getDb();
  const rows = loadObservations(reportId);
  if (rows.length === 0) return { ok: false, code: 'no_observations' };
  try {
    const output = scoreObservations(
      rows.map((r) => ({
        batchId: r.batch_id,
        username: r.observed_username,
        position: r.position,
        followerCount: r.follower_count,
        observedAt: r.observed_at,
        sourceType: r.source_type,
      })),
      settings,
    );
    const at = nowIso();
    transaction(db, () => {
      db.prepare('DELETE FROM report_results WHERE report_id = ?').run(reportId);
      const insert = db.prepare(
        `INSERT INTO report_results
         (id, report_id, candidate_username, score, explanation_json, rank, completeness, follower_count, appearances, first_seen_at, last_seen_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      );
      for (const r of output.results) {
        insert.run(randomId(), reportId, r.username, r.score, JSON.stringify(r.explanation), r.rank, r.completeness, r.followerCount, r.appearances, r.firstSeenAt, r.lastSeenAt);
      }
      db.prepare(
        `UPDATE reports SET status = 'complete', analyzed_at = ?, updated_at = ?, scoring_version = ?, result_count = ?,
         session_count = ?, excluded_count = ?, analysis_notes_json = ?, failure_code = NULL WHERE id = ?`,
      ).run(at, at, output.version, output.results.length, output.sessionCount, output.excluded.length, JSON.stringify(output.notes), reportId);
    });
    return { ok: true, resultCount: output.results.length };
  } catch {
    db.prepare("UPDATE reports SET status = 'failed', failure_code = 'scoring_failed', updated_at = ?, scoring_version = ? WHERE id = ?").run(
      nowIso(),
      SCORING_VERSION,
      reportId,
    );
    return { ok: false, code: 'scoring_failed' };
  }
}

/** Effective purchase status; a pending checkout that was abandoned falls back to free. */
export function effectivePurchaseStatus(report: ReportRow, now = new Date()): PurchaseStatus {
  if (report.purchase_status !== 'pending') return report.purchase_status;
  const live = getDb()
    .prepare("SELECT 1 FROM purchase_intents WHERE report_id = ? AND status = 'pending' AND expires_at > ? LIMIT 1")
    .get(report.id, nowIso(now));
  return live ? 'pending' : 'free';
}

// ---------- The browser-facing view ----------

export interface UnlockedResultView {
  rank: number;
  locked: false;
  username: string;
  score: number;
  followerCount: number | null;
  appearances: number;
  firstSeenAt: string;
  lastSeenAt: string;
  completeness: number;
  explanation: ScoreExplanation;
}
export interface LockedResultView {
  rank: number;
  locked: true;
  illustration: 'a' | 'b'; // which synthetic illustration to show; unrelated to the real account
}
export type ResultView = UnlockedResultView | LockedResultView;

export interface BatchView {
  id: string;
  observedAt: string;
  sourceType: SourceType;
  count: number;
  entries: { username: string; position: number | null; followerCount: number | null }[] | null; // null = withheld
}

export interface ReportView {
  id: string;
  targetUsername: string;
  status: ReportStatus;
  createdAt: string;
  analyzedAt: string | null;
  expiresAt: string;
  scoringVersion: string | null;
  observationCount: number;
  sessionCount: number;
  excludedCount: number;
  notes: string[];
  purchaseStatus: PurchaseStatus;
  unlocked: boolean;
  results: ResultView[];
  totalResults: number;
  lockedCount: number;
  batches: BatchView[];
  observationsWithheld: boolean;
}

export function buildReportView(report: ReportRow, now = new Date()): ReportView {
  const purchaseStatus = effectivePurchaseStatus(report, now);
  const unlocked = purchaseStatus === 'paid';
  const db = getDb();

  const resultRows = report.status === 'complete'
    ? (db.prepare('SELECT * FROM report_results WHERE report_id = ? ORDER BY rank').all(report.id) as unknown as ResultRow[])
    : [];

  const results: ResultView[] = resultRows.map((r) => {
    if (!unlocked && !FREE_VISIBLE_RANKS.has(r.rank)) {
      return { rank: r.rank, locked: true, illustration: r.rank % 2 === 1 ? 'a' : 'b' };
    }
    return {
      rank: r.rank,
      locked: false,
      username: r.candidate_username,
      score: r.score,
      followerCount: r.follower_count,
      appearances: r.appearances,
      firstSeenAt: r.first_seen_at,
      lastSeenAt: r.last_seen_at,
      completeness: r.completeness,
      explanation: JSON.parse(r.explanation_json) as ScoreExplanation,
    };
  });

  const withhold = !unlocked && report.analyzed_at !== null;
  const obs = loadObservations(report.id);
  const byBatch = new Map<string, BatchView>();
  for (const o of obs) {
    let b = byBatch.get(o.batch_id);
    if (!b) {
      b = { id: o.batch_id, observedAt: o.observed_at, sourceType: o.source_type, count: 0, entries: withhold ? null : [] };
      byBatch.set(o.batch_id, b);
    }
    b.count += 1;
    b.entries?.push({ username: o.observed_username, position: o.position, followerCount: o.follower_count });
  }

  let notes: string[] = [];
  try {
    notes = JSON.parse(report.analysis_notes_json);
  } catch {
    notes = [];
  }

  return {
    id: report.id,
    targetUsername: report.target_username,
    status: report.status,
    createdAt: report.created_at,
    analyzedAt: report.analyzed_at,
    expiresAt: report.expires_at,
    scoringVersion: report.scoring_version,
    observationCount: report.observation_count,
    sessionCount: report.session_count,
    excludedCount: report.excluded_count,
    notes,
    purchaseStatus,
    unlocked,
    results,
    totalResults: report.status === 'complete' ? report.result_count : 0,
    lockedCount: results.filter((r) => r.locked).length,
    batches: [...byBatch.values()],
    observationsWithheld: withhold,
  };
}

export function deleteReport(reportId: string): boolean {
  const res = getDb().prepare('DELETE FROM reports WHERE id = ?').run(reportId);
  return Number(res.changes) > 0;
}
