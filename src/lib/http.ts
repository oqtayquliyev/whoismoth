// Request helpers for route handlers and server components (Next.js only).
import 'server-only';
import { cookies, headers } from 'next/headers';
import { NextResponse } from 'next/server';
import { keyedHash, randomId } from './crypto.ts';
import { env } from './env.ts';
import { checkAdmin, type SessionUser } from './auth/core.ts';

export const VISITOR_COOKIE = 'wm_vid';
export const SESSION_COOKIE = 'wm_session';
const isProd = process.env.NODE_ENV === 'production';
const COOKIE_PREFIX = isProd ? '__Host-' : '';

export function cookieName(base: string): string {
  return COOKIE_PREFIX + base;
}

export function json(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

/** Safe, user-facing error: a stable code plus a plain-language message. Never includes internals. */
export function fail(status: number, code: string, message: string, extra: Record<string, unknown> = {}): NextResponse {
  return NextResponse.json({ error: { code, message, ...extra } }, { status });
}

/** CSRF defence for cookie-authenticated mutations: the Origin must be our own. */
export async function sameOrigin(): Promise<boolean> {
  const h = await headers();
  const origin = h.get('origin');
  if (!origin) return false;
  try {
    const o = new URL(origin);
    const app = new URL(env().appUrl);
    if (o.host === app.host && o.protocol === app.protocol) return true;
    // Allow the request's own host in development (e.g. 127.0.0.1 vs localhost).
    return !isProd && o.host === h.get('host');
  } catch {
    return false;
  }
}

/** Rate-limit key for the caller. Uses the first X-Forwarded-For hop (set by your proxy); only a keyed hash is used. */
export async function clientKey(scope: string): Promise<string> {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') || '').split(',')[0].trim() || h.get('x-real-ip') || 'unknown';
  return `${scope}:${keyedHash(ip).slice(0, 32)}`;
}

/** Visitor hash from the anonymous cookie, or null. */
export async function visitorHash(): Promise<string | null> {
  const jar = await cookies();
  const raw = jar.get(cookieName(VISITOR_COOKIE))?.value;
  if (!raw || !/^[A-Za-z0-9_-]{30,64}$/.test(raw)) return null;
  return keyedHash(raw);
}

/** Returns the visitor hash, creating the cookie if needed (route handlers only). */
export async function ensureVisitorHash(): Promise<string> {
  const existing = await visitorHash();
  if (existing) return existing;
  const raw = randomId(32);
  const jar = await cookies();
  jar.set(cookieName(VISITOR_COOKIE), raw, {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
  });
  return keyedHash(raw);
}

export async function sessionToken(): Promise<string | null> {
  const jar = await cookies();
  return jar.get(cookieName(SESSION_COOKIE))?.value ?? null;
}

/** Admin gate for API routes. Returns the user, or a 401/403 response. */
export async function requireAdminApi(): Promise<{ user: SessionUser } | { response: NextResponse }> {
  const check = await checkAdmin(await sessionToken(), env().adminEmails);
  if (check.ok) return { user: check.user };
  return {
    response: check.status === 401 ? fail(401, 'unauthenticated', 'Sign in to continue.') : fail(403, 'forbidden', 'This account is not authorized.'),
  };
}

export async function readJson<T = Record<string, unknown>>(req: Request, maxBytes = 32_000): Promise<T | null> {
  const text = await req.text();
  if (text.length > maxBytes) return null;
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' ? (v as T) : null;
  } catch {
    return null;
  }
}
