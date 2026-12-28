import { notFound } from 'next/navigation';
import Link from 'next/link';
import type { Metadata } from 'next';
import { getPublicBusinessBySlug } from '@/lib/commerce/store.ts';
import { StorefrontView } from '@/components/commerce/StorefrontView.tsx';

export const dynamic = 'force-dynamic';

const appBase = () => (process.env.APP_URL || 'https://whoismoth.com').replace(/\/+$/, '');

function safeJsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const store = await getPublicBusinessBySlug(slug);
  if (!store) return { title: 'Store not found' };

  const isDe = store.business.active_locale === 'de';
  const title = (isDe ? store.business.seo_json.titleDe : store.business.seo_json.titleEn) || store.business.brand_name;
  const description =
    (isDe ? store.business.seo_json.descriptionDe : store.business.seo_json.descriptionEn) ||
    store.business.tagline ||
    `${store.business.brand_name} online storefront`;
  const canonicalUrl = `${appBase()}/shop/${slug}`;
  const isPublished = store.business.status === 'published';

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
      languages: {
        en: canonicalUrl,
        de: canonicalUrl,
      },
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      type: 'website',
      siteName: store.business.brand_name,
    },
    robots: isPublished ? { index: true, follow: true } : { index: false, follow: false },
  };
}

export default async function ShopPreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await getPublicBusinessBySlug(slug);
  if (!store) notFound();

  const base = appBase();
  const url = `${base}/shop/${slug}`;
  const isPublished = store.business.status === 'published';

  // Structured data strictly from real store records (never inventing addresses, reviews, or ratings).
  const organizationLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: store.business.brand_name,
    url,
    description: store.business.tagline || undefined,
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: store.business.brand_name, item: url },
    ],
  };

  const productsLd =
    store.products.length > 0
      ? {
          '@context': 'https://schema.org',
          '@type': 'ItemList',
          itemListElement: store.products.map((p, idx) => ({
            '@type': 'ListItem',
            position: idx + 1,
            item: {
              '@type': 'Product',
              name: p.title,
              description: p.description,
              category: p.category,
              offers: {
                '@type': 'Offer',
                priceCurrency: store.business.currency || 'EUR',
                price: (p.retail_price_cents / 100).toFixed(2),
                availability: p.stock_qty > 0 ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
              },
            },
          })),
        }
      : null;

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(organizationLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbLd) }} />
      {productsLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: safeJsonLd(productsLd) }} />
      )}

      {!isPublished && (
        <div
          style={{
            background: '#052010',
            color: '#e2fce9',
            borderBottom: '1px solid rgba(74, 222, 128, 0.25)',
            padding: '8px 16px',
            fontSize: '0.78rem',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <span>
            <strong style={{ color: '#b8ff00', fontWeight: 500 }}>Preview mode</strong> — not accepting live payments yet.
          </span>
          <Link href={`/studio/${store.business.id}`} style={{ color: '#b8ff00', textDecoration: 'underline' }}>
            Edit store
          </Link>
        </div>
      )}

      <StorefrontView business={store.business} products={store.products} />
    </>
  );
}
