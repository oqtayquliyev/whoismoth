import type { MetadataRoute } from 'next';

const appBase = () => (process.env.APP_URL || 'https://whoismoth.com').replace(/\/+$/, '');

export const dynamic = 'force-dynamic';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appBase();
  const now = new Date();
  const routes: [string, number][] = [
    ['/', 1.0],
    ['/discover', 0.9],
    ['/pricing', 0.8],
    ['/resources', 0.7],
    ['/terms', 0.2],
    ['/privacy', 0.2],
    ['/refunds', 0.2],
    ['/contact', 0.3],
  ];
  return routes.map(([p, priority]) => ({
    url: `${base}${p}`,
    lastModified: now,
    changeFrequency: p === '/' ? 'weekly' : 'monthly',
    priority,
  }));
}
