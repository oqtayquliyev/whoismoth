import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { destroySession, getSessionUser } from '@/lib/auth/core.ts';
import { env } from '@/lib/env.ts';
import { audit } from '@/lib/audit.ts';
import { cookieName, sameOrigin, sessionToken, SESSION_COOKIE } from '@/lib/http.ts';

export const runtime = 'nodejs';

export async function POST() {
  const e = env();
  if (!(await sameOrigin())) return NextResponse.redirect(`${e.appUrl}/admin`, 303);
  const token = await sessionToken();
  const user = await getSessionUser(token);
  await destroySession(token);
  (await cookies()).delete(cookieName(SESSION_COOKIE));
  if (user) await audit('auth.signed_out', user.id);
  return NextResponse.redirect(`${e.appUrl}/admin/login`, 303);
}
