import type { Metadata } from 'next';
import { Contact, LegalPage, Operator, ReviewFlag } from '@/components/Legal.tsx';
import { getSettings } from '@/lib/settings.ts';

export const metadata: Metadata = { title: 'Privacy Policy' };
export const dynamic = 'force-dynamic';

export default async function Privacy() {
  const days = (await getSettings()).retentionDays;
  return (
    <LegalPage title="Privacy Policy">
      <p>
        This policy explains what WhoIsMoth collects, why, how long it is kept and what you can do about it. WhoIsMoth is operated by <Operator />. WhoIsMoth is an independent service and is not affiliated with, endorsed by, or operated by Instagram or Meta.
      </p>
      <ReviewFlag>
        Review needed: this policy was drafted without legal advice. Depending on where you operate and who your users are (for example the EU/UK GDPR, California CCPA/CPRA, or other national laws), you may need a named controller, a legal basis for each purpose, a representative, and specific rights wording. Have it reviewed before launch.
      </ReviewFlag>

      <h2>What WhoIsMoth processes</h2>
      <p>WhoIsMoth does process personal data. Usernames and follower counts describe real people, even when they are publicly visible. Specifically:</p>
      <ul>
        <li><strong>The username you analyze</strong>, normalized to lowercase.</li>
        <li><strong>Observations you record</strong>: usernames you saw in recommendation lists, their order, any follower counts you typed, where you saw them and when. These come from you; WhoIsMoth does not collect them from Instagram.</li>
        <li><strong>Computed results</strong>: scores, rankings and explanations derived from your observations.</li>
        <li><strong>An anonymous browser identifier</strong>: a random value in a cookie that ties reports to your browser. We store only a keyed hash of it.</li>
        <li><strong>Payment records</strong>: the Gumroad sale ID, product, amount, currency and refund status, plus the report the purchase unlocked. We do not receive or store card numbers.</li>
        <li><strong>Rate-limit counters</strong>: short-lived, keyed hashes of your IP address used to prevent abuse. Raw IP addresses are not stored by WhoIsMoth, though our hosting provider may log them.</li>
        <li><strong>Administrator accounts</strong>: the verified email address of the site administrator and their sign-in sessions.</li>
      </ul>
      <p>WhoIsMoth never asks for, and you should never enter, an Instagram password, session cookie, access token, or private messages.</p>

      <h2>Why it is processed</h2>
      <ul>
        <li>To produce the report you asked for and show it back to you.</li>
        <li>To verify payment with Gumroad and unlock the right report.</li>
        <li>To prevent abuse, through rate limits and security logs.</li>
      </ul>
      <p>We do not sell data, run advertising trackers, or use your observations to build profiles across reports.</p>

      <h2>What WhoIsMoth can and cannot establish</h2>
      <p>
        Results describe which accounts recurred in the recommendation lists you recorded. They cannot establish whether anyone follows anyone, when a follow happened, or the nature of any relationship. Public information can still raise privacy concerns, so please use WhoIsMoth with care and in line with our Terms.
      </p>

      <h2>How long data is kept</h2>
      <ul>
        <li>Reports, observations and results are deleted automatically {days} days after the report is created, or sooner if you delete the report.</li>
        <li>Payment records are kept for bookkeeping and tax purposes. When a report is deleted, the payment record loses its link to it.</li>
        <li>Records of incoming payment notifications are deleted after 90 days.</li>
        <li>Rate-limit counters are deleted within a day.</li>
      </ul>

      <h2>Deleting your data</h2>
      <p>
        You can delete a report at any time with “Delete report” on the report page. Because reports are tied to a browser rather than an account, we may not be able to identify your data from an email alone; include the report link when you write to <Contact />. If you appear in someone else’s observations and want that data removed, contact us with the username concerned and we will delete matching report data we can find.
      </p>

      <h2>Third parties that process data</h2>
      <ul>
        <li><strong>Gumroad</strong> runs checkout and processes your payment under its own privacy policy.</li>
        <li><strong>Resend</strong> (if configured) delivers sign-in emails to the administrator.</li>
        <li><strong>Google Fonts</strong> serves the site’s typefaces, so your browser contacts Google’s servers when pages load.</li>
        <li><strong>Our hosting provider</strong> runs the servers and may keep standard access logs.</li>
      </ul>

      <h2>Cookies</h2>
      <p>WhoIsMoth uses two strictly necessary cookies: the anonymous report cookie described above, and a sign-in cookie for administrators. There are no analytics or advertising cookies.</p>

      <h2>Security</h2>
      <p>Reports are readable only by the browser that created them; locked results are withheld by the server, not merely hidden on screen. No system is perfectly secure, and WhoIsMoth has not been independently audited.</p>

      <h2>Contact</h2>
      <p>Questions or requests: <Contact />.</p>
    </LegalPage>
  );
}
