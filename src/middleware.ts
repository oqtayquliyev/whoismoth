import { NextRequest, NextResponse } from 'next/server';

const RESERVED_SUBDOMAINS = new Set(['www', 'app', 'api', 'admin', 'mail', 'static', 'assets']);

function extractStoreSubdomain(rawHost: string): string | null {
  const host = rawHost.split(':')[0].toLowerCase().trim();
  if (!host) return null;

  // Production wildcard domain: <slug>.whoismoth.com
  if (host.endsWith('.whoismoth.com')) {
    const sub = host.slice(0, -'.whoismoth.com'.length);
    if (!sub || sub.includes('.') || RESERVED_SUBDOMAINS.has(sub)) return null;
    if (!/^[a-z0-9-]+$/.test(sub)) return null;
    return sub;
  }

  // Local development wildcard testing: <slug>.localhost
  if (host.endsWith('.localhost')) {
    const sub = host.slice(0, -'.localhost'.length);
    if (!sub || sub.includes('.') || RESERVED_SUBDOMAINS.has(sub)) return null;
    if (!/^[a-z0-9-]+$/.test(sub)) return null;
    return sub;
  }

  return null;
}

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;

  // Skip internal Next.js assets, API endpoints, public images, and already-routed /s/* paths
  if (
    pathname.startsWith('/_next/') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/images/') ||
    pathname.startsWith('/s/') ||
    pathname === '/favicon.ico' ||
    pathname === '/robots.txt'
  ) {
    return NextResponse.next();
  }

  const host = req.headers.get('host') || '';
  const slug = extractStoreSubdomain(host);
  if (!slug) {
    return NextResponse.next();
  }

  const url = req.nextUrl.clone();
  url.pathname = pathname === '/' ? `/s/${slug}` : `/s/${slug}${pathname}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
