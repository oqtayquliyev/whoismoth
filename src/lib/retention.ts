// Data retention. Reports (with their observations and results, via ON DELETE
// CASCADE) are deleted when they pass expires_at, which is set from the
// retention setting at creation. Payment rows are kept for bookkeeping but lose
// their link to the deleted report.
import { getDb, nowIso } from './db.ts';
import { purgeExpiredAuth } from './auth/core.ts';

export async function purgeExpired(now = new Date()): Promise<{ reports: number; visitors: number; events: number }> {
  const db = await getDb();
  const reports = await db.run('DELETE FROM reports WHERE expires_at <= ?', [nowIso(now)]);
  const visitors = await db.run(
    'DELETE FROM visitors WHERE created_at <= ? AND id_hash NOT IN (SELECT owner_visitor_hash FROM reports)',
    [nowIso(new Date(now.getTime() - 86_400_000))],
  );
  // Inbound payment notifications are only needed for de-duplication and debugging.
  const events = await db.run('DELETE FROM payment_events WHERE received_at <= ?', [nowIso(new Date(now.getTime() - 90 * 86_400_000))]);
  await purgeExpiredAuth(now);
  return { reports, visitors, events };
}

let lastRun = 0;
/** Cheap opportunistic purge, at most once every ten minutes per server instance. */
export async function maybePurge(): Promise<void> {
  if (Date.now() - lastRun < 10 * 60_000) return;
  lastRun = Date.now();
  try {
    await purgeExpired();
  } catch {
    /* retried on a later request or by the daily cron */
  }
}
