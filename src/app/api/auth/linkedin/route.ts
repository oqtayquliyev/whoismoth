// Starts "Continue with LinkedIn": state lives in a short-lived HttpOnly cookie.
import { NextResponse } from 'next/server';
import { env } from '@/lib/env.ts';
import { linkedinAuthUrl } from '@/lib/auth.ts';
import { randomId } from '@/lib/crypto.ts';
import { safeNext } from '@/lib/session.ts';

export const runtime = 'nodejs';
const isProd = process.env.NODE_ENV === 'production';
const OAUTH_COOKIE = isProd ? '__Host-wm_oauth_li' : 'wm_oauth_li';

export async function GET(req: Request) {
  const e = env();
  if (!e.linkedin) return NextResponse.redirect(new URL('/login?error=linkedin_off', e.appUrl));
  const next = safeNext(new URL(req.url).searchParams.get('next'));
  const state = randomId(24);
  const res = NextResponse.redirect(linkedinAuthUrl(e, state));
  res.cookies.set(OAUTH_COOKIE, JSON.stringify({ state, next }), { httpOnly: true, secure: isProd, sameSite: 'lax', path: '/', maxAge: 600 });
  return res;
}
