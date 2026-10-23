// The status line above your head ("Open to work · Designer", "Needs a tester · $50"). Short, friendly, no links
// or contact details (the same rules as the city chat). Free text, with a kind and a role so talent pools can find you.
import { getDb, nowIso } from '../db.ts';
import { ROLES, type RoleKey } from '../roles.ts';
import { checkMessage } from './chat-filter.ts';
import { hitRateLimit } from '../ratelimit.ts';

export const STATUS_MAX = 80;
export const STATUS_KINDS = ['work', 'hiring', 'note'] as const;
export type StatusKind = (typeof STATUS_KINDS)[number];

export interface Status {
  kind: StatusKind | '';
  text: string;
  role: string;
}
export const NO_STATUS: Status = { kind: '', text: '', role: '' };

export function statusFromRow(r: { city_status?: string | null; city_status_kind?: string | null; city_status_role?: string | null }): Status {
  const kind = (STATUS_KINDS as readonly string[]).includes(r.city_status_kind ?? '') ? (r.city_status_kind as StatusKind) : '';
  const text = r.city_status ?? '';
  if (!kind || !text) return NO_STATUS;
  return { kind, text, role: r.city_status_role ?? '' };
}

export function cleanStatus(raw: unknown): { ok: true; status: Status } | { ok: false; error: string } {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'Write a status first.' };
  const o = raw as Record<string, unknown>;
  const text = typeof o.text === 'string' ? o.text.trim() : '';
  if (!text) return { ok: true, status: NO_STATUS }; // clearing
  const kind = (STATUS_KINDS as readonly string[]).includes(String(o.kind)) ? (o.kind as StatusKind) : 'note';
  const chk = checkMessage(text, null, null, STATUS_MAX);
  if (!chk.ok) return { ok: false, error: chk.error };
  const role = typeof o.role === 'string' && o.role in ROLES ? o.role : '';
  return { ok: true, status: { kind, text: chk.text, role: kind === 'note' ? '' : role } };
}

export async function setStatus(userId: string, raw: unknown, now = new Date()): Promise<{ ok: true; status: Status } | { ok: false; error: string }> {
  const c = cleanStatus(raw);
  if (!c.ok) return c;
  if (!(await hitRateLimit(`status:${userId}`, 20, 3600, now.getTime())).allowed) return { ok: false, error: 'You are changing your status very quickly. Wait a little.' };
  const db = await getDb();
  await db.run('UPDATE users SET city_status = ?, city_status_kind = ?, city_status_role = ?, city_status_at = ? WHERE id = ?', [c.status.text, c.status.kind, c.status.role, c.status.text ? nowIso(now) : null, userId]);
  return c;
}

export interface Talent {
  name: string;
  handle: string;
  text: string;
  role: string;
}

/** People who say they are open to work in this role (set in the last 30 days). */
export async function talentFor(role: RoleKey, now = new Date()): Promise<Talent[]> {
  if (!(role in ROLES)) return [];
  const db = await getDb();
  const rows = await db.all<{ name: string; handle: string; city_status: string }>(
    `SELECT name, handle, city_status FROM users WHERE city_status_kind = 'work' AND city_status_role = ? AND city_status <> '' AND city_status_at > ? AND banned_at IS NULL AND deleted_at IS NULL ORDER BY city_status_at DESC LIMIT 12`,
    [role, nowIso(new Date(now.getTime() - 30 * 86_400_000))],
  );
  return rows.map((r) => ({ name: r.name, handle: r.handle, text: r.city_status, role }));
}

export async function statusOf(userId: string): Promise<Status> {
  const db = await getDb();
  const r = await db.get<{ city_status: string | null; city_status_kind: string | null; city_status_role: string | null }>('SELECT city_status, city_status_kind, city_status_role FROM users WHERE id = ?', [userId]);
  return r ? statusFromRow(r) : NO_STATUS;
}
