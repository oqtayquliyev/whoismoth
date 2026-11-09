<<<<<<< HEAD
import type { Metadata } from 'next';
import Link from 'next/link';
import { HeroStory } from '@/components/HeroStory.tsx';
import { HERO_SCENARIOS } from '@/lib/people.ts';
import { hasPhoto } from '@/lib/photos.ts';
import { MiniTable } from '@/components/MiniTable.tsx';
import { POPULAR_TEMPLATES } from '@/lib/teamTemplates.ts';
import { IBolt, IBriefcase, ICheck, IClock, IGrid, IHr, IMessage, ISearch, ITable, IUsers, IWallet } from '@/components/Icons.tsx';

export const metadata: Metadata = { title: 'How it works', description: 'Hire and manage a whole team around one project: roles, a budget per role, one table, paid on approval.' };

const CLIENT_STEPS = [
  { t: 'Publish a project', d: 'Start from a template or build your own table of roles.', icon: <IBriefcase size={22} /> },
  { t: 'Set a budget per role', d: 'Fixed or hourly, with its own requirements and instructions.', icon: <IWallet size={22} /> },
  { t: 'Professionals take the seats', d: 'In order or in any order. You see who is working now.', icon: <IUsers size={22} /> },
  { t: 'Approve and pay per role', d: 'Each person is paid when you approve their part.', icon: <ICheck size={22} /> },
];
const PRO_STEPS = [
  { t: 'Build your profile', d: 'Pick the roles you work as, your rate and languages.', icon: <IUsers size={22} /> },
  { t: 'Find a project', d: 'Search open seats by role, budget and category.', icon: <ISearch size={22} /> },
  { t: 'Apply with a Connect', d: '60 free Connects a month. One per application.', icon: <IBolt size={22} /> },
  { t: 'Deliver and get paid', d: 'The price is fixed up front and paid on approval.', icon: <IWallet size={22} /> },
];
const FEATURES = [
  { t: 'Many roles, one project', d: 'Designer, developer, writer, tester… all at one table.', icon: <ITable size={20} />, c: '#D6408B' },
  { t: 'A budget per role', d: 'Every seat has its own price, fixed or hourly.', icon: <IWallet size={20} />, c: '#1F9D63' },
  { t: 'Order or flexible', d: 'Run roles one after another, or all at once.', icon: <IClock size={20} />, c: '#3B5BDB' },
  { t: 'Project Manager option', d: 'Let a PM pick the roles and run the team.', icon: <IHr size={20} />, c: '#E8590C' },
  { t: 'Team chat and workspace', d: 'Messages, tasks, time logs and milestones in one place.', icon: <IMessage size={20} />, c: '#0B7285' },
  { t: 'Role market', d: 'Remote roles by industry with their outlook.', icon: <IGrid size={20} />, c: '#7048E8' },
];

export default async function HowItWorks({ searchParams }: { searchParams: Promise<{ as?: string }> }) {
  const as = (await searchParams).as === 'pro' ? 'pro' : 'client';
  const steps = as === 'pro' ? PRO_STEPS : CLIENT_STEPS;
  return (
    <div className="hiw2">
      <section className="wrap hiw2-hero">
        <div>
          <p className="hiw2-kicker">How it works</p>
          <h1>
            Hire and manage a whole <em>team</em> in one place.
          </h1>
          <p className="hiw2-lead">One project, the roles it needs, a budget for each, paid on approval.</p>
          <div className="seg hiw2-seg" role="tablist">
            <Link href="/how-it-works" role="tab" className="seg-link" aria-checked={as === 'client'}>
              For clients
            </Link>
            <Link href="/how-it-works?as=pro" role="tab" className="seg-link" aria-checked={as === 'pro'}>
              For professionals
            </Link>
          </div>
        </div>
        <div className="lp-art">
          <HeroStory scenarios={HERO_SCENARIOS.map((s) => ({ ...s, photos: s.seats.map((x) => hasPhoto(x.name)) }))} />
        </div>
      </section>

      <section className="wrap hiw2-steps">
        {steps.map((s, i) => (
          <div key={s.t} className="hiw2-step">
            <span className="hiw2-n">{i + 1}</span>
            <span className="hiw2-ico">{s.icon}</span>
            <b>{s.t}</b>
            <p>{s.d}</p>
          </div>
        ))}
      </section>

      <section className="wrap hiw2-sec">
        <h2>Everything a team needs</h2>
        <div className="hiw2-feats">
          {FEATURES.map((f) => (
            <div key={f.t} className="hiw2-feat" style={{ ['--c' as string]: f.c }}>
              <span>{f.icon}</span>
              <b>{f.t}</b>
              <p>{f.d}</p>
=======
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
>>>>>>> parent of 5981b62 (redesign layout)
            </div>
          ))}
        </div>
      </section>

<<<<<<< HEAD
      <section className="wrap hiw2-sec">
        <h2>Popular tables</h2>
        <div className="hiw2-tables">
          {POPULAR_TEMPLATES.map((t) => (
            <Link key={t.key} href="/submit" className="hiw2-table">
              <MiniTable seats={t.roles.map((r) => ({ name: r.title, open: true }))} size={180} prices={false} />
              <b>{t.name}</b>
              <span>{t.roles.map((r) => r.title).join(' · ')}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap hiw2-sec">
        <h2>Why a table, not one freelancer</h2>
        <div className="dt-wrap">
          <table className="dt hiw2-cmp">
            <thead>
              <tr>
                <th />
                <th>One freelancer</th>
                <th>Agency</th>
                <th className="hiw2-us">WhoIsMoth</th>
              </tr>
            </thead>
            <tbody>
              {[
                ['Several specialists on one project', 'No', 'Yes', 'Yes'],
                ['You choose each person', 'Yes', 'No', 'Yes'],
                ['Price per role, set by you', 'One price', 'Bundled', 'Yes'],
                ['Pay each part on approval', 'Partly', 'Rarely', 'Yes'],
                ['One chat and workspace for the team', 'No', 'Their tools', 'Yes'],
              ].map((r) => (
                <tr key={r[0]}>
                  <td>{r[0]}</td>
                  <td className="muted">{r[1]}</td>
                  <td className="muted">{r[2]}</td>
                  <td className="hiw2-us">
                    <ICheck size={16} /> {r[3]}
                  </td>
=======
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
>>>>>>> parent of 5981b62 (redesign layout)
                </tr>
              ))}
            </tbody>
          </table>
        </div>
<<<<<<< HEAD
      </section>

      <section className="wrap hiw2-sec">
        <div className="lp-seat">
          <div>
            <h2 className="lp-h2">Ready to set the table?</h2>
            <p>
              See the <Link href="/pricing" className="link">fees</Link> or start now.
            </p>
          </div>
          <div className="lp-seat-cta">
            <Link href="/submit" className="btn btn-ink btn-lg">
              Publish a project
            </Link>
            <Link href="/tables" className="btn btn-lg">
              Find a project
            </Link>
          </div>
        </div>
=======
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
>>>>>>> parent of 5981b62 (redesign layout)
      </section>
    </div>
  );
}
