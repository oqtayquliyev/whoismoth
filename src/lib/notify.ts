// In-app notifications (the inbox). Email delivery of notifications is left to
// a later integration; the inbox is the source of truth.
import { getDb, nowIso, type Db } from './db.ts';
import { randomId } from './crypto.ts';

export async function notify(userId: string, text: string, href: string, db?: Db): Promise<void> {
  const d = db ?? (await getDb());
  await d.run('INSERT INTO notifications (id, user_id, text, href, created_at) VALUES (?, ?, ?, ?, ?)', [randomId(), userId, text.slice(0, 280), href, nowIso()]);
}

export interface NotificationRow {
  id: string;
  text: string;
  href: string;
  read_at: string | null;
  created_at: string;
}

export async function listNotifications(userId: string, limit = 50): Promise<NotificationRow[]> {
  const db = await getDb();
  return db.all<NotificationRow>('SELECT id, text, href, read_at, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ?', [userId, limit]);
}

export async function unreadCount(userId: string): Promise<number> {
  const db = await getDb();
  const row = await db.get<{ n: number }>('SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL', [userId]);
  return Number(row?.n ?? 0);
}

export async function markAllRead(userId: string): Promise<void> {
  const db = await getDb();
  await db.run('UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', [nowIso(), userId]);
}
