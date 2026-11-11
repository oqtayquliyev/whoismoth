import type { Metadata, Viewport } from 'next';
import './globals.css';
import './v3.css';
import './human.css';
import { Header } from '@/components/Header.tsx';
import { NavProgress } from '@/components/NavProgress.tsx';
import { Suspense } from 'react';
import { Footer } from '@/components/Footer.tsx';
import { LabBanner } from '@/components/LabBanner.tsx';
import { Analytics } from '@vercel/analytics/next';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
  title: { default: 'WhoIsMoth · Build a team around your project', template: '%s · WhoIsMoth' },
  description: 'Publish a project, add the roles it needs, give each role its own brief and budget, and pay each professional when their work is approved.',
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
        <Analytics />
      </body>
    </html>
  );
}
