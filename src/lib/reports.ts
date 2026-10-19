// Report repository and the access-controlled view returned to browsers.
//
// Access rules (enforced here, on the server):
//   * A report is only readable by the visitor whose cookie created it.
//   * Until a verified, non-refunded payment exists, rank 1 and ranks 4+ are
//     returned as { locked: true } with no username, score or evidence.
//   * Once the analysis is finished while locked, capture contents, diffs and
//     report sections are returned without usernames (counts only, plus the
//     free ranks), so they cannot reveal the locked rows.
// Snapshots are never edited in place: corrections add a new version.
import { getDb, nowIso, type Db } from './db.ts';
import { randomId, sha256 } from './crypto.ts';
import {
  scoreEvidence,
  SCORING_VERSION,
  type AccountEvidence,
  type AccountMeta,
  type CaptureInput,
  type Coverage,
  type SourceType,
} from './scoring/engine.ts';
import type { Settings } from './settings.ts';
import type { CaptureMethod, ValidSnapshot } from './providers/types.ts';
import type { TargetProfileInput } from './providers/manual.ts';
import { fetchOfficialProfile } from './providers/businessDiscovery.ts';
import { instagramMetadataConfigured, type AppEnv } from './env.ts';

export const FREE_VISIBLE_RANKS = new Set([2, 3]);
export const MAX_CAPTURES_PER_REPORT = 20;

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
  session_count: number; // number of current captures
  excluded_count: number;
  analysis_notes_json: string;
  owner_visitor_hash: string;
  purchase_status: PurchaseStatus;
  failure_code: string | null;
  expires_at: string;
}

interface SnapshotRow {
  id: string;
  session_id: string;
  capture_number: number;
  version: number;
  status: 'current' | 'superseded' | 'removed';
  captured_at: string;
  source_type: SourceType;
  capture_method: CaptureMethod | 'legacy_import';
  entry_hash: string;
  quality_notes_json: string;
}

const META_FIELDS = ['display_name', 'bio', 'follower_count', 'following_count', 'post_count', 'is_verified', 'is_private'] as const;
type MetaField = (typeof META_FIELDS)[number];

// ---------- Basics ----------

export async function ensureVisitor(visitorHash: string): Promise<void> {
  const db = await getDb();
  await db.run('INSERT INTO visitors (id_hash, created_at) VALUES (?, ?) ON CONFLICT (id_hash) DO NOTHING', [visitorHash, nowIso()]);
}

export async function createReport(visitorHash: string, targetUsername: string, retentionDays: number, now = new Date(), targetCaptures = 5): Promise<string> {
  await ensureVisitor(visitorHash);
  const id = randomId(16);
  const created = nowIso(now);
  const expires = nowIso(new Date(now.getTime() + retentionDays * 86_400_000));
  await (await getDb()).tx(async (db) => {
    await db.run(
      `INSERT INTO reports (id, target_username, status, created_at, updated_at, owner_visitor_hash, expires_at)
       VALUES (?, ?, 'collecting', ?, ?, ?, ?)`,
      [id, targetUsername, created, created, visitorHash, expires],
    );
    await db.run('INSERT INTO report_accounts (id, report_id, username, is_target) VALUES (?, ?, ?, 1)', [randomId(), id, targetUsername]);
    await db.run("INSERT INTO observation_sessions (id, report_id, started_at, target_captures, status) VALUES (?, ?, ?, ?, 'open')", [
      randomId(),
      id,
      created,
      targetCaptures,
    ]);
  });
  return id;
}

/** Returns the report only if `visitorHash` owns it. Unknown and foreign IDs look identical. */
export async function getOwnedReport(reportId: string, visitorHash: string | null): Promise<ReportRow | null> {
  if (!visitorHash || typeof reportId !== 'string' || !/^[A-Za-z0-9_-]{10,40}$/.test(reportId)) return null;
  const db = await getDb();
  const row = await db.get<ReportRow>('SELECT * FROM reports WHERE id = ? AND owner_visitor_hash = ? AND expires_at > ?', [reportId, visitorHash, nowIso()]);
  return row ?? null;
}

export async function getReportById(reportId: string): Promise<ReportRow | null> {
  const db = await getDb();
  return (await db.get<ReportRow>('SELECT * FROM reports WHERE id = ?', [reportId])) ?? null;
}

export async function deleteReport(reportId: string): Promise<boolean> {
  const db = await getDb();
  return (await db.run('DELETE FROM reports WHERE id = ?', [reportId])) > 0;
}

async function currentSession(db: Db, reportId: string, targetCaptures: number): Promise<{ id: string; target_captures: number; status: string }> {
  const s = await db.get<{ id: string; target_captures: number; status: string }>(
    'SELECT id, target_captures, status FROM observation_sessions WHERE report_id = ? ORDER BY started_at DESC LIMIT 1',
    [reportId],
  );
  if (s) return { ...s, target_captures: Number(s.target_captures) };
  const id = randomId();
  await db.run("INSERT INTO observation_sessions (id, report_id, started_at, target_captures, status) VALUES (?, ?, ?, ?, 'open')", [id, reportId, nowIso(), targetCaptures]);
  return { id, target_captures: targetCaptures, status: 'open' };
}

async function accountId(db: Db, reportId: string, username: string, isTarget = false): Promise<string> {
  await db.run('INSERT INTO report_accounts (id, report_id, username, is_target) VALUES (?, ?, ?, ?) ON CONFLICT (report_id, username) DO NOTHING', [
    randomId(),
    reportId,
    username,
    isTarget ? 1 : 0,
  ]);
  const row = await db.get<{ id: string }>('SELECT id FROM report_accounts WHERE report_id = ? AND username = ?', [reportId, username]);
  return row!.id;
}

async function setMeta(db: Db, reportId: string, accId: string, field: MetaField, value: string | null, at: string): Promise<void> {
  if (value === null) {
    await db.run('DELETE FROM account_metadata WHERE account_id = ? AND field = ?', [accId, field]);
    return;
  }
  await db.run(
    `INSERT INTO account_metadata (account_id, report_id, field, value, source, recorded_at) VALUES (?, ?, ?, ?, 'user_entered', ?)
     ON CONFLICT (account_id, field) DO UPDATE SET value = excluded.value, source = excluded.source, recorded_at = excluded.recorded_at`,
    [accId, reportId, field, value, at],
  );
}

const hashEntries = (usernames: string[]) => sha256(usernames.join('\n'));

// ---------- Captures ----------

export type AddSnapshotOutcome =
  | { ok: true; snapshotId: string; captureNumber: number; replayed: boolean }
  | { ok: false; code: 'duplicate_snapshot'; matchesCapture: number }
  | { ok: false; code: 'too_many_captures' };

async function writeSnapshot(db: Db, reportId: string, sessionId: string, captureNumber: number, version: number, snap: ValidSnapshot, clientKey: string | null): Promise<string> {
  const id = randomId();
  const at = nowIso();
  await db.run(
    `INSERT INTO snapshots (id, report_id, session_id, capture_number, version, status, captured_at, source_type, capture_method, entry_hash, client_key, quality_notes_json, created_at)
     VALUES (?, ?, ?, ?, ?, 'current', ?, ?, ?, ?, ?, ?, ?)`,
    [id, reportId, sessionId, captureNumber, version, snap.capturedAt, snap.sourceType, snap.method, hashEntries(snap.entries.map((e) => e.username)), clientKey, JSON.stringify(snap.qualityNotes), at],
  );
  for (const e of snap.entries) {
    const acc = await accountId(db, reportId, e.username);
    await db.run('INSERT INTO snapshot_accounts (snapshot_id, account_id, position) VALUES (?, ?, ?)', [id, acc, e.position]);
    if (e.displayName !== null) await setMeta(db, reportId, acc, 'display_name', e.displayName, at);
    if (e.followerCount !== null) await setMeta(db, reportId, acc, 'follower_count', String(e.followerCount), at);
    if (e.followingCount !== null) await setMeta(db, reportId, acc, 'following_count', String(e.followingCount), at);
    if (e.postCount !== null) await setMeta(db, reportId, acc, 'post_count', String(e.postCount), at);
  }
  return id;
}

async function refreshCounts(db: Db, reportId: string): Promise<void> {
  const c = await db.get<{ captures: number; entries: number }>(
    `SELECT COUNT(DISTINCT s.id) AS captures, COUNT(sa.account_id) AS entries
     FROM snapshots s LEFT JOIN snapshot_accounts sa ON sa.snapshot_id = s.id
     WHERE s.report_id = ? AND s.status = 'current'`,
    [reportId],
  );
  await db.run('UPDATE reports SET session_count = ?, observation_count = ?, updated_at = ? WHERE id = ?', [Number(c?.captures ?? 0), Number(c?.entries ?? 0), nowIso(), reportId]);
}

export async function addSnapshot(
  reportId: string,
  snap: ValidSnapshot,
  opts: { clientKey?: string | null; confirmDuplicate?: boolean; settings: Settings },
): Promise<AddSnapshotOutcome> {
  const clientKey = opts.clientKey && /^[A-Za-z0-9_-]{8,64}$/.test(opts.clientKey) ? opts.clientKey : null;
  const result = await (await getDb()).tx(async (db): Promise<AddSnapshotOutcome> => {
    if (clientKey) {
      const replay = await db.get<{ id: string; capture_number: number }>('SELECT id, capture_number FROM snapshots WHERE report_id = ? AND client_key = ?', [reportId, clientKey]);
      if (replay) return { ok: true, snapshotId: replay.id, captureNumber: Number(replay.capture_number), replayed: true };
    }
    const session = await currentSession(db, reportId, opts.settings.targetCaptures);
    const count = await db.get<{ n: number; max: number | null }>("SELECT COUNT(*) AS n, MAX(capture_number) AS max FROM snapshots WHERE session_id = ? AND status = 'current'", [session.id]);
    if (Number(count?.n ?? 0) >= MAX_CAPTURES_PER_REPORT) return { ok: false, code: 'too_many_captures' };

    const latest = await db.get<{ entry_hash: string; capture_number: number }>(
      "SELECT entry_hash, capture_number FROM snapshots WHERE session_id = ? AND status = 'current' ORDER BY capture_number DESC LIMIT 1",
      [session.id],
    );
    if (latest && latest.entry_hash === hashEntries(snap.entries.map((e) => e.username)) && !opts.confirmDuplicate) {
      return { ok: false, code: 'duplicate_snapshot', matchesCapture: Number(latest.capture_number) };
    }
    const maxAny = await db.get<{ max: number | null }>('SELECT MAX(capture_number) AS max FROM snapshots WHERE session_id = ?', [session.id]);
    const number = Number(maxAny?.max ?? 0) + 1;
    const id = await writeSnapshot(db, reportId, session.id, number, 1, snap, clientKey);
    if (session.status === 'finished') await db.run("UPDATE observation_sessions SET status = 'open', finished_at = NULL WHERE id = ?", [session.id]);
    await refreshCounts(db, reportId);
    return { ok: true, snapshotId: id, captureNumber: number, replayed: false };
  });
  if (result.ok && !result.replayed) await rescoreIfFinished(reportId, opts.settings);
  return result;
}

/** Corrects a capture by writing a new version; the previous version is kept as superseded. */
export async function reviseSnapshot(reportId: string, snapshotId: string, snap: ValidSnapshot, settings: Settings): Promise<{ ok: boolean; snapshotId?: string }> {
  const out = await (await getDb()).tx(async (db) => {
    const old = await db.get<SnapshotRow>("SELECT * FROM snapshots WHERE id = ? AND report_id = ? AND status = 'current'", [snapshotId, reportId]);
    if (!old) return { ok: false };
    const ver = await db.get<{ v: number }>('SELECT MAX(version) AS v FROM snapshots WHERE session_id = ? AND capture_number = ?', [old.session_id, old.capture_number]);
    await db.run("UPDATE snapshots SET status = 'superseded' WHERE id = ?", [old.id]);
    const notes = [...snap.qualityNotes, `Corrected version ${Number(ver?.v ?? 1) + 1} of this capture.`];
    const id = await writeSnapshot(db, reportId, old.session_id, Number(old.capture_number), Number(ver?.v ?? 1) + 1, { ...snap, qualityNotes: notes }, null);
    await refreshCounts(db, reportId);
    return { ok: true, snapshotId: id };
  });
  if (out.ok) await rescoreIfFinished(reportId, settings);
  return out;
}

export async function removeSnapshot(reportId: string, snapshotId: string, settings: Settings): Promise<boolean> {
  const ok = await (await getDb()).tx(async (db) => {
    const n = await db.run("UPDATE snapshots SET status = 'removed' WHERE id = ? AND report_id = ? AND status = 'current'", [snapshotId, reportId]);
    if (n === 0) return false;
    await refreshCounts(db, reportId);
    return true;
  });
  if (ok) await rescoreIfFinished(reportId, settings);
  return ok;
}

export async function saveTargetProfile(reportId: string, input: TargetProfileInput): Promise<void> {
  await (await getDb()).tx(async (db) => {
    const report = await db.get<{ target_username: string }>('SELECT target_username FROM reports WHERE id = ?', [reportId]);
    if (!report) return;
    const acc = await accountId(db, reportId, report.target_username, true);
    const at = nowIso();
    const asText = (v: number | boolean | string | null) => (v === null ? null : String(v));
    await setMeta(db, reportId, acc, 'display_name', input.displayName, at);
    await setMeta(db, reportId, acc, 'bio', input.bio, at);
    await setMeta(db, reportId, acc, 'follower_count', asText(input.followerCount), at);
    await setMeta(db, reportId, acc, 'following_count', asText(input.followingCount), at);
    await setMeta(db, reportId, acc, 'post_count', asText(input.postCount), at);
    await setMeta(db, reportId, acc, 'is_verified', asText(input.isVerified), at);
    await setMeta(db, reportId, acc, 'is_private', asText(input.isPrivate), at);
    await db.run('UPDATE reports SET updated_at = ? WHERE id = ?', [at, reportId]);
  });
}

// ---------- Loading and scoring ----------

interface LoadedCapture extends CaptureInput {
  version: number;
  sourceType: SourceType;
  method: string;
  qualityNotes: string[];
}

async function loadCaptures(db: Db, reportId: string): Promise<LoadedCapture[]> {
  const snaps = await db.all<SnapshotRow>("SELECT * FROM snapshots WHERE report_id = ? AND status = 'current' ORDER BY capture_number", [reportId]);
  const rows = await db.all<{ snapshot_id: string; username: string; position: number }>(
    `SELECT sa.snapshot_id, ra.username, sa.position FROM snapshot_accounts sa
     JOIN snapshots s ON s.id = sa.snapshot_id JOIN report_accounts ra ON ra.id = sa.account_id
     WHERE s.report_id = ? AND s.status = 'current' ORDER BY sa.snapshot_id, sa.position`,
    [reportId],
  );
  const bySnap = new Map<string, string[]>();
  for (const r of rows) {
    const list = bySnap.get(r.snapshot_id) ?? [];
    list.push(r.username);
    bySnap.set(r.snapshot_id, list);
  }
  return snaps.map((s) => ({
    id: s.id,
    number: Number(s.capture_number),
    version: Number(s.version),
    capturedAt: s.captured_at,
    sourceType: s.source_type,
    method: s.capture_method,
    qualityNotes: safeJson<string[]>(s.quality_notes_json, []),
    usernames: bySnap.get(s.id) ?? [],
  }));
}

interface MetaValue {
  value: string;
  source: string;
  recordedAt: string;
}

async function loadMeta(db: Db, reportId: string): Promise<Map<string, Partial<Record<MetaField, MetaValue>>>> {
  const rows = await db.all<{ username: string; field: MetaField; value: string; source: string; recorded_at: string }>(
    `SELECT ra.username, m.field, m.value, m.source, m.recorded_at FROM account_metadata m
     JOIN report_accounts ra ON ra.id = m.account_id WHERE m.report_id = ?`,
    [reportId],
  );
  const map = new Map<string, Partial<Record<MetaField, MetaValue>>>();
  for (const r of rows) {
    const m = map.get(r.username) ?? {};
    m[r.field] = { value: r.value, source: r.source, recordedAt: r.recorded_at };
    map.set(r.username, m);
  }
  return map;
}

const numMeta = (m: Partial<Record<MetaField, MetaValue>> | undefined, f: MetaField) => (m?.[f] ? Number(m[f]!.value) : null);

function toAccountMeta(meta: Map<string, Partial<Record<MetaField, MetaValue>>>): Map<string, AccountMeta> {
  const out = new Map<string, AccountMeta>();
  for (const [u, m] of meta) {
    out.set(u, {
      displayName: m.display_name?.value ?? null,
      followerCount: numMeta(m, 'follower_count'),
      followingCount: numMeta(m, 'following_count'),
      postCount: numMeta(m, 'post_count'),
    });
  }
  return out;
}

function scoringConfig(settings: Settings, targetCaptures: number) {
  return {
    weights: settings.weights,
    minAppearances: settings.minAppearances,
    maxResults: settings.maxResults,
    targetCaptures,
    celebrityFollowerThreshold: settings.celebrityFollowerThreshold,
  };
}

export type FinishOutcome = { ok: true; resultCount: number } | { ok: false; code: 'not_enough_captures'; needed: number } | { ok: false; code: 'scoring_failed' };

async function persistResults(reportId: string, settings: Settings): Promise<{ ok: true; resultCount: number } | { ok: false }> {
  const root = await getDb();
  try {
    const session = await currentSession(root, reportId, settings.targetCaptures);
    const captures = await loadCaptures(root, reportId);
    const meta = await loadMeta(root, reportId);
    const out = scoreEvidence(captures, toAccountMeta(meta), scoringConfig(settings, session.target_captures));
    const at = nowIso();
    await root.tx(async (db) => {
      await db.run('DELETE FROM report_results WHERE report_id = ?', [reportId]);
      for (const r of out.results) {
        const { username, rank, score, completeness, appearances, firstSeenAt, lastSeenAt, ...evidence } = r;
        await db.run(
          `INSERT INTO report_results (id, report_id, candidate_username, score, explanation_json, rank, completeness, follower_count, appearances, first_seen_at, last_seen_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [randomId(), reportId, username, score, JSON.stringify(evidence), rank, completeness, numMeta(meta.get(username), 'follower_count'), appearances, firstSeenAt, lastSeenAt],
        );
      }
      await db.run(
        `UPDATE reports SET status = 'complete', analyzed_at = COALESCE(analyzed_at, ?), updated_at = ?, scoring_version = ?, result_count = ?,
         excluded_count = ?, analysis_notes_json = ?, failure_code = NULL WHERE id = ?`,
        [at, at, out.version, out.results.length, out.excluded.length, JSON.stringify(out.notes), reportId],
      );
      await db.run("UPDATE observation_sessions SET status = 'finished', finished_at = ? WHERE id = ?", [at, session.id]);
    });
    return { ok: true, resultCount: out.results.length };
  } catch {
    await root.run("UPDATE reports SET status = 'failed', failure_code = 'scoring_failed', updated_at = ?, scoring_version = ? WHERE id = ?", [nowIso(), SCORING_VERSION, reportId]);
    return { ok: false };
  }
}

export async function finishAnalysis(reportId: string, settings: Settings): Promise<FinishOutcome> {
  const db = await getDb();
  const c = await db.get<{ n: number }>("SELECT COUNT(*) AS n FROM snapshots WHERE report_id = ? AND status = 'current'", [reportId]);
  const have = Number(c?.n ?? 0);
  if (have < settings.minCapturesToFinish) return { ok: false, code: 'not_enough_captures', needed: settings.minCapturesToFinish - have };
  const r = await persistResults(reportId, settings);
  return r.ok ? r : { ok: false, code: 'scoring_failed' };
}

/** Keeps a finished report's ranking in step with its captures. */
async function rescoreIfFinished(reportId: string, settings: Settings): Promise<void> {
  const report = await getReportById(reportId);
  if (report && report.status === 'complete') await persistResults(reportId, settings);
}

/** Effective purchase status; a pending checkout that was abandoned falls back to free. */
export async function effectivePurchaseStatus(report: ReportRow, now = new Date()): Promise<PurchaseStatus> {
  if (report.purchase_status !== 'pending') return report.purchase_status;
  const db = await getDb();
  const live = await db.get("SELECT 1 AS ok FROM purchase_intents WHERE report_id = ? AND status = 'pending' AND expires_at > ? LIMIT 1", [report.id, nowIso(now)]);
  return live ? 'pending' : 'free';
}

// ---------- The browser-facing view ----------

export interface Sourced<T> {
  value: T;
  source: string;
  recordedAt: string;
}

export interface TargetProfileView {
  username: string;
  instagramUrl: string;
  photo: string | null; // official Business Discovery URL when configured; otherwise null (see docs/FEASIBILITY.md)
  metadataSource: 'instagram_business_discovery' | 'user_entered' | null;
  displayName: Sourced<string> | null;
  bio: Sourced<string> | null;
  followerCount: Sourced<number> | null;
  followingCount: Sourced<number> | null;
  postCount: Sourced<number> | null;
  isVerified: Sourced<boolean> | null;
  isPrivate: Sourced<boolean> | null;
}

export interface AccountMetaView {
  displayName: string | null;
  followerCount: number | null;
  followingCount: number | null;
  postCount: number | null;
  recordedAt: string | null;
}

export interface UnlockedResultView extends Omit<AccountEvidence, 'username'> {
  locked: false;
  username: string;
  meta: AccountMetaView;
}
export interface LockedResultView {
  rank: number;
  locked: true;
  illustration: 'a' | 'b'; // a synthetic illustration, unrelated to the real account
}
export type ResultView = UnlockedResultView | LockedResultView;

export interface CaptureView {
  id: string;
  number: number;
  version: number;
  capturedAt: string;
  sourceType: SourceType;
  method: string;
  count: number;
  qualityNotes: string[];
  entries: { username: string; position: number; meta: AccountMetaView }[] | null; // null = withheld
  diff: { added: string[] | null; removed: string[] | null; moved: { username: string; from: number; to: number }[] | null; addedCount: number; removedCount: number; movedCount: number; unchanged: number } | null;
}

export interface SectionsView {
  newlyAppearing: { visible: string[]; hidden: number };
  disappeared: { visible: { username: string; lastCapture: number; appearances: number }[]; hidden: number };
  mostConsistent: { visible: string[]; hidden: number };
  biggestMoves: { visible: { username: string; from: number; to: number; change: number }[]; hidden: number };
}

export interface ReportView {
  id: string;
  targetUsername: string;
  status: ReportStatus;
  createdAt: string;
  analyzedAt: string | null;
  expiresAt: string;
  scoringVersion: string | null;
  target: TargetProfileView;
  progress: { captures: number; target: number; minToFinish: number; canFinish: boolean; coverage: Coverage };
  live: { uniqueAccounts: number; recurringAccounts: number };
  captures: CaptureView[];
  results: ResultView[];
  sections: SectionsView | null;
  totalResults: number;
  lockedCount: number;
  excludedCount: number;
  notes: string[];
  purchaseStatus: PurchaseStatus;
  unlocked: boolean;
  observationsWithheld: boolean;
}

function safeJson<T>(s: string, fallback: T): T {
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

function sourced<T>(m: MetaValue | undefined, parse: (v: string) => T): Sourced<T> | null {
  return m ? { value: parse(m.value), source: m.source, recordedAt: m.recordedAt } : null;
}

/** Fills the target's metadata from the official Business Discovery API, when
 * configured and the target is a reachable public professional account. Stored
 * with source 'instagram_business_discovery'; a no-op otherwise. Safe to call
 * on every report open — it only writes when it gets fresh official data and at
 * most once per hour per report. */
export async function refreshOfficialMetadata(reportId: string, targetUsername: string, e: AppEnv, fetchImpl: typeof fetch = fetch): Promise<'updated' | 'skipped' | 'unavailable'> {
  if (!instagramMetadataConfigured(e)) return 'unavailable';
  const db = await getDb();
  const acc = await db.get<{ id: string }>('SELECT id FROM report_accounts WHERE report_id = ? AND is_target = 1', [reportId]);
  if (acc) {
    const recent = await db.get<{ recorded_at: string }>("SELECT recorded_at FROM account_metadata WHERE account_id = ? AND source = 'instagram_business_discovery' ORDER BY recorded_at DESC LIMIT 1", [acc.id]);
    if (recent && Date.now() - Date.parse(recent.recorded_at) < 3_600_000) return 'skipped';
  }
  const result = await fetchOfficialProfile(targetUsername, e, fetchImpl);
  if (!result.ok) return 'unavailable';
  const at = nowIso();
  const p = result.profile;
  await (await getDb()).tx(async (tx) => {
    const id = await accountId(tx, reportId, targetUsername, true);
    const put = async (field: MetaField, value: string | null) => {
      if (value === null) return;
      await tx.run(
        `INSERT INTO account_metadata (account_id, report_id, field, value, source, recorded_at) VALUES (?, ?, ?, ?, 'instagram_business_discovery', ?)
         ON CONFLICT (account_id, field) DO UPDATE SET value = excluded.value, source = excluded.source, recorded_at = excluded.recorded_at`,
        [id, reportId, field, value, at],
      );
    };
    await put('display_name', p.displayName);
    await put('bio', p.bio);
    await put('follower_count', p.followerCount === null ? null : String(p.followerCount));
    await put('post_count', p.postCount === null ? null : String(p.postCount));
    await put('is_verified', p.isVerified === null ? null : String(p.isVerified));
    if (p.profilePictureUrl) await tx.run('UPDATE report_accounts SET photo_url = ? WHERE id = ?', [p.profilePictureUrl, id]);
  });
  return 'updated';
}

export async function buildReportView(report: ReportRow, settings: Settings, now = new Date()): Promise<ReportView> {
  const purchaseStatus = await effectivePurchaseStatus(report, now);
  const unlocked = purchaseStatus === 'paid';
  const db = await getDb();
  const session = await currentSession(db, report.id, settings.targetCaptures);
  const captures = await loadCaptures(db, report.id);
  const meta = await loadMeta(db, report.id);
  const live = scoreEvidence(captures, toAccountMeta(meta), scoringConfig(settings, session.target_captures));

  const metaView = (u: string): AccountMetaView => {
    const m = meta.get(u);
    const times = m ? Object.values(m).map((v) => v!.recordedAt) : [];
    return {
      displayName: m?.display_name?.value ?? null,
      followerCount: numMeta(m, 'follower_count'),
      followingCount: numMeta(m, 'following_count'),
      postCount: numMeta(m, 'post_count'),
      recordedAt: times.length ? times.sort().at(-1)! : null,
    };
  };

  const resultRows =
    report.status === 'complete'
      ? await db.all<{ candidate_username: string; score: number; explanation_json: string; rank: number; completeness: number; appearances: number; first_seen_at: string; last_seen_at: string }>(
          'SELECT * FROM report_results WHERE report_id = ? ORDER BY rank',
          [report.id],
        )
      : [];

  const visible = new Set<string>();
  const results: ResultView[] = resultRows.map((r) => {
    const rank = Number(r.rank);
    if (!unlocked && !FREE_VISIBLE_RANKS.has(rank)) return { rank, locked: true, illustration: rank % 2 === 1 ? 'a' : 'b' };
    visible.add(r.candidate_username);
    const ev = safeJson<Omit<AccountEvidence, 'username' | 'rank' | 'score' | 'completeness' | 'appearances' | 'firstSeenAt' | 'lastSeenAt'>>(r.explanation_json, {} as never);
    return {
      ...ev,
      locked: false,
      rank,
      username: r.candidate_username,
      score: Number(r.score),
      completeness: Number(r.completeness),
      appearances: Number(r.appearances),
      firstSeenAt: r.first_seen_at,
      lastSeenAt: r.last_seen_at,
      meta: metaView(r.candidate_username),
    };
  });

  const withhold = !unlocked && report.analyzed_at !== null;
  const show = (u: string) => !withhold || visible.has(u);
  const diffs = new Map(live.diffs.map((d) => [d.capture, d]));

  const captureViews: CaptureView[] = captures.map((c) => {
    const d = diffs.get(c.number);
    return {
      id: c.id,
      number: c.number,
      version: c.version,
      capturedAt: c.capturedAt,
      sourceType: c.sourceType,
      method: c.method,
      count: c.usernames.length,
      qualityNotes: c.qualityNotes,
      entries: withhold ? null : c.usernames.map((u, i) => ({ username: u, position: i + 1, meta: metaView(u) })),
      diff:
        d && d.previous !== null
          ? {
              added: withhold ? null : d.added,
              removed: withhold ? null : d.removed,
              moved: withhold ? null : d.moved,
              addedCount: d.added.length,
              removedCount: d.removed.length,
              movedCount: d.moved.length,
              unchanged: d.unchanged,
            }
          : null,
    };
  });

  const split = <T>(items: T[], name: (t: T) => string) => ({ visible: items.filter((t) => show(name(t))), hidden: items.filter((t) => !show(name(t))).length });
  const sections: SectionsView | null =
    report.status === 'complete'
      ? {
          newlyAppearing: split(live.sections.newlyAppearing, (u) => u),
          disappeared: split(live.sections.disappeared, (d) => d.username),
          mostConsistent: split(live.sections.mostConsistent, (u) => u),
          biggestMoves: split(live.sections.biggestMoves, (m) => m.username),
        }
      : null;

  const tm = meta.get(report.target_username);
  const targetRow = await db.get<{ photo_url: string | null }>('SELECT photo_url FROM report_accounts WHERE report_id = ? AND is_target = 1', [report.id]);
  const anyOfficial = tm ? Object.values(tm).some((v) => v!.source === 'instagram_business_discovery') : false;
  const target: TargetProfileView = {
    username: report.target_username,
    instagramUrl: `https://www.instagram.com/${encodeURIComponent(report.target_username)}/`,
    photo: targetRow?.photo_url ?? null,
    metadataSource: anyOfficial ? 'instagram_business_discovery' : tm && Object.keys(tm).length ? 'user_entered' : null,
    displayName: sourced(tm?.display_name, (v) => v),
    bio: sourced(tm?.bio, (v) => v),
    followerCount: sourced(tm?.follower_count, Number),
    followingCount: sourced(tm?.following_count, Number),
    postCount: sourced(tm?.post_count, Number),
    isVerified: sourced(tm?.is_verified, (v) => v === 'true'),
    isPrivate: sourced(tm?.is_private, (v) => v === 'true'),
  };

  const recurring = new Map<string, number>();
  for (const c of captures) for (const u of c.usernames) recurring.set(u, (recurring.get(u) ?? 0) + 1);

  return {
    id: report.id,
    targetUsername: report.target_username,
    status: report.status,
    createdAt: report.created_at,
    analyzedAt: report.analyzed_at,
    expiresAt: report.expires_at,
    scoringVersion: report.scoring_version,
    target,
    progress: {
      captures: captures.length,
      target: session.target_captures,
      minToFinish: settings.minCapturesToFinish,
      canFinish: captures.length >= settings.minCapturesToFinish,
      coverage: live.coverage,
    },
    live: { uniqueAccounts: live.uniqueAccounts, recurringAccounts: [...recurring.values()].filter((n) => n >= 2).length },
    captures: captureViews,
    results,
    sections,
    totalResults: report.status === 'complete' ? Number(report.result_count) : 0,
    lockedCount: results.filter((r) => r.locked).length,
    excludedCount: Number(report.excluded_count),
    notes: report.status === 'complete' ? safeJson<string[]>(report.analysis_notes_json, []) : live.notes,
    purchaseStatus,
    unlocked,
    observationsWithheld: withhold,
  };
}
