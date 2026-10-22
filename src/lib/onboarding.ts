// First-run onboarding: after signing up, people say which roles they contribute as.
// The roles become their "seats you are good at" and shape the seats we suggest to them.
import { getDb, nowIso } from './db.ts';
import { isRole } from './roles.ts';

export { MAIN_ROLES } from './roles.ts';

export const MAX_SKILLS = 8;

/** Where to send someone right after they authenticate: the welcome step once, then wherever they were heading. */
export async function afterAuthPath(userId: string, next: string): Promise<string> {
  const db = await getDb();
  const u = await db.get<{ onboarded_at: string | null; skills: string }>('SELECT onboarded_at, skills FROM users WHERE id = ?', [userId]);
  const done = !u || u.onboarded_at !== null || u.skills !== '';
  return done ? next : `/welcome?next=${encodeURIComponent(next)}`;
}

export async function completeOnboarding(userId: string, roles: unknown[], now = new Date()): Promise<void> {
  const skills = [...new Set(roles.filter(isRole))].slice(0, MAX_SKILLS);
  const db = await getDb();
  await db.run('UPDATE users SET skills = ?, onboarded_at = ? WHERE id = ?', [skills.join(','), nowIso(now), userId]);
}
