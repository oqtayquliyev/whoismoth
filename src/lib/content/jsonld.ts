// Structured data (schema.org) for public pages. Pure functions.
export const siteBase = () => (process.env.APP_URL || 'https://whoismoth.com').replace(/\/+$/, '');

export function breadcrumbs(items: [string, string][]) {
  const base = siteBase();
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map(([name, path], i) => ({ '@type': 'ListItem', position: i + 1, name, item: `${base}${path}` })),
  };
}

export function organization() {
  const base = siteBase();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: 'WhoIsMoth',
    url: base,
    logo: `${base}/icon.svg`,
    description: 'An all-in-one hiring platform: publish a project, hire every role it needs, pay once and release money role by role on approval.',
  };
}

export function website() {
  const base = siteBase();
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'WhoIsMoth',
    url: base,
    potentialAction: { '@type': 'SearchAction', target: `${base}/pros?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
  };
}

export function articleLd(a: { slug: string; title: string; description: string; published: string; updated: string; keywords: string[]; category: string }) {
  const base = siteBase();
  return {
    '@context': 'https://schema.org',
    '@type': 'BlogPosting',
    headline: a.title,
    description: a.description,
    datePublished: a.published,
    dateModified: a.updated,
    keywords: a.keywords.join(', '),
    articleSection: a.category,
    mainEntityOfPage: `${base}/blog/${a.slug}`,
    image: `${base}/blog/${a.slug}/opengraph-image`,
    author: { '@type': 'Organization', name: 'WhoIsMoth', url: base },
    publisher: { '@type': 'Organization', name: 'WhoIsMoth', logo: { '@type': 'ImageObject', url: `${base}/icon.svg` } },
  };
}

export function serviceLd(name: string, description: string, path: string, low?: number, high?: number) {
  const base = siteBase();
  return {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name,
    description,
    url: `${base}${path}`,
    serviceType: name,
    areaServed: 'Worldwide',
    provider: { '@type': 'Organization', name: 'WhoIsMoth', url: base },
    ...(low && high ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'USD', lowPrice: low, highPrice: high } } : {}),
  };
}

export const ldScript = (data: unknown) => ({ __html: JSON.stringify(data).replace(/</g, '\\u003c') });
