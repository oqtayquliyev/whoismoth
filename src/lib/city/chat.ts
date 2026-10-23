// City chat storage and rules. Two kinds of channel:
//   city:YYYY-MM-DD  public chat of one day's city (anyone may read, signed-in verified members may write)
//   room:<product id> chat inside one store (the client, the people seated at the table, admins; and anyone else while
//                     the door is unlocked and the table is public)
import { getDb, nowIso } from '../db.ts';
import { randomId } from '../crypto.ts';
import { hitRateLimit } from '../ratelimit.ts';
import { checkMessage } from './chat-filter.ts';
import { env } from '../env.ts';
import { isDay } from './time.ts';

export interface ChatMessage {
  id: string;
  handle: string;
  name: string;
  body: string;
  at: string;
  mine: boolean;
}

export type Channel = { kind: 'city'; day: string } | { kind: 'room'; productId: string };

export function parseChannel(raw: unknown): Channel | null {
  if (typeof raw !== 'string') return null;
  if (raw.startsWith('city:')) {
    const day = raw.slice(5);
    return isDay(day) ? { kind: 'city', day } : null;
  }
  if (raw.startsWith('room:')) {
    const id = raw.slice(5);
    return /^[A-Za-z0-9_-]{6,64}$/.test(id) ? { kind: 'room', productId: id } : null;
  }
  return null;
}
const key = (c: Channel) => (c.kind === 'city' ? `city:${c.day}` : `room:${c.productId}`);

interface RoomRow {
  id: string;
  owner_id: string;
  visibility: string;
  anonymous: number;
  status: string;
  locked: number | null;
}

/** May this person read / write in the channel? */
export async function access(c: Channel, userId: string | null, admin: boolean): Promise<{ read: boolean; write: boolean; reason?: string; anonymous?: boolean; ownerId?: string }> {
  if (c.kind === 'city') return { read: true, write: Boolean(userId) };
  const db = await getDb();
  const p = await db.get<RoomRow>('SELECT p.id, p.owner_id, p.visibility, p.anonymous, p.status, l.locked FROM products p LEFT JOIN city_locks l ON l.product_id = p.id WHERE p.id = ?', [c.productId]);
  if (!p || p.status === 'hidden') return { read: false, write: false, reason: 'This store does not exist.' };
  const member = Boolean(userId) && (p.owner_id === userId || admin || Boolean(await db.get('SELECT 1 AS x FROM seats WHERE product_id = ? AND judge_id = ?', [p.id, userId])));
  if (member) return { read: true, write: true, anonymous: Boolean(p.anonymous), ownerId: p.owner_id };
  if (p.locked) return { read: false, write: false, reason: 'The client locked this door.', ownerId: p.owner_id };
  if (p.visibility !== 'public') return { read: false, write: false, reason: 'This is a private table.', ownerId: p.owner_id };
  return { read: true, write: Boolean(userId), anonymous: Boolean(p.anonymous), ownerId: p.owner_id };
}

function windowStart(bucketSeconds: number, now: number) {
  return Math.floor(now / 1000 / bucketSeconds) * bucketSeconds;
}

export async function listMessages(channel: Channel, userId: string | null, admin: boolean, since: string | null, now = new Date()): Promise<{ ok: true; messages: ChatMessage[]; canWrite: boolean } | { ok: false; error: string }> {
  const a = await access(channel, userId, admin);
  if (!a.read) return { ok: false, error: a.reason ?? 'No access.' };
  const db = await getDb();
  const cutoff = nowIso(new Date(now.getTime() - 24 * 3_600_000));
  const from = since && since > cutoff ? since : cutoff;
  const rows = await db.all<{ id: string; user_id: string; handle: string; name: string; body: string; created_at: string }>(
    'SELECT id, user_id, handle, name, body, created_at FROM (SELECT * FROM city_messages WHERE channel = ? AND created_at > ? ORDER BY created_at DESC LIMIT 60) AS m ORDER BY created_at ASC',
    [key(channel), from],
  );
  return {
    ok: true,
    canWrite: a.write,
    messages: rows.map((r) => {
      const hide = a.anonymous && r.user_id !== a.ownerId && r.user_id !== userId && !admin;
      return { id: r.id, handle: hide ? '' : r.handle, name: hide ? 'Anonymous' : r.name, body: r.body, at: r.created_at, mine: r.user_id === userId };
    }),
  };
}

export type PostResult = { ok: true; message: ChatMessage } | { ok: false; error: string };

export async function postMessage(user: { id: string; name: string; handle: string }, admin: boolean, rawChannel: unknown, body: unknown, now = new Date()): Promise<PostResult> {
  const channel = parseChannel(rawChannel);
  if (!channel) return { ok: false, error: 'Unknown chat.' };
  const db = await getDb();
  const me = await db.get<{ email_verified_at: string | null; deleted_at: string | null }>('SELECT email_verified_at, deleted_at FROM users WHERE id = ?', [user.id]);
  if (!me || me.deleted_at) return { ok: false, error: 'Sign in to chat.' };
  if (!me.email_verified_at) return { ok: false, error: 'Verify your email to chat in the city.' };
  const a = await access(channel, user.id, admin);
  if (!a.write) return { ok: false, error: a.reason ?? 'You cannot chat here.' };

  // Paused after repeated rule breaks.
  const badBucket = `citychat-bad:${user.id}`;
  const badRow = await db.get<{ count: number }>('SELECT count FROM rate_limits WHERE bucket = ? AND window_start = ?', [badBucket, windowStart(600, now.getTime())]);
  if ((badRow?.count ?? 0) >= 5) return { ok: false, error: 'Chat is paused for a few minutes because of repeated blocked messages.' };
  // Flood limits: a burst limit and an hourly one.
  if (!(await hitRateLimit(`citychat:${user.id}`, 5, 15, now.getTime())).allowed) return { ok: false, error: 'You are sending messages very quickly. Wait a few seconds.' };
  if (!(await hitRateLimit(`citychat-h:${user.id}`, 120, 3600, now.getTime())).allowed) return { ok: false, error: 'That is a lot of messages for one hour. Take a break.' };

  const last = await db.get<{ body: string }>('SELECT body FROM city_messages WHERE channel = ? AND user_id = ? ORDER BY created_at DESC LIMIT 1', [key(channel), user.id]);
  let host: string | null = null;
  try {
    host = new URL(env().appUrl).host;
  } catch {
    host = null;
  }
  const check = checkMessage(body, last?.body ?? null, host);
  if (!check.ok) {
    if (check.strike) await hitRateLimit(badBucket, 1000, 600, now.getTime());
    return { ok: false, error: check.error };
  }
  const id = randomId();
  const at = nowIso(now);
  await db.run('INSERT INTO city_messages (id, channel, user_id, handle, name, body, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', [id, key(channel), user.id, user.handle, user.name, check.text, at]);
  if (Math.random() < 0.02) await db.run('DELETE FROM city_messages WHERE created_at < ?', [nowIso(new Date(now.getTime() - 7 * 86_400_000))]);
  const anon = a.anonymous && user.id !== a.ownerId;
  return { ok: true, message: { id, handle: anon ? '' : user.handle, name: anon ? 'Anonymous' : user.name, body: check.text, at, mine: true } };
}

// ---- door locks ----
export async function setLocked(userId: string, admin: boolean, productId: string, locked: boolean, now = new Date()): Promise<{ ok: true; locked: boolean } | { ok: false; error: string }> {
  const db = await getDb();
  const p = await db.get<{ owner_id: string }>('SELECT owner_id FROM products WHERE id = ?', [productId]);
  if (!p) return { ok: false, error: 'Store not found.' };
  if (p.owner_id !== userId && !admin) return { ok: false, error: 'Only the client can lock this door.' };
  await db.run(
    'INSERT INTO city_locks (product_id, locked, updated_at) VALUES (?, ?, ?) ON CONFLICT (product_id) DO UPDATE SET locked = excluded.locked, updated_at = excluded.updated_at',
    [productId, locked ? 1 : 0, nowIso(now)],
  );
  return { ok: true, locked };
}

export async function lockedIds(ids: string[]): Promise<string[]> {
  const list = ids.filter((x) => /^[A-Za-z0-9_-]{6,64}$/.test(x)).slice(0, 120);
  if (!list.length) return [];
  const db = await getDb();
  const rows = await db.all<{ product_id: string }>(`SELECT product_id FROM city_locks WHERE locked = 1 AND product_id IN (${list.map(() => '?').join(',')})`, list);
  return rows.map((r) => r.product_id);
}
