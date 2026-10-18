import type { Metadata } from 'next';
import { LegalPage } from '@/components/Legal.tsx';
import { siteInfo } from '@/lib/site.ts';

export const metadata: Metadata = { title: 'Contact' };
export const dynamic = 'force-dynamic';

export default function ContactPage() {
  const s = siteInfo();
  return (
    <LegalPage title="Contact">
      {s.contactEmail ? (
        <p>
          Write to <a className="link" href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a> for support, refunds, privacy requests, or to report misuse. For a specific report, include its link.
        </p>
      ) : (
        <p>A contact address has not been published yet. The site owner sets it with CONTACT_EMAIL.</p>
      )}
      <p>WhoIsMoth is not affiliated with Instagram or Meta and cannot help with Instagram accounts.</p>
    </LegalPage>
  );
}
