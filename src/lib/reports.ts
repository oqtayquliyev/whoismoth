// Report repository and the access-controlled view returned to browsers.
//
// Access rules (enforced here, on the server):
//   * A report is only readable by the visitor whose cookie created it.
//   * Until a verified, non-refunded payment exists, rank 1 and ranks 4+ are
//     returned as { locked: true } with no username, score or explanation.
//   * Once a report has been analyzed while locked, the raw observation
//     usernames are no longer returned either, so they cannot reveal locked rows.
import { getDb, nowIso, type Db } from './db.ts';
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

export async function ensureVisitor(visitorHash: string): Promise<void> {
  const db = await getDb();
  await db.run('INSERT INTO visitors (id_hash, created_at) VALUES (?, ?) ON CONFLICT (id_hash) DO NOTHING', [visitorHash, nowIso()]);
}

export async function createReport(visitorHash: string, targetUsername: string, retentionDays: number, now = new Date()): Promise<string> {
  await ensureVisitor(visitorHash);
  const db = await getDb();
  const id = randomId(16);
  const created = nowIso(now);
  const expires = nowIso(new Date(now.getTime() + retentionDays * 86_400_000));
  await db.run(
    `INSERT INTO reports (id, target_username, status, created_at, updated_at, owner_visitor_hash, expires_at)
     VALUES (?, ?, 'collecting', ?, ?, ?, ?)`,
    [id, targetUsername, created, created, visitorHash, expires],
  );
  return id;
}

/** Returns the report only if `visitorHash` owns it. Unknown and foreign IDs look identical. */
export async function getOwnedReport(reportId: string, visitorHash: string | null): Promise<ReportRow | null> {
  if (!visitorHash || typeof reportId !== 'string' || !/^[A-Za-z0-9_-]{10,40}$/.test(reportId)) return null;
  const db = await getDb();
  const row = await db.get<ReportRow>('SELECT * FROM reports WHERE id = ? AND owner_visitor_hash = ? AND expires_at > ?', [
    reportId,
    visitorHash,
    nowIso(),
  ]);
  return row ?? null;
}

export async function getReportById(reportId: string): Promise<ReportRow | null> {
  const db = await getDb();
  return (await db.get<ReportRow>('SELECT * FROM reports WHERE id = ?', [reportId])) ?? null;
}

export async function batchCount(reportId: string): Promise<number> {
  const db = await getDb();
  const r = await db.get<{ n: number }>('SELECT COUNT(DISTINCT batch_id) AS n FROM observations WHERE report_id = ?', [reportId]);
  return Number(r?.n ?? 0);
}

async function refreshCounts(db: Db, reportId: string): Promise<void> {
  await db.run('UPDATE reports SET observation_count = (SELECT COUNT(*) FROM observations WHERE report_id = ?) WHERE id = ?', [reportId, reportId]);
}

export async function addObservationBatch(reportId: string, observations: Omit<ObservationInput, 'batchId'>[]): Promise<string> {
  const batchId = randomId(9);
  const created = nowIso();
  await (await getDb()).tx(async (db) => {
    for (const o of observations) {
      await db.run(
        `INSERT INTO observations
         (id, report_id, batch_id, observed_username, position, follower_count, observed_at, source_type, provenance, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'user_recorded', ?)
         ON CONFLICT (report_id, batch_id, observed_username) DO NOTHING`,
        [randomId(), reportId, batchId, o.username, o.position, o.followerCount, o.observedAt, o.sourceType, created],
      );
    }
    await refreshCounts(db, reportId);
    await db.run("UPDATE reports SET status = 'collecting', updated_at = ? WHERE id = ?", [created, reportId]);
  });
  return batchId;
}

export async function deleteObservationBatch(reportId: string, batchId: string): Promise<boolean> {
  return (await getDb()).tx(async (db) => {
    const n = await db.run('DELETE FROM observations WHERE report_id = ? AND batch_id = ?', [reportId, batchId]);
    if (n === 0) return false;
    await refreshCounts(db, reportId);
    await db.run("UPDATE reports SET status = 'collecting', updated_at = ? WHERE id = ?", [nowIso(), reportId]);
    return true;
  });
}

async function loadObservations(db: Db, reportId: string): Promise<ObservationRow[]> {
  return db.all<ObservationRow>(
    `SELECT batch_id, observed_username, position, follower_count, observed_at, source_type
     FROM observations WHERE report_id = ? ORDER BY observed_at, batch_id, position`,
    [reportId],
  );
}

export type AnalyzeOutcome = { ok: true; resultCount: number } | { ok: false; code: 'no_observations' | 'scoring_failed' };

export async function analyzeReport(reportId: string, settings: Settings): Promise<AnalyzeOutcome> {
  const root = await getDb();
  const rows = await loadObservations(root, reportId);
  if (rows.length === 0) return { ok: false, code: 'no_observations' };
  try {
    const output = scoreObservations(
      rows.map((r) => ({
        batchId: r.batch_id,
        username: r.observed_username,
        position: r.position === null ? null : Number(r.position),
        followerCount: r.follower_count === null ? null : Number(r.follower_count),
        observedAt: r.observed_at,
        sourceType: r.source_type,
      })),
      settings,
    );
    const at = nowIso();
    await root.tx(async (db) => {
      await db.run('DELETE FROM report_results WHERE report_id = ?', [reportId]);
      for (const r of output.results) {
        await db.run(
          `INSERT INTO report_results
           (id, report_id, candidate_username, score, explanation_json, rank, completeness, follower_count, appearances, first_seen_at, last_seen_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [randomId(), reportId, r.username, r.score, JSON.stringify(r.explanation), r.rank, r.completeness, r.followerCount, r.appearances, r.firstSeenAt, r.lastSeenAt],
        );
      }
      await db.run(
        `UPDATE reports SET status = 'complete', analyzed_at = ?, updated_at = ?, scoring_version = ?, result_count = ?,
         session_count = ?, excluded_count = ?, analysis_notes_json = ?, failure_code = NULL WHERE id = ?`,
        [at, at, output.version, output.results.length, output.sessionCount, output.excluded.length, JSON.stringify(output.notes), reportId],
      );
    });
    return { ok: true, resultCount: output.results.length };
  } catch {
    await root.run("UPDATE reports SET status = 'failed', failure_code = 'scoring_failed', updated_at = ?, scoring_version = ? WHERE id = ?", [
      nowIso(),
      SCORING_VERSION,
      reportId,
    ]);
    return { ok: false, code: 'scoring_failed' };
  }
}

/** Effective purchase status; a pending checkout that was abandoned falls back to free. */
export async function effectivePurchaseStatus(report: ReportRow, now = new Date()): Promise<PurchaseStatus> {
  if (report.purchase_status !== 'pending') return report.purchase_status;
  const db = await getDb();
  const live = await db.get("SELECT 1 AS ok FROM purchase_intents WHERE report_id = ? AND status = 'pending' AND expires_at > ? LIMIT 1", [
    report.id,
    nowIso(now),
  ]);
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

const numOrNull = (v: unknown) => (v === null || v === undefined ? null : Number(v));

export async function buildReportView(report: ReportRow, now = new Date()): Promise<ReportView> {
  const purchaseStatus = await effectivePurchaseStatus(report, now);
  const unlocked = purchaseStatus === 'paid';
  const db = await getDb();

  const resultRows =
    report.status === 'complete' ? await db.all<ResultRow>('SELECT * FROM report_results WHERE report_id = ? ORDER BY rank', [report.id]) : [];

  const results: ResultView[] = resultRows.map((r) => {
    const rank = Number(r.rank);
    if (!unlocked && !FREE_VISIBLE_RANKS.has(rank)) {
      return { rank, locked: true, illustration: rank % 2 === 1 ? 'a' : 'b' };
    }
    return {
      rank,
      locked: false,
      username: r.candidate_username,
      score: Number(r.score),
      followerCount: numOrNull(r.follower_count),
      appearances: Number(r.appearances),
      firstSeenAt: r.first_seen_at,
      lastSeenAt: r.last_seen_at,
      completeness: Number(r.completeness),
      explanation: JSON.parse(r.explanation_json) as ScoreExplanation,
    };
  });

  const withhold = !unlocked && report.analyzed_at !== null;
  const obs = await loadObservations(db, report.id);
  const byBatch = new Map<string, BatchView>();
  for (const o of obs) {
    let b = byBatch.get(o.batch_id);
    if (!b) {
      b = { id: o.batch_id, observedAt: o.observed_at, sourceType: o.source_type, count: 0, entries: withhold ? null : [] };
      byBatch.set(o.batch_id, b);
    }
    b.count += 1;
    b.entries?.push({ username: o.observed_username, position: numOrNull(o.position), followerCount: numOrNull(o.follower_count) });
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
    observationCount: Number(report.observation_count),
    sessionCount: Number(report.session_count),
    excludedCount: Number(report.excluded_count),
    notes,
    purchaseStatus,
    unlocked,
    results,
    totalResults: report.status === 'complete' ? Number(report.result_count) : 0,
    lockedCount: results.filter((r) => r.locked).length,
    batches: [...byBatch.values()],
    observationsWithheld: withhold,
  };
}

export async function deleteReport(reportId: string): Promise<boolean> {
  const db = await getDb();
  return (await db.run('DELETE FROM reports WHERE id = ?', [reportId])) > 0;
}
