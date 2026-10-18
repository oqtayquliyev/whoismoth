// Data retention. Reports (with their observations and results, via ON DELETE
// CASCADE) are deleted when they pass expires_at, which is set from the
// retention setting at creation. Payment rows are kept for bookkeeping but lose
// their link to the deleted report.
import { getDb, nowIso } from './db.ts';
import { purgeExpiredAuth } from './auth/core.ts';

export function purgeExpired(now = new Date()): { reports: number; visitors: number; events: number } {
  const db = getDb();
  const reports = Number(db.prepare('DELETE FROM reports WHERE expires_at <= ?').run(nowIso(now)).changes);
  const visitors = Number(
    db
      .prepare('DELETE FROM visitors WHERE created_at <= ? AND id_hash NOT IN (SELECT owner_visitor_hash FROM reports)')
      .run(nowIso(new Date(now.getTime() - 86_400_000))).changes,
  );
  // Inbound payment notifications are only needed for de-duplication and debugging.
  const events = Number(
    db.prepare('DELETE FROM payment_events WHERE received_at <= ?').run(nowIso(new Date(now.getTime() - 90 * 86_400_000))).changes,
  );
  purgeExpiredAuth(now);
  return { reports, visitors, events };
}

let lastRun = 0;
/** Cheap opportunistic purge, at most once every ten minutes per process. */
export function maybePurge(): void {
  if (Date.now() - lastRun < 10 * 60_000) return;
  lastRun = Date.now();
  try {
    purgeExpired();
  } catch {
    /* retention is retried on the next request */
  }
}
