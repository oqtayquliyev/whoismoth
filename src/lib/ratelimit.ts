// Fixed-window rate limiter stored in SQLite so it survives restarts and works
// across requests in a single-node deployment. Bucket keys are keyed hashes,
// never raw IP addresses.
import { getDb } from './db.ts';

export interface RateResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function hitRateLimit(bucket: string, limit: number, windowSeconds: number, now = Date.now()): RateResult {
  const db = getDb();
  const windowStart = Math.floor(now / 1000 / windowSeconds) * windowSeconds;
  db.prepare(
    `INSERT INTO rate_limits (bucket, window_start, count) VALUES (?, ?, 1)
     ON CONFLICT(bucket, window_start) DO UPDATE SET count = count + 1`,
  ).run(bucket, windowStart);
  const row = db.prepare('SELECT count FROM rate_limits WHERE bucket = ? AND window_start = ?').get(bucket, windowStart) as {
    count: number;
  };
  // Opportunistic cleanup of old windows.
  if (Math.random() < 0.02) db.prepare('DELETE FROM rate_limits WHERE window_start < ?').run(windowStart - 86_400);
  const allowed = row.count <= limit;
  return {
    allowed,
    remaining: Math.max(0, limit - row.count),
    retryAfterSeconds: allowed ? 0 : windowStart + windowSeconds - Math.floor(now / 1000),
  };
}
