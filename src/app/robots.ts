import type { MetadataRoute } from 'next';

const appBase = () => (process.env.APP_URL || 'https://whoismoth.com').replace(/\/+$/, '');

export default function robots(): MetadataRoute.Robots {
  const base = appBase();
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: ['/admin', '/api/', '/dashboard', '/studio/', '/settings', '/account', '/verify', '/reset', '/check-email'],
      },
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}
