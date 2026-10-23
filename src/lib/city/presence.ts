// Live presence: who is walking in this day's city right now. Each signed-in person posts where they stand about
// once a second and gets back everybody else in the same city. Rows older than a few seconds are ignored.
import { getDb, nowIso } from '../db.ts';
import { lookFor, sanitizeLook } from './look.ts';
import type { AvatarLook } from './types.ts';
import { statusFromRow, type Status } from './status.ts';

export const PRESENCE_TTL_MS = 9000;
const MAX_PLAYERS = 60;

export interface PresenceIn {
  day: string;
  x: number;
  z: number;
  h: number;
  inside: string;
  look: unknown;
}

export interface Player {
  handle: string;
  name: string;
  x: number;
  z: number;
  h: number;
  inside: string;
  look: AvatarLook;
  status: Status;
}

const num = (v: unknown, lim: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.max(-lim, Math.min(lim, n)) : 0;
};

export function cleanPresence(raw: unknown): PresenceIn | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const day = String(r.day ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return null;
  const inside = String(r.inside ?? '');
  if (inside && !/^[A-Za-z0-9_-]{6,64}$/.test(inside)) return null;
  return { day, x: num(r.x, 4000), z: num(r.z, 4000), h: num(r.h, 20), inside, look: r.look };
}

export async function updatePresence(user: { id: string; name: string; handle: string }, input: PresenceIn, now = new Date()): Promise<Player[]> {
  const db = await getDb();
  const look = sanitizeLook(input.look, lookFor(user.handle));
  await db.run(
    `INSERT INTO city_presence (user_id, day, x, z, heading, inside, look, seen_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT (user_id) DO UPDATE SET day = excluded.day, x = excluded.x, z = excluded.z, heading = excluded.heading, inside = excluded.inside, look = excluded.look, seen_at = excluded.seen_at`,
    [user.id, input.day, input.x, input.z, input.h, input.inside, JSON.stringify(look), nowIso(now)],
  );
  if (Math.random() < 0.03) await db.run('DELETE FROM city_presence WHERE seen_at < ?', [nowIso(new Date(now.getTime() - 3_600_000))]);
  const rows = await db.all<{ x: number; z: number; heading: number; inside: string; look: string; name: string; handle: string; city_status: string; city_status_kind: string; city_status_role: string }>(
    `SELECT p.x, p.z, p.heading, p.inside, p.look, u.name, u.handle, u.city_status, u.city_status_kind, u.city_status_role FROM city_presence p JOIN users u ON u.id = p.user_id
     WHERE p.day = ? AND p.seen_at > ? AND p.user_id <> ? ORDER BY p.seen_at DESC LIMIT ${MAX_PLAYERS}`,
    [input.day, nowIso(new Date(now.getTime() - PRESENCE_TTL_MS)), user.id],
  );
  return rows.map((r) => {
    let l: unknown = {};
    try {
      l = JSON.parse(r.look);
    } catch {
      /* default look */
    }
    return { handle: r.handle, name: r.name, x: Number(r.x), z: Number(r.z), h: Number(r.heading), inside: r.inside, look: sanitizeLook(l, lookFor(r.handle)), status: statusFromRow(r) };
  });
}
