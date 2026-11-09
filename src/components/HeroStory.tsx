'use client';
// The landing-page story, looping through different tables and prices.
// A client sets a budget and pays, the money sits on a wooden table, the bottle
// points at who starts, and the baton moves seat by seat in working order
// (plan → … → test → final user review). Each person goes Working → In review → Done,
// then everyone is paid their own amount. A moth flies over the table and lands next to
// whoever is working. Same round table on phones and desktops (it scales with its box).
// Illustration only: it claims nothing.
import { useEffect, useState } from 'react';
import { ROLES, ROLE_ORDER, money } from '@/lib/roles.ts';
import type { HeroScenario } from '@/lib/people.ts';
import { Portrait } from './Portrait.tsx';
import { ProductArt } from './ProductArt.tsx';
import { MothFlyer } from './Moth.tsx';

export type ScenarioWithPhotos = HeroScenario & { photos: boolean[] };

// phases: 0 client ready · 1 pays · 2 team sits · 3 bottle spins to step 1 · 4..4+N-1 steps working · 4+N last review · 5+N all approved · 6+N paid
const PH_WORK = 4;
const STEPS = ['Client pays', 'Team sits in order', 'Bottle picks who starts', 'Work, in order', 'Everyone paid'];

type St = 'Open' | 'Waiting' | 'Working' | 'In review' | 'Done' | 'Paid';

function phasesFor(n: number) {
  return { review: PH_WORK + n, done: PH_WORK + n + 1, paid: PH_WORK + n + 2 };
}

function holdFor(phase: number, n: number): number {
  const { review, done, paid } = phasesFor(n);
  if (phase === 0) return 1700;
  if (phase === 1) return 1500;
  if (phase === 2) return 1700;
  if (phase === 3) return 2900;
  if (phase === review) return 1400;
  if (phase === done) return 1700;
  if (phase === paid) return 3200;
  return 1500;
}

function stepOf(phase: number, n: number): number {
  const { paid } = phasesFor(n);
  if (phase <= 1) return 0;
  if (phase === 2) return 1;
  if (phase === 3) return 2;
  if (phase >= paid) return 4;
  return 3;
}

function statusOf(phase: number, i: number, n: number): St {
  const { review, done, paid } = phasesFor(n);
  if (phase < 2) return 'Open';
  if (phase < PH_WORK) return 'Waiting';
  if (phase === paid) return 'Paid';
  if (phase >= done) return 'Done';
  const cur = phase - PH_WORK;
  if (phase === review) return i === n - 1 ? 'In review' : 'Done';
  if (i > cur) return 'Waiting';
  if (i === cur) return 'Working';
  if (i === cur - 1) return 'In review';
  return 'Done';
}

const angleOf = (i: number, n: number) => (-90 + (360 / n) * i) * (Math.PI / 180);

export function HeroStory({ scenarios, boxes = false }: { scenarios: ScenarioWithPhotos[]; boxes?: boolean }) {
  const [phase, setPhase] = useState(0);
  const [which, setWhich] = useState(0);
  const [paused, setPaused] = useState(false);
  const [slow, setSlow] = useState(false);

  // Reduced motion: keep telling the story, but as calm step-by-step changes at a slower pace (CSS removes the movement).
  useEffect(() => {
    setSlow(Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches));
  }, []);

  const sc = scenarios[which];
  const N = sc.seats.length;
  const { review, done, paid } = phasesFor(N);

  useEffect(() => {
    if (paused) return;
    const t = setTimeout(() => {
      if (phase >= paid) {
        setWhich((w) => (w + 1) % scenarios.length);
        setPhase(0);
      } else setPhase((p) => p + 1);
    }, holdFor(phase, N) * (slow ? 1.5 : 1));
    return () => clearTimeout(t);
  }, [phase, paused, slow, scenarios.length, N, paid]);

  const total = sc.seats.reduce((a, s) => a + s.cents, 0);
  const working = phase >= PH_WORK && phase <= PH_WORK + N - 1;
  const cur = working ? phase - PH_WORK : phase === review ? N - 1 : 0;
  const bottleDeg = phase >= 3 ? 360 * 4 + (360 / N) * cur : 0;
  const first = sc.seats[0];

  // Where the moth is: drawn to the money at first, then to whoever holds the baton, then a lap of honour.
  let moth = { x: 50, y: 30, landed: false };
  if (phase === 1) moth = { x: 50, y: 42, landed: true };
  else if (phase === 2) moth = { x: 70, y: 22, landed: false };
  else if (phase === 3) moth = { x: 50, y: 50, landed: false };
  else if (phase >= PH_WORK && phase <= review) {
    // Lands on the table edge a little to the side of whoever is working (not on the bottle).
    const a = angleOf(cur, N) + 0.42;
    moth = { x: 50 + 22 * Math.cos(a), y: 50 + 22 * Math.sin(a), landed: true };
  } else if (phase === done) moth = { x: 30, y: 30, landed: false };
  else if (phase >= paid) moth = { x: 50, y: 18, landed: false };

  let caption = `${sc.client} adds ${sc.product} and sets the budget.`;
  if (phase === 1) caption = `${sc.client} pays ${money(total)}. It waits on the table.`;
  else if (phase === 2) caption = `${N} people from ${N} countries sit down, in working order.`;
  else if (phase === 3) caption = `The bottle points at who starts: ${ROLES[first.role].name} (${ROLE_ORDER[first.role].step}).`;
  else if (working) {
    const s = sc.seats[phase - PH_WORK];
    caption = `Step ${phase - PH_WORK + 1}, ${ROLE_ORDER[s.role].step}: ${s.name} is working as the ${ROLES[s.role].name}.`;
  } else if (phase === review) caption = 'The last take is in review.';
  else if (phase === done) caption = `${sc.client} approves every take. All done.`;
  else if (phase >= paid) caption = `${money(total)} is shared out, each person gets their own price.`;

  // Small project boxes floating around the table (landing hero): what the project is, its milestones, the
  // protected payment, who is working and what is paid. They follow the same story as the table.
  const doneCount = phase >= done ? N : working ? cur : phase === review ? N - 1 : 0;
  const now = working || phase === review ? sc.seats[cur] : null;
  const floating = boxes
    ? [
        { k: 'project', t: 'Project', v: sc.product, s: `Client: ${sc.client}` },
        { k: 'ms', t: `Milestones ${doneCount}/${N}`, v: now ? `${ROLE_ORDER[now.role].step} in progress` : phase >= done ? 'All approved ✓' : 'Planned by the client', s: '', bar: Math.round((doneCount / N) * 100) },
        { k: 'pay', t: 'Payment protected', v: phase >= 1 ? `${money(total)} held safely` : `Budget ${money(total)}`, s: 'Released when work is approved' },
        { k: 'work', t: 'Working now', v: now ? now.name : phase >= paid ? 'Everyone is done' : 'Not started yet', s: now ? ROLES[now.role].name : '', live: Boolean(now) },
        { k: 'roles', t: `${N} roles`, v: sc.seats.map((x) => ROLES[x.role].name).slice(0, 3).join(' · ') + (N > 3 ? ' …' : ''), s: 'From 3 to any number' },
        { k: 'paid', t: phase >= paid ? 'Paid out' : 'Pay', v: phase >= paid ? `+${money(total)} shared` : 'Fixed or hourly', s: phase >= paid ? 'Each at their own price' : 'Time logs add up automatically' },
      ]
    : [];

  const story = (
    <div className="hs" data-p={phase} data-ph={phase === 1 ? 'pay' : phase === 3 ? 'spin' : phase >= paid ? 'paid' : phase === 0 ? 'ready' : 'work'}>
      <div className="hs-client">
        <ProductArt kind={sc.kind} size={44} />
        <div className="hs-client-t">
          <b>{sc.product}</b>
          <span>
            <Portrait name={sc.client} size={20} photo={false} flag={sc.clientCountry} /> <i>{sc.client}, client</i>
          </span>
        </div>
        <span className="hs-pay" aria-hidden="true">
          {phase === 0 ? `Pay ${money(total)}` : phase === 1 ? 'Paying…' : `Paid ${money(total)} ✓`}
        </span>
      </div>

      <div className="hs-stage">
        <div className="hs-table" />
        <div className="hs-pot" aria-hidden="true">
          <b>{phase >= paid ? '$0' : phase >= 1 ? money(total) : '—'}</b>
          <span>{phase >= paid ? 'shared out' : phase >= 1 ? 'on the table' : 'no money yet'}</span>
        </div>
        <span className="hs-coin" aria-hidden="true">
          {money(total)}
        </span>
        <svg className="hs-bottle" viewBox="0 0 100 100" aria-hidden="true" style={{ transform: `rotate(${bottleDeg}deg)`, opacity: phase >= 3 && phase <= review ? 1 : 0 }}>
          <defs>
            <linearGradient id="hs-glass" x1="0" x2="1">
              <stop offset="0" stopColor="#1f7a52" />
              <stop offset=".45" stopColor="#6fd3a2" />
              <stop offset="1" stopColor="#1b6b49" />
            </linearGradient>
          </defs>
          <g transform="translate(50 50) scale(0.6)">
            <ellipse cx="0.8" cy="-23" rx="3.6" ry="11" fill="rgba(40,20,5,.28)" />
            <path d="M-1.6 -37h3.2v5.5c0 2.4 3.4 3.6 3.4 8.5v10a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-10c0-4.9 3.4-6.1 3.4-8.5z" fill="url(#hs-glass)" />
            <rect x="-2" y="-39.4" width="4" height="3" rx="1" fill="#ff5a1f" />
            <rect x="-3" y="-22" width="6" height="7" rx="1" fill="#fff" opacity=".9" />
            <path d="M-1 -30v-5" stroke="#fff" strokeOpacity=".6" strokeWidth=".9" strokeLinecap="round" />
          </g>
        </svg>
        <MothFlyer x={moth.x} y={moth.y} landed={moth.landed} className="hs-moth" size={36} />
        {sc.seats.map((p, i) => {
          const a = angleOf(i, N);
          const r = ROLES[p.role];
          const st = statusOf(phase, i, N);
          const seated = phase >= 2;
          const lit = phase >= 3 && phase <= review && i === cur;
          const bar = st === 'Working' ? 55 : st === 'In review' || st === 'Done' || st === 'Paid' ? 100 : 0;
          return (
            <div
              key={p.name}
              className={`hs-seat${seated ? ' in' : ''}${lit ? ' lit' : ''}`}
              style={{ left: `${50 + 40 * Math.cos(a)}%`, top: `${50 + 41 * Math.sin(a)}%`, transitionDelay: phase === 2 ? `${i * 120}ms` : '0ms' }}
            >
              <span className="hs-step" style={{ background: r.color }} aria-hidden="true">
                {i + 1}
              </span>
              <span className="hs-ava" style={{ boxShadow: `0 0 0 3px ${r.color}` }}>
<<<<<<< HEAD
                <Portrait name={p.name} size={44} photo={sc.photos[i]} flag={p.country} />
              </span>
              <span className="hs-role" style={{ color: r.color }}>
                {r.name}
              </span>
=======
                <Portrait name={p.name} size={46} photo={sc.photos[i]} flag={p.country} />
              </span>
              <span className="hs-role" style={{ color: r.color }}>
                {r.name}
              </span>
>>>>>>> parent of 5981b62 (redesign layout)
              <span className="hs-price">{money(p.cents)}</span>
              <span className={`hs-stat s-${st.replace(' ', '-').toLowerCase()}`}>{seated ? st : 'Open'}</span>
              <span className="hs-bar" aria-hidden="true">
                <i style={{ width: `${bar}%` }} className={`b-${st.replace(' ', '-').toLowerCase()}`} />
              </span>
              <span className={`hs-plus${phase >= paid ? ' on' : ''}`} style={{ transitionDelay: phase >= paid ? `${i * 140}ms` : '0ms' }} aria-hidden="true">
                +{money(p.cents)}
              </span>
            </div>
          );
        })}
      </div>

      <p className="hs-cap" aria-live="off">
        {caption}
      </p>
      <ol className="hs-steps" aria-label="How a table works">
        {STEPS.map((s, i) => (
          <li key={s} className={i === stepOf(phase, N) ? 'on' : i < stepOf(phase, N) ? 'done' : ''}>
            <span>{i + 1}</span> {s}
          </li>
        ))}
      </ol>
      <button type="button" className="hs-pause" onClick={() => setPaused((v) => !v)} aria-pressed={paused}>
        {paused ? 'Play animation' : 'Pause animation'}
      </button>
    </div>
  );
  if (!boxes) return story;
  return (
    <div className="hx">
      {story}
      {floating.map((b) => (
        <div key={b.k} className={`hx-box hx-${b.k}${b.live ? ' live' : ''}`} aria-hidden="true">
          <span className="hx-t">{b.t}</span>
          <b>{b.v}</b>
          {b.s ? <span className="hx-s">{b.s}</span> : null}
          {b.bar !== undefined ? (
            <span className="hx-bar">
              <i style={{ width: `${b.bar}%` }} />
            </span>
          ) : null}
        </div>
      ))}
    </div>
  );
}
