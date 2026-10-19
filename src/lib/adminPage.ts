// Server-side gate for admin pages. Every admin page calls requireAdminPage()
// before reading any data; the layout alone is not trusted for authorization.
import 'server-only';
import { redirect } from 'next/navigation';
import { checkAdmin } from './auth/core.ts';
import { authConfigured, env } from './env.ts';
import { sessionToken } from './http.ts';

export async function requireAdminPage() {
  const e = env();
  if (!authConfigured(e)) redirect('/admin/setup');
  const check = await checkAdmin(await sessionToken(), e.adminEmails);
  if (!check.ok) redirect(check.status === 401 ? '/admin/login' : '/admin/login?error=forbidden');
  return check.user;
}
