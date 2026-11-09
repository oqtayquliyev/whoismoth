// In-app notifications (the inbox), plus an email for the moments that matter (profile or project approved, someone
// took a seat, work delivered or approved, a milestone decided, a payment received). The inbox stays the source of
// truth; email is best effort and respects the person's "email me" setting.
import { getDb, nowIso, type Db } from './db.ts';
import { randomId } from './crypto.ts';

export async function notify(userId: string, text: string, href: string, db?: Db, opts: { email?: string } = {}): Promise<void> {
  const d = db ?? (await getDb());
  await d.run('INSERT INTO notifications (id, user_id, text, href, created_at) VALUES (?, ?, ?, ?, ?)', [randomId(), userId, text.slice(0, 280), href, nowIso()]);
  if (opts.email) await emailUser(d, userId, opts.email, text, href);
}

/** Sends one notification by email. Never throws: a failed email must not undo the action that caused it. */
async function emailUser(d: Db, userId: string, subject: string, text: string, href: string): Promise<void> {
  try {
    const u = await d.get<{ email: string; name: string; notify_email: number; deleted_at: string | null }>('SELECT email, name, notify_email, deleted_at FROM users WHERE id = ?', [userId]);
    if (!u || u.deleted_at || !u.notify_email || !u.email) return;
    const { env } = await import('./env.ts');
    const { sendEmail } = await import('./email.ts');
    const e = env();
    const link = href.startsWith('http') ? href : `${e.appUrl}${href}`;
    await sendEmail(e, u.email, `WhoIsMoth: ${subject}`, `Hi ${u.name.split(' ')[0] || 'there'},\n\n${text}\n\nOpen it: ${link}\n\nYou get these emails because notifications are on in your WhoIsMoth settings.`);
  } catch {
    /* best effort */
  }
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
