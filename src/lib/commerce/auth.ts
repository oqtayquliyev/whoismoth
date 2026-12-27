// Resolves authenticated seller or anonymous preview session cookie cleanly for API routes.
import crypto from 'node:crypto';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { currentUser } from '../session.ts';
import type { OwnerContext } from './store.ts';

export const GUEST_COOKIE = 'wm_guest_key';

export async function getOwnerContext(): Promise<OwnerContext> {
  const user = await currentUser().catch(() => null);
  const jar = await cookies();
  const existing = jar.get(GUEST_COOKIE)?.value || '';
  return {
    userId: user?.id ?? null,
    sessionKey: existing,
  };
}

export async function ensureOwnerContext(): Promise<{ owner: OwnerContext; setGuestCookie?: string }> {
  const owner = await getOwnerContext();
  if (owner.userId || owner.sessionKey) {
    return { owner };
  }
  const key = `g_${crypto.randomBytes(16).toString('hex')}`;
  return {
    owner: { userId: null, sessionKey: key },
    setGuestCookie: key,
  };
}

export function attachGuestCookie(res: NextResponse, key?: string): NextResponse {
  if (!key) return res;
  res.cookies.set(GUEST_COOKIE, key, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}
