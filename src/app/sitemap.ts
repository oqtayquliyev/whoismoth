import type { MetadataRoute } from 'next';
import { getDb } from '@/lib/db.ts';

const appBase = () => (process.env.APP_URL || 'https://whoismoth.com').replace(/\/+$/, '');

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appBase();
  const now = new Date();
  const routes: [string, number][] = [
    ['/', 1.0],
    ['/discover', 0.95],
    ['/trends', 0.9],
    ['/opportunities', 0.85],
    ['/pricing', 0.8],
    ['/resources', 0.7],
    ['/terms', 0.2],
    ['/privacy', 0.2],
    ['/refunds', 0.2],
    ['/contact', 0.3],
  ];

  const entries: MetadataRoute.Sitemap = routes.map(([p, priority]) => ({
    url: `${base}${p}`,
    lastModified: now,
    changeFrequency: p === '/' || p === '/discover' || p === '/trends' ? 'daily' : 'monthly',
    priority,
  }));

  try {
    const db = await getDb();
    const published = await db.all<{ slug: string; updated_at: string }>(
      "SELECT slug, updated_at FROM wm_businesses WHERE status = 'published' ORDER BY updated_at DESC LIMIT 500",
    );
    for (const s of published) {
      entries.push({
        url: `${base}/shop/${encodeURIComponent(s.slug)}`,
        lastModified: s.updated_at ? new Date(s.updated_at) : now,
        changeFrequency: 'weekly',
        priority: 0.7,
      });
    }
  } catch {
    // Keep core sitemap working even if database is unreachable during build
  }

  return entries;
}
