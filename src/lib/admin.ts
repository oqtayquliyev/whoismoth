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

export function getOverview(now = new Date()): Overview {
  const db = getDb();
  const one = <T>(sql: string, ...args: (string | number)[]) => db.prepare(sql).get(...args) as T;
  const today = now.toISOString().slice(0, 10);
  const since = new Date(now.getTime() - 13 * 86_400_000).toISOString().slice(0, 10);

  const byDayRows = db
    .prepare(`SELECT substr(analyzed_at, 1, 10) AS day, COUNT(*) AS count FROM reports WHERE analyzed_at >= ? GROUP BY day ORDER BY day`)
    .all(since) as { day: string; count: number }[];
  const byDay = new Map(byDayRows.map((r) => [r.day, r.count]));
  const analysesByDay = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(now.getTime() - (13 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day: d, count: byDay.get(d) ?? 0 };
  });

  const pay = one<{ n: number; gross: number | null; refunded: number; refundedCents: number | null; tests: number }>(
    `SELECT SUM(is_test = 0) AS n, SUM(CASE WHEN is_test = 0 THEN amount_cents ELSE 0 END) AS gross,
            SUM(is_test = 0 AND refund_status != 'none') AS refunded,
            SUM(CASE WHEN is_test = 0 AND refund_status != 'none' THEN amount_cents ELSE 0 END) AS refundedCents,
            SUM(is_test = 1) AS tests
     FROM payments WHERE verification_status = 'verified'`,
  );

  return {
    reportsCreated: one<{ n: number }>('SELECT COUNT(*) AS n FROM reports').n,
    analysesTotal: one<{ n: number }>('SELECT COUNT(*) AS n FROM reports WHERE analyzed_at IS NOT NULL').n,
    analysesToday: one<{ n: number }>('SELECT COUNT(*) AS n FROM reports WHERE substr(analyzed_at, 1, 10) = ?', today).n,
    analysesByDay,
    reportOwners: one<{ n: number }>('SELECT COUNT(DISTINCT owner_visitor_hash) AS n FROM reports').n,
    completedPurchases: pay.n ?? 0,
    refundedPurchases: pay.refunded ?? 0,
    grossRevenueCents: pay.gross ?? 0,
    refundedCents: pay.refundedCents ?? 0,
    testPurchases: pay.tests ?? 0,
    paidReports: one<{ n: number }>("SELECT COUNT(*) AS n FROM reports WHERE purchase_status = 'paid'").n,
    reportsWithResults: one<{ n: number }>("SELECT COUNT(*) AS n FROM reports WHERE status = 'complete' AND result_count > 0").n,
    failed: one<{ n: number }>("SELECT COUNT(*) AS n FROM reports WHERE status = 'failed'").n,
    neverAnalyzed: one<{ n: number }>('SELECT COUNT(*) AS n FROM reports WHERE analyzed_at IS NULL').n,
  };
}

export interface ReportFilters {
  q?: string;
  status?: string;
  purchase?: string;
  from?: string;
  to?: string;
}

export function listReports(f: ReportFilters, limit = 100): ReportRow[] {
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
  const sql = `SELECT * FROM reports ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY created_at DESC LIMIT ${Math.min(500, Math.max(1, limit))}`;
  return getDb().prepare(sql).all(...args) as unknown as ReportRow[];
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

export function listPayments(limit = 200): PaymentRow[] {
  return getDb().prepare('SELECT * FROM payments ORDER BY created_at DESC LIMIT ?').all(limit) as unknown as PaymentRow[];
}

export function listPaymentErrors(limit = 100): { external_sale_id: string | null; outcome: string; error_code: string | null; received_at: string }[] {
  return getDb()
    .prepare("SELECT external_sale_id, outcome, error_code, received_at FROM payment_events WHERE outcome IN ('rejected','processing') ORDER BY received_at DESC LIMIT ?")
    .all(limit) as never;
}

export function listAudit(limit = 200): { id: string; admin_user_id: string | null; action: string; metadata_json: string; created_at: string; email: string | null }[] {
  return getDb()
    .prepare('SELECT a.*, u.email FROM admin_audit_events a LEFT JOIN users u ON u.id = a.admin_user_id ORDER BY a.created_at DESC LIMIT ?')
    .all(limit) as never;
}

export function reportDetail(reportId: string) {
  const db = getDb();
  const report = db.prepare('SELECT * FROM reports WHERE id = ?').get(reportId) as ReportRow | undefined;
  if (!report) return null;
  const results = db.prepare('SELECT rank, candidate_username, score, completeness, appearances, follower_count, explanation_json FROM report_results WHERE report_id = ? ORDER BY rank').all(reportId) as {
    rank: number;
    candidate_username: string;
    score: number;
    completeness: number;
    appearances: number;
    follower_count: number | null;
    explanation_json: string;
  }[];
  const sources = db.prepare('SELECT source_type, provenance, COUNT(*) AS n, COUNT(DISTINCT batch_id) AS sets FROM observations WHERE report_id = ? GROUP BY source_type, provenance').all(reportId) as {
    source_type: string;
    provenance: string;
    n: number;
    sets: number;
  }[];
  const payments = db.prepare('SELECT * FROM payments WHERE report_id = ?').all(reportId) as unknown as PaymentRow[];
  return { report, results, sources, payments };
}
