import type { Metadata, Viewport } from 'next';
import './globals.css';
import './v3.css';
import './human.css';
import './content.css';
import { organization, website, ldScript } from '@/lib/content/jsonld.ts';
import { Header } from '@/components/Header.tsx';
import { NavProgress } from '@/components/NavProgress.tsx';
import { Suspense } from 'react';
import { Footer } from '@/components/Footer.tsx';
import { LabBanner } from '@/components/LabBanner.tsx';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
  title: { default: 'WhoIsMoth · Hire a whole team for your project, paid on approval', template: '%s · WhoIsMoth' },
  description:
    'The all-in-one hiring platform for the AI era. Publish a project, add every role it needs with its own brief and budget, pay once, and release money role by role when you approve the work. Professionals apply free.',
  applicationName: 'WhoIsMoth',
  keywords: ['hire freelancers', 'hire a remote team', 'Upwork alternative', 'Toptal alternative', 'freelance platform', 'project-based hiring', 'AI roles'],
  alternates: { types: { 'application/rss+xml': '/blog/rss.xml' } },
  openGraph: {
    type: 'website',
    siteName: 'WhoIsMoth',
    title: 'WhoIsMoth · One project. Every role. Paid on approval.',
    description: 'Build the team your project needs: a brief and budget per role, one checkout, and each person paid when you approve their part.',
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
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600;700&display=swap" />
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
      </body>
    </html>
  );
}
