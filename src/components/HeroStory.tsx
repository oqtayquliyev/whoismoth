'use client';
// The landing-page story, looping through different tables and prices.
// A client sets a budget and pays, the money sits on a wooden table, the bottle
// points at who starts, and the baton moves seat by seat in working order
// (plan → … → test → final user review). Each person goes Working → In review → Done,
// then everyone is paid their own amount. Illustration only: it claims nothing.
import { useEffect, useState } from 'react';
import { ROLES, ROLE_ORDER, money } from '@/lib/roles.ts';
import type { HeroScenario } from '@/lib/people.ts';
import { Portrait } from './Portrait.tsx';
import { ProductArt } from './ProductArt.tsx';
import { Flag } from './Flag.tsx';

export type ScenarioWithPhotos = HeroScenario & { photos: boolean[] };

const N = 5;
// phases: 0 client ready · 1 pays · 2 team sits · 3 bottle spins to step 1 · 4–8 step 1–5 working · 9 last review · 10 all approved · 11 paid
const PH_WORK = 4;
const PH_REVIEW = 9;
const PH_DONE = 10;
const PH_PAID = 11;
const HOLD = [1700, 1500, 1700, 2900, 1500, 1500, 1500, 1500, 1500, 1400, 1700, 3200];
const STEPS = ['Client pays', 'Team sits in order', 'Bottle picks who starts', 'Work, in order', 'Everyone paid'];
const STEP_OF = [0, 0, 1, 2, 3, 3, 3, 3, 3, 3, 3, 4];

type St = 'Open' | 'Waiting' | 'Working' | 'In review' | 'Done' | 'Paid';

function statusOf(phase: number, i: number): St {
  if (phase < 2) return 'Open';
  if (phase < PH_WORK) return 'Waiting';
  if (phase === PH_PAID) return 'Paid';
  if (phase >= PH_DONE) return 'Done';
  const cur = phase - PH_WORK; // seat index that is working (5 = nobody, last one in review)
  if (phase === PH_REVIEW) return i === N - 1 ? 'In review' : 'Done';
  if (i > cur) return 'Waiting';
  if (i === cur) return 'Working';
  if (i === cur - 1) return 'In review';
  return 'Done';
}

export function HeroStory({ scenarios }: { scenarios: ScenarioWithPhotos[] }) {
  const [phase, setPhase] = useState(0);
  const [which, setWhich] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setStill(true);
      setPhase(PH_PAID);
    }
  }, []);

  useEffect(() => {
    if (paused || still) return;
    const t = setTimeout(() => {
      if (phase === PH_PAID) {
        setWhich((w) => (w + 1) % scenarios.length);
        setPhase(0);
      } else setPhase((p) => p + 1);
    }, HOLD[phase]);
    return () => clearTimeout(t);
  }, [phase, paused, still, scenarios.length]);

  const sc = scenarios[which];
  const total = sc.seats.reduce((a, s) => a + s.cents, 0);
  const cur = phase >= PH_WORK && phase <= PH_WORK + N - 1 ? phase - PH_WORK : phase === PH_REVIEW ? N - 1 : 0;
  const bottleDeg = phase >= 3 ? 360 * 4 + (360 / N) * cur : 0;
  const first = sc.seats[0];

  let caption = `${sc.client} adds ${sc.product} and sets the budget.`;
  if (phase === 1) caption = `${sc.client} pays ${money(total)}. It waits on the table.`;
  else if (phase === 2) caption = 'Five people from five countries sit down, in working order.';
  else if (phase === 3) caption = `The bottle points at who starts: ${ROLES[first.role].name} (${ROLE_ORDER[first.role].step}).`;
  else if (phase >= PH_WORK && phase < PH_REVIEW) {
    const s = sc.seats[phase - PH_WORK];
    caption = `Step ${phase - PH_WORK + 1}, ${ROLE_ORDER[s.role].step}: ${s.name} is working as the ${ROLES[s.role].name}.`;
  } else if (phase === PH_REVIEW) caption = 'The last take is in review.';
  else if (phase === PH_DONE) caption = `${sc.client} approves every take. All done.`;
  else if (phase === PH_PAID) caption = `${money(total)} is shared out, each person gets their own price.`;

  return (
    <div className="hs" data-p={phase}>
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
          <b>{phase >= PH_PAID ? '$0' : phase >= 1 ? money(total) : '—'}</b>
          <span>{phase >= PH_PAID ? 'shared out' : phase >= 1 ? 'on the table' : 'no money yet'}</span>
        </div>
        <span className="hs-coin" aria-hidden="true">
          {money(total)}
        </span>
        <svg className="hs-bottle" viewBox="0 0 100 100" aria-hidden="true" style={{ transform: `rotate(${bottleDeg}deg)`, opacity: phase >= 3 && phase <= PH_REVIEW ? 1 : 0 }}>
          <defs>
            <linearGradient id="hs-glass" x1="0" x2="1">
              <stop offset="0" stopColor="#1f7a52" />
              <stop offset=".45" stopColor="#6fd3a2" />
              <stop offset="1" stopColor="#1b6b49" />
            </linearGradient>
          </defs>
          <g transform="translate(50 50) scale(0.84)">
            <ellipse cx="0.8" cy="-23" rx="3.6" ry="11" fill="rgba(40,20,5,.28)" />
            <path d="M-1.6 -37h3.2v5.5c0 2.4 3.4 3.6 3.4 8.5v10a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2v-10c0-4.9 3.4-6.1 3.4-8.5z" fill="url(#hs-glass)" />
            <rect x="-2" y="-39.4" width="4" height="3" rx="1" fill="#ff5a1f" />
            <rect x="-3" y="-22" width="6" height="7" rx="1" fill="#fff" opacity=".9" />
            <path d="M-1 -30v-5" stroke="#fff" strokeOpacity=".6" strokeWidth=".9" strokeLinecap="round" />
          </g>
        </svg>
        {sc.seats.map((p, i) => {
          const a = (-90 + (360 / N) * i) * (Math.PI / 180);
          const r = ROLES[p.role];
          const st = statusOf(phase, i);
          const seated = phase >= 2;
          const lit = phase >= 3 && phase <= PH_REVIEW && i === cur;
          const bar = st === 'Working' ? 55 : st === 'In review' || st === 'Done' || st === 'Paid' ? 100 : 0;
          return (
            <div
              key={p.name}
              className={`hs-seat${seated ? ' in' : ''}${lit ? ' lit' : ''}`}
              style={{ left: `${50 + 41 * Math.cos(a)}%`, top: `${50 + 41 * Math.sin(a)}%`, transitionDelay: phase === 2 ? `${i * 120}ms` : '0ms' }}
            >
              <span className="hs-step" style={{ background: r.color }} aria-hidden="true">
                {i + 1}
              </span>
              <span className="hs-ava" style={{ boxShadow: `0 0 0 3px ${r.color}` }}>
                <Portrait name={p.name} size={46} photo={sc.photos[i]} flag={p.country} />
              </span>
              <span className="hs-role" style={{ color: r.color }}>
                {r.name}
              </span>
              <span className="hs-price">{money(p.cents)}</span>
              <span className={`hs-stat s-${st.replace(' ', '-').toLowerCase()}`}>{seated ? st : 'Open'}</span>
              <span className="hs-bar" aria-hidden="true">
                <i style={{ width: `${bar}%` }} className={`b-${st.replace(' ', '-').toLowerCase()}`} />
              </span>
              <span className={`hs-plus${phase >= PH_PAID ? ' on' : ''}`} style={{ transitionDelay: phase >= PH_PAID ? `${i * 140}ms` : '0ms' }} aria-hidden="true">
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
          <li key={s} className={i === STEP_OF[phase] ? 'on' : i < STEP_OF[phase] ? 'done' : ''}>
            <span>{i + 1}</span> {s}
          </li>
        ))}
      </ol>
      <div className="hs-foot">
        <span className="hs-flags" aria-hidden="true">
          {[...new Set(sc.seats.map((s) => s.country))].map((c) => (
            <Flag key={c} country={c} size={16} />
          ))}
        </span>
        {!still ? (
          <button type="button" className="hs-pause" onClick={() => setPaused((v) => !v)} aria-pressed={paused}>
            {paused ? 'Play animation' : 'Pause animation'}
          </button>
        ) : null}
      </div>
    </div>
  );
}
