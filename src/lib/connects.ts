// Connects, like on Upwork: every professional gets 60 a month and each application (a seat request or
// taking an open seat) uses 1. Derived from records that already exist (seat_requests, seat_history), so
// there is no balance to drift out of sync. Resets on the 1st of each month (UTC).
import { getDb, type Db } from './db.ts';

export const MONTHLY_CONNECTS = 60;
export const CONNECTS_PER_APPLICATION = 1;

export function monthStart(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
}

export function nextReset(now = new Date()): string {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString();
}

export interface Connects {
  total: number;
  used: number;
  left: number;
  resetsAt: string;
}

export async function connectsFor(userId: string, now = new Date(), tx?: Db): Promise<Connects> {
  const db = tx ?? (await getDb());
  const since = monthStart(now);
  const req = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM seat_requests WHERE user_id = ? AND created_at >= ?', [userId, since]);
  // Seats taken directly (not through an approved request, which already used a connect).
  const direct = await db.get<{ n: number }>(
    `SELECT COUNT(*) AS n FROM seat_history h JOIN products p ON p.id = h.product_id
     WHERE h.user_id = ? AND h.started_at >= ? AND p.is_test = 0
       AND NOT EXISTS (SELECT 1 FROM seat_requests r WHERE r.seat_id = h.seat_id AND r.user_id = h.user_id)`,
    [userId, since],
  );
  const used = (Number(req?.n ?? 0) + Number(direct?.n ?? 0)) * CONNECTS_PER_APPLICATION;
  return { total: MONTHLY_CONNECTS, used, left: Math.max(0, MONTHLY_CONNECTS - used), resetsAt: nextReset(now) };
}

export async function hasConnects(userId: string, now = new Date(), tx?: Db): Promise<boolean> {
  return (await connectsFor(userId, now, tx)).left >= CONNECTS_PER_APPLICATION;
}
