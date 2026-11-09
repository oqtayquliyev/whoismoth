import type { MetadataRoute } from 'next';
const appBase = () => (process.env.APP_URL || 'https://whoismoth.com').replace(/\/+$/, '');
import { industries, liveCounts } from '@/lib/roleMarket.ts';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appBase();
  const now = new Date();
  const pages: [string, number, MetadataRoute.Sitemap[number]['changeFrequency']][] = [
    ['/', 1, 'daily'],
    ['/freelance-jobs', 0.9, 'daily'],
    ['/hire-freelancers', 0.9, 'weekly'],
    ['/tables', 0.9, 'hourly'],
    ['/human-jobs', 0.8, 'weekly'],
    ['/pros', 0.7, 'daily'],
    ['/how-it-works', 0.6, 'monthly'],
    ['/pricing', 0.6, 'monthly'],
    ['/terms', 0.2, 'yearly'],
    ['/privacy', 0.2, 'yearly'],
    ['/refunds', 0.2, 'yearly'],
    ['/contact', 0.3, 'yearly'],
  ];
  let market: MetadataRoute.Sitemap = [];
  try {
    market = industries(await liveCounts()).map((i) => ({ url: `${base}/human-jobs?industry=${i.slug}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.5 }));
  } catch {
    market = [];
  }
  return [...pages.map(([p, priority, changeFrequency]) => ({ url: `${base}${p}`, lastModified: now, changeFrequency, priority })), ...market];
}
