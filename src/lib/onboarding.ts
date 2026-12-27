// First run. After authentication, send sellers straight to their Whoismoth dashboard (or requested next path).
import { getDb, nowIso } from './db.ts';
import { isRole } from './roles.ts';

export { MAIN_ROLES } from './roles.ts';

export const MAX_SKILLS = 8;

export async function afterAuthPath(userId: string, next: string): Promise<string> {
  if (next && next !== '/' && !next.startsWith('/welcome') && !next.startsWith('/tables')) {
    return next;
  }
  const db = await getDb();
  const u = await db.get<{ id: string }>('SELECT id FROM users WHERE id = ?', [userId]);
  if (!u) return '/dashboard';
  return '/dashboard';
}

/** Kept for compatibility with legacy callers. */
export async function completeOnboarding(userId: string, roles: unknown[], now = new Date()): Promise<void> {
  const skills = [...new Set(roles.filter(isRole))].slice(0, MAX_SKILLS);
  const db = await getDb();
  await db.run(
    "UPDATE users SET skills = ?, onboarded_at = ?, account_type = CASE WHEN account_type = '' THEN 'client' ELSE account_type END WHERE id = ?",
    [skills.join(','), nowIso(now), userId],
  );
}
