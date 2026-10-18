import type { Metadata } from 'next';
import { Contact, LegalPage, ReviewFlag } from '@/components/Legal.tsx';

export const metadata: Metadata = { title: 'Refund Policy' };
export const dynamic = 'force-dynamic';

export default function Refunds() {
  return (
    <LegalPage title="Refund Policy">
      <ReviewFlag>
        Owner decision: the 14-day window below is a suggested default. Some jurisdictions give consumers statutory withdrawal or refund rights for digital content (for example in the EU and UK) that may require specific consent wording at checkout. Confirm the policy and your Gumroad settings match.
      </ReviewFlag>
      <h2>When you can get a refund</h2>
      <ul>
        <li>You paid but the report did not unlock within a reasonable time.</li>
        <li>You were charged more than once for the same report.</li>
        <li>The report did not work as described on the site.</li>
      </ul>
      <p>Ask within 14 days of purchase. Because results are experimental and depend on the observations you record, disagreeing with a ranking is not by itself grounds for a refund, but write to us anyway and we will look at it.</p>

      <h2>How to ask</h2>
      <p>Email <Contact /> with your Gumroad receipt email and the report link. Refunds are issued through Gumroad to the original payment method; how long they take depends on your bank.</p>

      <h2>What happens after a refund</h2>
      <p>A refunded or disputed purchase no longer unlocks the report. The report returns to its free view.</p>

      <h2>Cancelled checkouts</h2>
      <p>If you leave Gumroad before paying, nothing is charged and your report is unchanged.</p>
    </LegalPage>
  );
}
