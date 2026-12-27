import type { Metadata, Viewport } from 'next';
import './globals.css';
import './whoismoth.css';
import { Header } from '@/components/Header.tsx';
import { Footer } from '@/components/Footer.tsx';
import { NavProgress } from '@/components/NavProgress.tsx';
import { Suspense } from 'react';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL || 'http://localhost:3000'),
  title: {
    default: 'Whoismoth — One idea. One complete business.',
    template: '%s · Whoismoth',
  },
  description:
    'Turn one product or market idea into a launch-ready online store with brand directions, DE/EN localization, unit economics, and launch checks.',
  applicationName: 'Whoismoth',
  openGraph: {
    type: 'website',
    siteName: 'Whoismoth',
    title: 'Whoismoth — One idea. One complete business.',
    description:
      'Turn one product or market idea into a launch-ready online store in minutes.',
  },
  twitter: { card: 'summary_large_image' },
  robots: { index: true, follow: true },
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
          href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,300;9..144,400;9..144,500;9..144,600&family=JetBrains+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap"
        />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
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
