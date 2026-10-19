// Read models for the admin dashboard. Every caller must have passed checkAdmin().
import { getDb } from './db.ts';
import type { ReportRow } from './reports.ts';

export interface Overview {
  reportsCreated: number;
  analysesTotal: number;
  analysesToday: number;
  analysesByDay: { day: string; count: number }[];
  reportOwners: number;
  completedPurchases: number;
  refundedPurchases: number;
  grossRevenueCents: number;
  refundedCents: number;
  paidReports: number;
  reportsWithResults: number;
  failed: number;
  neverAnalyzed: number;
  testPurchases: number;
}

const n = (v: unknown) => Number(v ?? 0);

export async function getOverview(now = new Date()): Promise<Overview> {
  const db = await getDb();
  const count = async (sql: string, params: unknown[] = []) => n((await db.get<{ n: unknown }>(sql, params))?.n);
  const today = now.toISOString().slice(0, 10);
  const since = new Date(now.getTime() - 13 * 86_400_000).toISOString().slice(0, 10);

  const byDayRows = await db.all<{ day: string; count: unknown }>(
    'SELECT substr(analyzed_at, 1, 10) AS day, COUNT(*) AS count FROM reports WHERE analyzed_at >= ? GROUP BY substr(analyzed_at, 1, 10)',
    [since],
  );
  const byDay = new Map(byDayRows.map((r) => [r.day, n(r.count)]));
  const analysesByDay = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(now.getTime() - (13 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day: d, count: byDay.get(d) ?? 0 };
  });

  const pay = (await db.get<Record<string, unknown>>(
    `SELECT
       SUM(CASE WHEN is_test = 0 THEN 1 ELSE 0 END) AS purchases,
       SUM(CASE WHEN is_test = 0 THEN amount_cents ELSE 0 END) AS gross,
       SUM(CASE WHEN is_test = 0 AND refund_status <> 'none' THEN 1 ELSE 0 END) AS refunded,
       SUM(CASE WHEN is_test = 0 AND refund_status <> 'none' THEN amount_cents ELSE 0 END) AS refunded_cents,
       SUM(CASE WHEN is_test = 1 THEN 1 ELSE 0 END) AS tests
     FROM payments WHERE verification_status = 'verified'`,
  )) ?? {};

  return {
    reportsCreated: await count('SELECT COUNT(*) AS n FROM reports'),
    analysesTotal: await count('SELECT COUNT(*) AS n FROM reports WHERE analyzed_at IS NOT NULL'),
    analysesToday: await count('SELECT COUNT(*) AS n FROM reports WHERE substr(analyzed_at, 1, 10) = ?', [today]),
    analysesByDay,
    reportOwners: await count('SELECT COUNT(DISTINCT owner_visitor_hash) AS n FROM reports'),
    completedPurchases: n(pay.purchases),
    refundedPurchases: n(pay.refunded),
    grossRevenueCents: n(pay.gross),
    refundedCents: n(pay.refunded_cents),
    testPurchases: n(pay.tests),
    paidReports: await count("SELECT COUNT(*) AS n FROM reports WHERE purchase_status = 'paid'"),
    reportsWithResults: await count("SELECT COUNT(*) AS n FROM reports WHERE status = 'complete' AND result_count > 0"),
    failed: await count("SELECT COUNT(*) AS n FROM reports WHERE status = 'failed'"),
    neverAnalyzed: await count('SELECT COUNT(*) AS n FROM reports WHERE analyzed_at IS NULL'),
  };
}

export interface ReportFilters {
  q?: string;
  status?: string;
  purchase?: string;
  from?: string;
  to?: string;
}

export async function listReports(f: ReportFilters, limit = 100): Promise<ReportRow[]> {
  const where: string[] = [];
  const args: string[] = [];
  if (f.q) {
    const q = f.q.trim().toLowerCase().replace(/^@/, '').slice(0, 40);
    where.push("(id = ? OR target_username LIKE ? ESCAPE '\\')");
    args.push(f.q.trim(), `%${q.replace(/[%_\\]/g, (c) => '\\' + c)}%`);
  }
  if (f.status && ['collecting', 'complete', 'failed'].includes(f.status)) {
    where.push('status = ?');
    args.push(f.status);
  }
  if (f.purchase && ['free', 'pending', 'paid', 'refunded'].includes(f.purchase)) {
    where.push('purchase_status = ?');
    args.push(f.purchase);
  }
  if (f.from && /^\d{4}-\d{2}-\d{2}$/.test(f.from)) {
    where.push('created_at >= ?');
    args.push(f.from);
  }
  if (f.to && /^\d{4}-\d{2}-\d{2}$/.test(f.to)) {
    where.push('created_at < ?');
    args.push(new Date(Date.parse(f.to) + 86_400_000).toISOString());
  }
  const safeLimit = Math.min(500, Math.max(1, Math.floor(limit)));
  const db = await getDb();
  return db.all<ReportRow>(`SELECT * FROM reports ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT ${safeLimit}`, args);
}

export interface PaymentRow {
  id: string;
  report_id: string | null;
  external_sale_id: string;
  amount_cents: number;
  currency: string;
  verification_method: string;
  refund_status: string;
  is_test: number;
  created_at: string;
}

export async function listPayments(limit = 200): Promise<PaymentRow[]> {
  return (await getDb()).all<PaymentRow>('SELECT * FROM payments ORDER BY created_at DESC LIMIT ?', [limit]);
}

export async function listPaymentErrors(limit = 100) {
  return (await getDb()).all<{ external_sale_id: string | null; outcome: string; error_code: string | null; received_at: string }>(
    "SELECT external_sale_id, outcome, error_code, received_at FROM payment_events WHERE outcome IN ('rejected','processing') ORDER BY received_at DESC LIMIT ?",
    [limit],
  );
}

export async function listAudit(limit = 200) {
  return (await getDb()).all<{ id: string; admin_user_id: string | null; action: string; metadata_json: string; created_at: string; email: string | null }>(
    'SELECT a.id, a.admin_user_id, a.action, a.metadata_json, a.created_at, u.email FROM admin_audit_events a LEFT JOIN users u ON u.id = a.admin_user_id ORDER BY a.created_at DESC LIMIT ?',
    [limit],
  );
}

export async function reportDetail(reportId: string) {
  const db = await getDb();
  const report = await db.get<ReportRow>('SELECT * FROM reports WHERE id = ?', [reportId]);
  if (!report) return null;
  const results = await db.all<{
    rank: number;
    candidate_username: string;
    score: number;
    completeness: number;
    appearances: number;
    follower_count: number | null;
    explanation_json: string;
  }>('SELECT rank, candidate_username, score, completeness, appearances, follower_count, explanation_json FROM report_results WHERE report_id = ? ORDER BY rank', [reportId]);
  const sources = await db.all<{ source_type: string; provenance: string; n: number; versions: number }>(
    `SELECT source_type, capture_method AS provenance, SUM(CASE WHEN status = 'current' THEN 1 ELSE 0 END) AS n, COUNT(*) AS versions
     FROM snapshots WHERE report_id = ? GROUP BY source_type, capture_method`,
    [reportId],
  );
  const payments = await db.all<PaymentRow>('SELECT * FROM payments WHERE report_id = ?', [reportId]);
  return { report, results, sources, payments };
}
