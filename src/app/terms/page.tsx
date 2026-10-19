import type { Metadata } from 'next';
import Link from 'next/link';
import { Contact, LegalPage, Operator, ReviewFlag } from '@/components/Legal.tsx';
import { siteInfo } from '@/lib/site.ts';

export const metadata: Metadata = { title: 'Terms of Service' };
export const dynamic = 'force-dynamic';

export default function Terms() {
  const s = siteInfo();
  return (
    <LegalPage title="Terms of Service">
      <p>These terms govern your use of WhoIsMoth, operated by <Operator />. By using WhoIsMoth you agree to them.</p>
      <ReviewFlag>
        Review needed: governing law, venue, liability limits, consumer-rights carve-outs and the minimum user age depend on your jurisdiction{s.jurisdiction ? ` (${s.jurisdiction})` : ''} and your customers’. Have these terms reviewed by a qualified lawyer before launch.
      </ReviewFlag>

      <h2>What WhoIsMoth is</h2>
      <p>
        WhoIsMoth ranks accounts that recur in recommendation lists you record yourself. It is an independent service, not affiliated with, endorsed by, or operated by Instagram or Meta. It does not access private following lists, private messages, or any non-public Instagram data.
      </p>

      <h2>Experimental results</h2>
      <p>
        The Recommendation evidence score is an experimental heuristic based only on the suggestion captures you record. It has not been validated, is not a probability, and may be wrong. A recommendation or a high score is not confirmation that anyone followed anyone, recently or at all, and says nothing reliable about relationships or private behaviour. You must not rely on results to make decisions about another person.
      </p>

      <h2>Acceptable use</h2>
      <p>You agree not to use WhoIsMoth to:</p>
      <ul>
        <li>stalk, harass, threaten, intimidate, or monitor a person who has not agreed to it, including a current or former partner;</li>
        <li>make accusations, or take action against anyone, based on results;</li>
        <li>record data you cannot legitimately see, or submit passwords, cookies, tokens, or private messages;</li>
        <li>automate requests, scrape WhoIsMoth, or try to bypass rate limits or access controls;</li>
        <li>break the law or Instagram’s terms.</li>
      </ul>
      <p>We may delete reports and refuse service where we believe these rules are broken.</p>

      <h2>Your account and reports</h2>
      <p>Reports are tied to your browser. If you clear cookies or switch devices, you may lose access to a report; we cannot restore it without the original browser. Reports are deleted after the retention period described in the Privacy Policy.</p>

      <h2>Payment</h2>
      <p>
        Unlocking a report costs a one-time fee, currently shown on the site, charged by Gumroad. The fee applies to one report. Access is granted only after Gumroad confirms the sale to our server. Refunds are covered by the <Link className="link" href="/refunds">Refund Policy</Link>.
      </p>

      <h2>No warranty</h2>
      <p>WhoIsMoth is provided “as is” and “as available”. To the extent the law allows, we disclaim warranties of accuracy, fitness for a purpose, and uninterrupted availability.</p>

      <h2>Limitation of liability</h2>
      <p>To the extent the law allows, our total liability for any claim relating to WhoIsMoth is limited to the amount you paid for the report concerned. Nothing in these terms limits rights you have under consumer protection law that cannot be waived.</p>

      <h2>Changes</h2>
      <p>We may update these terms. Material changes will be shown on this page with a new date.</p>

      <h2>Contact</h2>
      <p><Contact /></p>
    </LegalPage>
  );
}
