import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { env } from '@/lib/env.ts';
import { exchangeLinkedinCode, signInWithProvider, sameState } from '@/lib/auth.ts';
import { startSession, clientKey } from '@/lib/session.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { audit } from '@/lib/audit.ts';

export const runtime = 'nodejs';
const OAUTH_COOKIE = process.env.NODE_ENV === 'production' ? '__Host-wm_oauth_li' : 'wm_oauth_li';

export async function GET(req: Request) {
  const e = env();
  const url = new URL(req.url);
  const fail = (code: string) => NextResponse.redirect(new URL(`/login?error=${code}`, e.appUrl));
  if (!(await hitRateLimit(await clientKey('linkedin'), 20, 600)).allowed) return fail('slow');
  const jar = await cookies();
  let saved: { state?: string; next?: string } = {};
  try {
    saved = JSON.parse(jar.get(OAUTH_COOKIE)?.value ?? '{}');
  } catch {
    saved = {};
  }
  jar.delete(OAUTH_COOKIE);
  const code = url.searchParams.get('code');
  if (!code || !sameState(url.searchParams.get('state'), saved.state)) return fail('linkedin_state');
  const profile = await exchangeLinkedinCode(e, code);
  if (!profile) return fail('linkedin_failed');
  const r = await signInWithProvider('linkedin', profile);
  if (!r.ok) return fail(r.error === 'banned' ? 'banned' : 'linkedin_unverified');
  if (r.created) await audit('user.created', r.userId, { provider: 'linkedin' });
  await startSession(r.userId);
  return NextResponse.redirect(new URL(r.created ? '/settings?welcome=1' : saved.next || '/', e.appUrl));
}
