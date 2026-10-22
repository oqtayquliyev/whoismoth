import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Header } from '@/components/Header.tsx';
import { Footer } from '@/components/Footer.tsx';
import { Analytics } from '@vercel/analytics/next';

export const metadata: Metadata = {
  title: { default: 'WHOISMOTH · Five honest takes on your product', template: '%s · WHOISMOTH' },
  description: 'Put your product on the table. Build a small team of five specialists, from a business analyst to a final QA, and get honest, structured takes from the people who sit down.',
};

export const viewport: Viewport = { themeColor: '#ffffff', colorScheme: 'light' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,600;12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap" />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <Header />
        <main id="main">{children}</main>
        <Footer />
        <Analytics />
      </body>
    </html>
  );
}
