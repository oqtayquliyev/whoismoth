import type { Metadata, Viewport } from 'next';
import './globals.css';
import './v3.css';
import './human.css';
import './content.css';
import './motion.css';
import { organization, website, ldScript } from '@/lib/content/jsonld.ts';
import { Header } from '@/components/Header.tsx';
import { NavProgress } from '@/components/NavProgress.tsx';
import { Suspense } from 'react';
import { Footer } from '@/components/Footer.tsx';
import { LabBanner } from '@/components/LabBanner.tsx';
import { MotionProvider } from '@/components/MotionEffects.tsx';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
  title: { default: 'WhoIsMoth · Understand human capabilities. Measure human potential. Build better teams.', template: '%s · WhoIsMoth' },
  description:
    'WhoIsMoth researches human capabilities, helps people measure and develop them through behavioral assessments, and helps organizations map the roles and human capabilities their projects require.',
  applicationName: 'WhoIsMoth',
  keywords: ['human capabilities', 'future of work', 'behavioral assessments', 'workforce intelligence', 'project planner', 'hire a remote team', 'AI era roles'],
  alternates: { types: { 'application/rss+xml': '/blog/rss.xml' } },
  openGraph: {
    type: 'website',
    siteName: 'WhoIsMoth',
    title: 'WhoIsMoth · Understanding what makes humans valuable.',
    description: 'Research, measure, and develop human capabilities, explore 1,000+ professions, and build capable project teams.',
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large', 'max-snippet': -1 } },
};

export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400;12..96,500;12..96,600;12..96,700;12..96,800&family=JetBrains+Mono:wght@400;500;600&display=swap"
        />
        <script type="application/ld+json" dangerouslySetInnerHTML={ldScript([organization(), website()])} />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <LabBanner />
        <Suspense>
          <NavProgress />
        </Suspense>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <MotionProvider />
      </body>
    </html>
  );
}
