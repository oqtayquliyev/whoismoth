// Consumes a sign-in link. Reached by a POST from /admin/login/confirm so that
// email link scanners (which issue GETs) cannot burn the one-time token.
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { consumeLoginToken, isAllowlisted, SESSION_TTL_MS } from '@/lib/auth/core.ts';
import { env } from '@/lib/env.ts';
import { audit } from '@/lib/audit.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { clientKey, cookieName, sameOrigin, SESSION_COOKIE } from '@/lib/http.ts';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const e = env();
  const back = (q: string) => NextResponse.redirect(`${e.appUrl}/admin/login?${q}`, 303);
  if (!(await sameOrigin())) return back('error=origin');
  if (!(await hitRateLimit(await clientKey('login_confirm'), 20, 3600)).allowed) return back('error=rate');

  const form = await req.formData().catch(() => null);
  const result = await consumeLoginToken(form?.get('token'));
  if (!result) return back('error=expired');

  const jar = await cookies();
  jar.set(cookieName(SESSION_COOKIE), result.sessionToken, {
    httpOnly: true,
    secure: e.isProduction,
    sameSite: 'lax',
    path: '/',
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
  await audit(isAllowlisted(result.user.email, e.adminEmails) ? 'auth.admin_signed_in' : 'security.unlisted_sign_in', result.user.id);
  return NextResponse.redirect(`${e.appUrl}/admin`, 303);
}
