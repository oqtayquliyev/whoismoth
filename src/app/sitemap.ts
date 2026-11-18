import type { MetadataRoute } from 'next';
const appBase = () => (process.env.APP_URL || 'https://whoismoth.com').replace(/\/+$/, '');
import { industries, liveCounts, remoteRoles } from '@/lib/roleMarket.ts';
import { ARTICLES } from '@/lib/content/articles.ts';
import { HIRE_ROLES } from '@/lib/content/hireRoles.ts';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = appBase();
  const now = new Date();
  const pages: [string, number, MetadataRoute.Sitemap[number]['changeFrequency']][] = [
    ['/', 1, 'daily'],
    ['/hire', 0.9, 'weekly'],
    ['/freelance-jobs', 0.9, 'daily'],
    ['/hire-freelancers', 0.9, 'weekly'],
    ['/compare', 0.9, 'monthly'],
    ['/blog', 0.8, 'weekly'],
    ['/tables', 0.9, 'hourly'],
    ['/human-jobs', 0.8, 'weekly'],
    ['/human-jobs/roles', 0.7, 'weekly'],
    ['/human-jobs/capabilities', 0.6, 'weekly'],
    ['/human-jobs/future', 0.6, 'weekly'],
    ['/human-jobs/industries', 0.6, 'weekly'],
    ['/pros', 0.7, 'daily'],
    ['/how-it-works', 0.7, 'monthly'],
    ['/pricing', 0.7, 'monthly'],
    ['/terms', 0.2, 'yearly'],
    ['/privacy', 0.2, 'yearly'],
    ['/refunds', 0.2, 'yearly'],
    ['/contact', 0.3, 'yearly'],
  ];
  const content: MetadataRoute.Sitemap = [
    ...ARTICLES.map((a) => ({ url: `${base}/blog/${a.slug}`, lastModified: new Date(`${a.updated}T12:00:00Z`), changeFrequency: 'monthly' as const, priority: a.category === 'Comparisons' ? 0.8 : 0.7 })),
    ...HIRE_ROLES.map((r) => ({ url: `${base}/hire/${r.slug}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
  // Role Market detail pages (one per remote role), so each role's outlook page can be found.
  const roleIds = [...new Map(remoteRoles().map((r) => [r.title.toLowerCase(), r.id])).values()];
  const rolePages: MetadataRoute.Sitemap = roleIds.map((id) => ({ url: `${base}/human-jobs?role=${id}`, lastModified: now, changeFrequency: 'monthly' as const, priority: 0.4 }));
  let market: MetadataRoute.Sitemap = [];
  try {
    market = industries(await liveCounts()).map((i) => ({ url: `${base}/human-jobs?industry=${i.slug}`, lastModified: now, changeFrequency: 'weekly' as const, priority: 0.5 }));
  } catch {
    market = [];
  }
  return [...pages.map(([p, priority, changeFrequency]) => ({ url: `${base}${p}`, lastModified: now, changeFrequency, priority })), ...content, ...market, ...rolePages];
}
