// Room settings the client controls: how many people may be in the store at once (8 by default).
import { getDb, nowIso } from '../db.ts';
import { PRESENCE_TTL_MS } from './presence.ts';

export const ROOM_LIMIT_DEFAULT = 8;
export const ROOM_LIMIT_MIN = 2;
export const ROOM_LIMIT_MAX = 30;

export function cleanLimit(raw: unknown): number | null {
  const n = Number(raw);
  if (!Number.isInteger(n) || n < ROOM_LIMIT_MIN || n > ROOM_LIMIT_MAX) return null;
  return n;
}

export async function setRoomLimit(userId: string, admin: boolean, productId: string, raw: unknown): Promise<{ ok: true; limit: number } | { ok: false; error: string }> {
  const n = cleanLimit(raw);
  if (n === null) return { ok: false, error: `Choose a number from ${ROOM_LIMIT_MIN} to ${ROOM_LIMIT_MAX}.` };
  const db = await getDb();
  const p = await db.get<{ owner_id: string }>('SELECT owner_id FROM products WHERE id = ?', [String(productId)]);
  if (!p || (p.owner_id !== userId && !admin)) return { ok: false, error: 'Only the client can change the room settings.' };
  await db.run('UPDATE products SET room_limit = ? WHERE id = ?', [n, String(productId)]);
  return { ok: true, limit: n };
}

/** The client and the people seated at the table can always come in; everyone else waits when the room is full. */
export async function roomFullFor(userId: string, inside: string, now = new Date()): Promise<{ limit: number } | null> {
  const id = inside.endsWith('-m') ? inside.slice(0, -2) : inside;
  if (!id) return null;
  const db = await getDb();
  const p = await db.get<{ owner_id: string; room_limit: number }>('SELECT owner_id, room_limit FROM products WHERE id = ?', [id]);
  if (!p) return null;
  if (p.owner_id === userId) return null;
  if (await db.get('SELECT 1 AS x FROM seats WHERE product_id = ? AND judge_id = ?', [id, userId])) return null;
  const n = await db.get<{ n: number }>(
    `SELECT COUNT(*) AS n FROM city_presence WHERE (inside = ? OR inside = ?) AND seen_at > ? AND user_id <> ?`,
    [id, `${id}-m`, nowIso(new Date(now.getTime() - PRESENCE_TTL_MS)), userId],
  );
  const limit = Number(p.room_limit) || ROOM_LIMIT_DEFAULT;
  return Number(n?.n ?? 0) >= limit ? { limit } : null;
}
