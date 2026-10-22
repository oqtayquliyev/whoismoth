'use client';
// The landing-page story, looping: a client adds a product and pays $25, the money
// sits on the table, the bottle picks who starts, everyone works → in review → done,
// then the $25 is split $5 each. Illustration only: it claims nothing.
import { useEffect, useState } from 'react';
import { ROLES, type RoleKey } from '@/lib/roles.ts';
import { Portrait } from './Portrait.tsx';
import { Tile } from './ui.tsx';

export interface StoryPerson {
  role: RoleKey;
  name: string;
  photo: boolean;
}

// phase: 0 client ready · 1 pays $25 · 2 pros sit · 3 bottle spins · 4 working · 5 in review · 6 done · 7 paid $5 each
const HOLD = [1700, 1500, 1500, 2900, 2200, 2000, 1700, 3200];
const STEPS = ['Client pays $25', 'Pros sit down', 'Bottle picks who starts', 'Work and review', 'Paid $5 each'];
const STEP_OF = [0, 0, 1, 2, 3, 3, 3, 4];
const CAPTION = [
  'Priya adds her product and chooses the roles she needs.',
  'She pays $25. WhoIsMoth holds it on the table.',
  'Five people pull up a chair, one per role.',
  'The bottle spins and picks who starts first.',
  'Everyone is working on their take.',
  'Takes are in review. Priya reads each one.',
  'All five takes are approved. Done.',
  'The $25 is shared: $5 to each person.',
];
const PICK = 2; // the bottle lands here

function status(phase: number): 'Open' | 'Seated' | 'Working' | 'In review' | 'Done' | 'Paid' {
  if (phase < 2) return 'Open';
  if (phase < 4) return 'Seated';
  if (phase === 4) return 'Working';
  if (phase === 5) return 'In review';
  if (phase === 6) return 'Done';
  return 'Paid';
}

export function HeroStory({ people }: { people: StoryPerson[] }) {
  const [phase, setPhase] = useState(0);
  const [paused, setPaused] = useState(false);
  const [still, setStill] = useState(false);

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setStill(true);
      setPhase(7);
    }
  }, []);

  useEffect(() => {
    if (paused || still) return;
    const t = setTimeout(() => setPhase((p) => (p + 1) % HOLD.length), HOLD[phase]);
    return () => clearTimeout(t);
  }, [phase, paused, still]);

  const n = people.length;
  const st = status(phase);
  const seated = phase >= 2;
  const bottleDeg = phase >= 3 ? 360 * 4 + (360 / n) * PICK : 0;

  return (
    <div className="hs" data-p={phase}>
      <div className="hs-client">
        <Tile name="Fernlight" seed="deck" />
        <div className="hs-client-t">
          <b>Fernlight pitch deck</b>
          <span>
            <Portrait name="Priya Nair" size={18} photo={false} /> Priya Nair, client
          </span>
        </div>
        <span className="hs-pay" aria-hidden="true">
          {phase === 0 ? 'Pay $25' : phase === 1 ? 'Paying…' : 'Paid $25 ✓'}
        </span>
      </div>

      <div className="hs-stage">
        <div className="hs-table" />
        <div className="hs-pot" aria-hidden="true">
          <b>{phase >= 7 ? '$0' : phase >= 1 ? '$25' : '—'}</b>
          <span>{phase >= 7 ? 'shared out' : phase >= 1 ? 'on the table' : 'no money yet'}</span>
        </div>
        <span className="hs-coin" aria-hidden="true">
          $25
        </span>
        <svg className="hs-bottle" viewBox="0 0 100 100" aria-hidden="true" style={{ transform: `rotate(${bottleDeg}deg)` }}>
          <g transform="translate(50 50) scale(0.5)">
            <path d="M-3.5 -36h7v8l4 6v22h-15v-22l4-6z" fill="#1b1a21" />
            <rect x="-3.5" y="-40" width="7" height="5" rx="1.5" fill="#ff5a1f" />
          </g>
        </svg>
        {people.map((p, i) => {
          const a = (-90 + (360 / n) * i) * (Math.PI / 180);
          const r = ROLES[p.role];
          const picked = phase >= 3 && i === PICK;
          const bar = phase >= 5 ? 100 : phase === 4 ? 58 : 0;
          return (
            <div
              key={p.name}
              className={`hs-seat${seated ? ' in' : ''}${picked ? ' picked' : ''}`}
              style={{ left: `${50 + 41 * Math.cos(a)}%`, top: `${50 + 41 * Math.sin(a)}%`, transitionDelay: seated && phase === 2 ? `${i * 110}ms` : '0ms' }}
            >
              <span className="hs-ava" style={{ boxShadow: `0 0 0 3px ${r.color}` }}>
                <Portrait name={p.name} size={46} photo={p.photo} />
              </span>
              <span className="hs-role" style={{ color: r.color }}>
                {r.name}
              </span>
              <span className={`hs-stat s-${st.replace(' ', '-').toLowerCase()}`}>{seated ? st : 'Open'}</span>
              <span className="hs-bar" aria-hidden="true">
                <i style={{ width: `${bar}%`, transitionDelay: phase === 4 ? `${i * 160}ms` : '0ms' }} />
              </span>
              <span className={`hs-plus${phase >= 7 ? ' on' : ''}`} style={{ transitionDelay: phase >= 7 ? `${i * 140}ms` : '0ms' }} aria-hidden="true">
                +$5
              </span>
            </div>
          );
        })}
      </div>

      <p className="hs-cap" aria-live="off">
        {CAPTION[phase]}
      </p>
      <ol className="hs-steps" aria-label="How a table works">
        {STEPS.map((s, i) => (
          <li key={s} className={i === STEP_OF[phase] ? 'on' : i < STEP_OF[phase] ? 'done' : ''}>
            <span>{i + 1}</span> {s}
          </li>
        ))}
      </ol>
      {!still ? (
        <button type="button" className="hs-pause" onClick={() => setPaused((v) => !v)} aria-pressed={paused}>
          {paused ? 'Play animation' : 'Pause animation'}
        </button>
      ) : null}
    </div>
  );
}
