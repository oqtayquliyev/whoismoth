// Landing page: four tables in progress, each with its five seats around the
// round table and the takes coming back. Static content, rendered on the server.
import { ROLES, money, type RoleKey } from '@/lib/roles.ts';
import { RoundTableSvg, type TableSeat } from './RoundTable.tsx';
import { Portrait } from './Portrait.tsx';

type State = 'Approved' | 'Take submitted' | 'Writing' | 'Open';

interface Row {
  role: RoleKey;
  person: string;
  cents: number;
  state: State;
  take: string;
}

interface Job {
  id: string;
  kind: string;
  name: string;
  brief: string;
  owner: string;
  rows: Row[];
}

const JOBS: Job[] = [
  {
    id: 'deck',
    kind: 'Presentation',
    name: 'Fernlight: Series A pitch deck',
    brief: '16 slides for a solar-leasing startup raising $4M. The question: would you wire money after slide 9?',
    owner: 'Priya Nair',
    rows: [
      { role: 'investor', person: 'Daniel Brooks', cents: 4000, state: 'Approved', take: 'Slide 6 says 38% margin, slide 11 says 31%. Pick one. I would pass until the pipeline slide names real customers.' },
      { role: 'analyst', person: 'Leila Haddad', cents: 3000, state: 'Approved', take: 'The $9B market figure is global; your reachable market in two states is closer to $310M. Say that number.' },
      { role: 'designer', person: 'Tomás Rivera', cents: 2500, state: 'Take submitted', take: 'Three fonts on the traction slide. Use one weight for numbers and the story reads in two seconds.' },
      { role: 'copywriter', person: 'Hannah Weiss', cents: 2500, state: 'Writing', take: '' },
      { role: 'human', person: 'Kofi Mensah', cents: 1000, state: 'Open', take: '' },
    ],
  },
  {
    id: 'checkout',
    kind: 'Feature',
    name: 'Brewhaus: subscription checkout',
    brief: 'New three-step checkout for a coffee subscription. Test it on phone and desktop with a real card form in sandbox mode.',
    owner: 'Marcus Lee',
    rows: [
      { role: 'tester', person: 'Anika Sharma', cents: 3500, state: 'Approved', take: 'Safari iOS 17: the postcode field loses focus after autofill, so the Pay button stays disabled. 5 of 5 repros.' },
      { role: 'breaker', person: 'Viktor Novak', cents: 3000, state: 'Approved', take: 'Hitting back on step 3 and re-submitting creates a second pending order. Needs an idempotency key.' },
      { role: 'user', person: 'Sofia Alvarez', cents: 2000, state: 'Take submitted', take: 'I could not find where to skip a month. I would have cancelled instead, and I only wanted a pause.' },
      { role: 'designer', person: 'Ravi Patel', cents: 2000, state: 'Writing', take: '' },
      { role: 'human', person: 'Grace Okoye', cents: 1000, state: 'Open', take: '' },
    ],
  },
  {
    id: 'emails',
    kind: 'AI-written copy',
    name: 'Pocketledger: onboarding emails',
    brief: 'A 5-email welcome sequence for a bookkeeping app, drafted with AI. It needs to sound like a person who has done your books before.',
    owner: 'Elena Petrova',
    rows: [
      { role: 'humanizer', person: 'Nora Lindqvist', cents: 2500, state: 'Approved', take: '“We are thrilled to help you streamline your finances” becomes “Let’s get last month’s receipts sorted.” Rewrote all 5 subject lines too.' },
      { role: 'copywriter', person: 'Ben Carter', cents: 2500, state: 'Approved', take: 'Email 3 asks for three things. Ask for one: connect the bank. Move the rest to email 4.' },
      { role: 'marketer', person: 'Amara Diallo', cents: 2000, state: 'Take submitted', take: 'Open rates will drop after email 2 because the send time is 3 a.m. for UK freelancers. Send at 8:10 local.' },
      { role: 'user', person: 'Jun Park', cents: 1500, state: 'Writing', take: '' },
      { role: 'human', person: 'Maya Fischer', cents: 1000, state: 'Open', take: '' },
    ],
  },
  {
    id: 'app',
    kind: 'Product',
    name: 'Stackbloom: habit tracker for teams',
    brief: 'Mobile app where a team keeps a shared streak. Beta is live on TestFlight; we want to know if people come back on day 8.',
    owner: 'Jonas Berg',
    rows: [
      { role: 'developer', person: 'Ibrahim Yusuf', cents: 3500, state: 'Approved', take: 'Home screen fires 14 requests on launch. Batch them and cold start drops from 3.1s to about 1.2s.' },
      { role: 'tester', person: 'Chloe Martin', cents: 3000, state: 'Take submitted', take: '42 cases run on 6 devices. 39 pass. Streak resets at midnight UTC, not local time, on 2 of them.' },
      { role: 'user', person: 'Diego Torres', cents: 1500, state: 'Writing', take: '' },
      { role: 'human', person: 'Aisha Rahman', cents: 1000, state: 'Open', take: '' },
      { role: 'investor', person: 'Henrik Olsen', cents: 4000, state: 'Open', take: '' },
    ],
  },
];

function toSeats(job: Job): TableSeat[] {
  return job.rows.map((r, i) => ({
    id: `${job.id}-${i}`,
    role: r.role,
    open: r.state === 'Open',
    judgeName: r.person,
    person: r.person,
    rewardCents: r.cents,
  }));
}

const STATE_CLASS: Record<State, string> = {
  Approved: 'pill pill-ok',
  'Take submitted': 'pill pill-ember',
  Writing: 'pill pill-warn',
  Open: 'pill',
};

export function Showcase() {
  return (
    <section className="showcase" aria-labelledby="show-title">
      <div className="wrap">
        <h2 id="show-title" className="h2">
          Tables running right now
        </h2>
        <p className="lead showcase-lead">
          Every table has five seats. Creators pay each seat in USD when they approve the take, so people answer the way they would for a client.
        </p>
        <div className="showcase-grid">
          {JOBS.map((job) => {
            const pool = job.rows.reduce((a, r) => a + r.cents, 0);
            const done = job.rows.filter((r) => r.state === 'Approved').length;
            return (
              <article className="card showcase-card" key={job.id}>
                <header className="showcase-head">
                  <span className="pill pill-ember">{job.kind}</span>
                  <h3 className="h3">{job.name}</h3>
                  <p className="small muted">{job.brief}</p>
                  <p className="tiny muted">
                    Put on the table by {job.owner} · {money(pool)} USD in seats · {done} of 5 approved
                  </p>
                </header>
                <RoundTableSvg seats={toSeats(job)} rotation={(360 / 5) * (done % 5)} lit={null} label={`${job.name}: review table`} portraits idPrefix={`sc-${job.id}`} />
                <div className="dt-wrap">
                  <table className="dt showcase-tbl">
                    <thead>
                      <tr>
                        <th>Seat</th>
                        <th className="r">Pays</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {job.rows.map((r) => (
                        <tr key={r.role + r.person}>
                          <td>
                            <div className="row" style={{ ['--gap' as string]: '10px', alignItems: 'flex-start' }}>
                              <Portrait name={r.person} size={34} />
                              <div style={{ minWidth: 0 }}>
                                <p className="strong small">
                                  <span className="role-dot" style={{ background: ROLES[r.role].color, marginRight: 6 }} />
                                  {ROLES[r.role].name} · {r.person}
                                </p>
                                {r.take ? <p className="tiny muted showcase-take">“{r.take}”</p> : <p className="tiny muted">{r.state === 'Open' ? ROLES[r.role].asks : 'Take due in 48 hours'}</p>}
                              </div>
                            </div>
                          </td>
                          <td className="r num strong">{money(r.cents)} USD</td>
                          <td>
                            <span className={STATE_CLASS[r.state]}>{r.state}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
