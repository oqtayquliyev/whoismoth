// Landing page: tables that are on the table today, laid out like a launch list
// (logo, name, tagline, tags, counters). Open a row to see the five seats and the takes.
import { ROLES, money, type RoleKey } from '@/lib/roles.ts';
import { IconChair, Tile } from './ui.tsx';
import { Portrait } from './Portrait.tsx';
import { hasPhoto } from '@/lib/photos.ts';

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
    name: 'Fernlight pitch deck',
    brief: '16 slides, a $4M ask. Would you wire money after slide 9?',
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
    name: 'Brewhaus checkout',
    brief: 'A new three-step checkout for coffee subscriptions. Does it survive a phone and an impatient customer?',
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
    name: 'Pocketledger welcome emails',
    brief: 'Five onboarding emails, first drafted with AI. Do they sound like a person wrote them?',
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
    name: 'Stackbloom',
    brief: 'A shared habit streak for teams. Beta is live. Does anyone come back on day 8?',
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

const STATE_CLASS: Record<State, string> = {
  Approved: 'pill pill-ok',
  'Take submitted': 'pill pill-ember',
  Writing: 'pill pill-warn',
  Open: 'pill',
};

export function Showcase() {
  return (
    <section aria-labelledby="show-title" style={{ marginBottom: 40 }}>
      <h2 id="show-title" className="list-title" style={{ marginBottom: 4 }}>
        On the table today
      </h2>
      <p className="small muted" style={{ marginBottom: 8 }}>
        Open a row to see who is sitting where and what they said.
      </p>
      <div>
        {JOBS.map((job, n) => {
          const pool = job.rows.reduce((a, r) => a + r.cents, 0);
          const taken = job.rows.filter((r) => r.state !== 'Open').length;
          const openSeats = 5 - taken;
          return (
            <details className="sc-item" key={job.id}>
              <summary className="trow sc-sum">
                <Tile name={job.name} seed={job.id} />
                <div style={{ minWidth: 0 }}>
                  <span className="trow-title">
                    {n + 1}. {job.name}
                  </span>
                  <p className="trow-tag">{job.brief}</p>
                  <div className="tags">
                    <span className="sc-stack" aria-hidden="true">
                      {job.rows.map((r) => (
                        <Portrait key={r.person} name={r.person} size={22} photo={hasPhoto(r.person)} />
                      ))}
                    </span>
                    <span className="sep" />
                    <span>{openSeats ? `${openSeats} open seat${openSeats === 1 ? '' : 's'}` : 'Table full'}</span>
                    <span className="sep" />
                    <span>{job.kind}</span>
                    <span className="sep" />
                    <span>by {job.owner}</span>
                  </div>
                </div>
                <div className="counters">
                  <span className="counter counter-static hide-xs" aria-label={`${taken} of 5 seats taken`}>
                    <IconChair />
                    <span className="num">{taken}/5</span>
                  </span>
                  <span className="counter counter-static" aria-label={`${money(pool)} USD in seats`}>
                    <span className="sc-usd">USD</span>
                    <span className="num">{money(pool)}</span>
                  </span>
                </div>
              </summary>
              <div className="dt-wrap sc-detail">
                <table className="dt">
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
                            <Portrait name={r.person} size={34} photo={hasPhoto(r.person)} />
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
            </details>
          );
        })}
      </div>
    </section>
  );
}
