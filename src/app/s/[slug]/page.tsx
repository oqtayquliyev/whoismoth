import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { getPublicBusinessBySlug } from '@/lib/commerce/store.ts';
import { StorefrontView } from '@/components/commerce/StorefrontView.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const store = await getPublicBusinessBySlug(slug);
  if (!store) return { title: 'Store not found' };
  const isDe = store.business.active_locale === 'de';
  return {
    title: isDe ? store.business.seo_json.titleDe : store.business.seo_json.titleEn,
    description: isDe ? store.business.seo_json.descriptionDe : store.business.seo_json.descriptionEn,
    alternates: {
      languages: {
        en: `/s/${slug}`,
        de: `/s/${slug}`,
      },
    },
  };
}

export default async function PublicStorePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const store = await getPublicBusinessBySlug(slug);
  if (!store) notFound();
  return <StorefrontView business={store.business} products={store.products} />;
}
