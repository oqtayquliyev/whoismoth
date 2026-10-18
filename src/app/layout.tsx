import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SiteNav } from '@/components/SiteNav.tsx';
import { SiteFooter } from '@/components/SiteFooter.tsx';

export const metadata: Metadata = {
  title: { default: 'WhoIsMoth — Notice the signals.', template: '%s · WhoIsMoth' },
  description: 'Explore Instagram recommendation patterns you observe and see which profiles recur. Experimental signals, not proof of a follow.',
  robots: { index: true, follow: true },
};

export const viewport: Viewport = { themeColor: '#1C1B20', colorScheme: 'dark' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Gloock&family=Instrument+Sans:wght@400;500;600&display=swap"
        />
      </head>
      <body>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:bg-ivory focus:px-3 focus:py-2 focus:text-ink">
          Skip to content
        </a>
        <SiteNav />
        <main id="main">{children}</main>
        <SiteFooter />
      </body>
    </html>
  );
}
