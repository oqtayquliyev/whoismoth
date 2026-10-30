import Link from 'next/link';
import type { Metadata } from 'next';
import { ROLES, ROLE_KEYS } from '@/lib/roles.ts';
import { LEVELS, BADGE_REQUIRED_ABOVE_CENTS } from '@/lib/trust.ts';
import { getPricing } from '@/lib/settings.ts';

export const metadata: Metadata = {
  title: 'How it works',
  description: 'How a table works on WhoIsMoth: who does what, how reviewers get paid, how disputes are settled and how trust is earned.',
};
export const dynamic = 'force-dynamic';

const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => (
  <li>
    <span className="how-n">{n}</span>
    <div>
      <b>{title}</b>
      <p>{children}</p>
    </div>
  </li>
);

export default async function HowItWorks() {
  const tiers = (await getPricing()).feeTiers;
  const fees = tiers.map((t, i) => `${t.clientPct}%${i === 0 ? (tiers[1] ? ` below $${(tiers[1].fromCents / 100).toLocaleString('en-US')}` : '') : ` from $${(t.fromCents / 100).toLocaleString('en-US')}`}`).join(', ');
  return (
    <div className="wrap wrap-narrow section page-cols" style={{ gap: 44 }}>
      <header className="stack span-all" style={{ ['--gap' as string]: '10px' }}>
        <h1 className="h1">How WhoIsMoth works</h1>
        <p className="lead">
          A client puts a product on a table, sets one budget from $25 and decides how it is shared between 3 to 5 seats. Specialists take a seat, write one structured take, and get paid when the creator approves it. Every step has a clock and a written rule, so neither side is left waiting or guessing.
        </p>
        <div className="row row-wrap" style={{ ['--gap' as string]: '10px' }}>
          <Link className="btn btn-ember" href="/submit">Put a product on the table</Link>
          <Link className="btn" href="/spin">Sit at a table</Link>
        </div>
      </header>

      <section className="stack span-all" style={{ ['--gap' as string]: '14px' }} aria-labelledby="creators">
        <h2 id="creators" className="h2">If you have a product</h2>
        <ol className="how" style={{ margin: 0 }}>
          <Step n={1} title="Set up the table">
            Pick the roles you need (3 to 5), choose a budget (a fixed amount, or your own from $25, no upper limit) and share it between the seats. You can change the split later. We show a fair floor per role. Choose whether roles work <b>all at once</b> or <b>in order</b>, where each starts after the one before is approved and reads their summary first.
          </Step>
          <Step n={2} title="Pay the budget">
            You pay the budget plus a service fee, and professionals keep the rest of their seat price after the same fee: {fees}. Bigger budgets pay less. Seats open when payment is confirmed. Big budgets start with a deposit; the rest is paid once the work is done, and approved rewards beyond the deposit are released then. Every table is paid: there are no free tables. Security tester seats also need you to prove you own the domain once, with a DNS record, a file or a meta tag.
          </Step>
          <Step n={3} title="Reviewers take seats">
            Matching reviewers get an alert. Each reviewer holds a seat for up to 48 hours. You get a fill-time estimate, and can invite people by link or invite a saved reviewer again. You can message each reviewer privately; emails and phone numbers are hidden automatically.
          </Step>
          <Step n={4} title="Decide on each take">
            Approve, ask for a revision, or reject for one of the published reasons. Disagreeing with an opinion is not a reason. If you do nothing, the take approves itself after <b>5 days</b>, and you can extend that once by 3 days.
          </Step>
          <Step n={5} title="Unfilled seats come back to you">
            After the deadline, money for empty seats returns as platform credit that can fund your next table, or as a cash refund on request. A table with no takers gets one automatic 3-day extension first. Nobody hired yet? Cancel the table for a full refund.
          </Step>
        </ol>
      </section>

      <section className="stack span-all" style={{ ['--gap' as string]: '14px' }} aria-labelledby="reviewers">
        <h2 id="reviewers" className="h2">If you are the specialist</h2>
        <ol className="how" style={{ margin: 0 }}>
          <Step n={1} title="Pick your seats">
            Choose the roles you are good at in Settings. Spin for a seat or browse tables and filter by role, price and deadline.
          </Step>
          <Step n={2} title="Take the seat and read the terms">
            The terms are fixed when you accept: how AI may be used, what evidence is needed, and the definition of done. Stuck? Pause your hold clock and ask the creator (up to 5 days).
          </Step>
          <Step n={3} title="Write one structured take">
            Say what you tested and what is opinion. Tick every item of the definition of done, optionally add an evidence screenshot, then submit.
          </Step>
          <Step n={4} title="Get paid">
            When your take is approved the reward enters a short <b>clearing window</b> so refunds and fraud can be caught, then becomes payable. Payouts go out every Friday for balances of $20 or more, once your legal name and country are in Settings.
          </Step>
        </ol>
      </section>

      <section className="stack span-all" style={{ ['--gap' as string]: '14px' }} aria-labelledby="roles">
        <h2 id="roles" className="h2">The seats</h2>
        <div className="seat-grid">
          {ROLE_KEYS.map((r) => (
            <div key={r} className="card card-tight stack" style={{ ['--gap' as string]: '4px' }}>
              <p className="strong">
                <span className="role-dot" style={{ background: ROLES[r].color }} /> {ROLES[r].name}
              </p>
              <p className="small muted">{ROLES[r].asks}</p>
              <p className="tiny muted">About {ROLES[r].minutes} minutes</p>
            </div>
          ))}
        </div>
      </section>

      <section className="stack" style={{ ['--gap' as string]: '14px' }} aria-labelledby="trust">
        <h2 id="trust" className="h2">Trust is earned, not claimed</h2>
        <p className="muted">Everyone starts as New. Levels come from real behaviour, and they set how many seats you can hold, how large a seat you can offer, and how fast money clears.</p>
        <div className="dt-wrap">
          <table className="dt">
            <thead>
              <tr>
                <th>Level</th>
                <th>How you get there</th>
                <th className="r">Seats held</th>
                <th className="r">Money clears</th>
                <th className="r">Payout cap / 7 days</th>
              </tr>
            </thead>
            <tbody>
              {Object.values(LEVELS).map((l) => (
                <tr key={l.label}>
                  <td className="strong">{l.label}</td>
                  <td>{l.blurb}</td>
                  <td className="r num">{l.limits.maxHolds}</td>
                  <td className="r num">{l.limits.clearingDays} days</td>
                  <td className="r num">{l.limits.weeklyPayoutCents === null ? 'No cap' : `$${l.limits.weeklyPayoutCents / 100}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="small muted">
          Seats above ${BADGE_REQUIRED_ABOVE_CENTS / 100} need a <b>role badge</b>: 3 approved takes in that role. New creators can offer seats up to $50, and their first three funded tables use the longest clearing window.
        </p>
      </section>

      <section className="stack" style={{ ['--gap' as string]: '14px' }} aria-labelledby="disputes">
        <h2 id="disputes" className="h2">If a rejection is unfair</h2>
        <ol className="how" style={{ margin: 0 }}>
          <Step n={1} title="Appeal within 7 days">The reviewer states why the rejection does not match the published reasons.</Step>
          <Step n={2} title="The creator can settle it (5 days)">They can reverse the rejection or reply. Reversing approves the take at once.</Step>
          <Step n={3} title="An admin proposes a middle way (2 days)">For example, pay a percentage of the reward. Both sides must accept.</Step>
          <Step n={4} title="Otherwise an admin decides">Against the published rules. Outcomes feed the creator’s public decision record, and creators who reject too often get a warning on their profile.</Step>
        </ol>
      </section>

      <section className="stack" style={{ ['--gap' as string]: '10px' }} aria-labelledby="safety">
        <h2 id="safety" className="h2">Safety and fairness</h2>
        <ul className="stack small" style={{ ['--gap' as string]: '6px', paddingLeft: 18, margin: 0 }}>
          <li>Private tables are hidden from everyone but invited reviewers, and the creator sees who opened them.</li>
          <li>Security testers only test what the creator authorized, on a domain the creator has proved they own.</li>
          <li>Messages stay on the platform. Anyone can report a table, take or message; a person reviews every report.</li>
          <li>Payouts need two-factor authentication, and large ones need a second admin to approve.</li>
          <li>The leaderboard rewards variety: free seats earn half XP, and only 3 XP-earning approvals per creator count each week.</li>
        </ul>
        <p className="small muted">
          The full rules: <Link className="link" href="/guidelines">reviewer rules</Link>, <Link className="link" href="/refunds">refunds and money rules</Link>, <Link className="link" href="/terms">terms</Link>.
        </p>
      </section>
    </div>
  );
}
