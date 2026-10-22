'use client';
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { CATEGORIES, DEFAULT_MODE, DEFAULT_TABLE, EVIDENCE, EVIDENCE_KEYS, GOALS, MODES, MODE_KEYS, PERSPECTIVES, PERSPECTIVE_OF, ROLES, ROLE_KEYS, STAGES, defaultEvidence, money, type EvidenceKey, type ModeKey, type RoleKey } from '@/lib/roles.ts';
import { createTableAction } from '@/app/actions/tables.ts';
import { RoundTableSvg } from './RoundTable.tsx';

const STEP_NAMES = ['Product', 'Brief', 'Seats', 'Review'];

interface Draft {
  name: string;
  tagline: string;
  url: string;
  description: string;
  category: string;
  audience: string;
  stage: string;
  question: string;
  instructions: string;
  competitors: string;
  testScope: string;
  deadlineDays: number;
  seats: { role: RoleKey; dollars: string; mode: ModeKey; evidence: EvidenceKey; criteria: string }[];
}

function Publish() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-ember btn-lg" type="submit" disabled={pending}>
      {pending ? 'Setting the table…' : 'Put it on the table'}
    </button>
  );
}

export function SubmitWizard({ paidAllowed, minCents, maxCents, feePercent }: { paidAllowed: boolean; minCents: number; maxCents: number; feePercent: number }) {
  const [step, setStep] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [goal, setGoal] = useState<string | null>(null);
  const [d, setD] = useState<Draft>({
    name: '',
    tagline: '',
    url: '',
    description: '',
    category: '',
    audience: '',
    stage: '',
    question: '',
    instructions: '',
    competitors: '',
    testScope: '',
    deadlineDays: 7,
    seats: DEFAULT_TABLE.map((role) => ({ role, dollars: '0', mode: DEFAULT_MODE, evidence: defaultEvidence(role), criteria: '' })),
  });
  const [state, action] = useActionState(createTableAction, {});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));
  const setSeat = (i: number, patch: Partial<Draft['seats'][number]>) => setD((x) => ({ ...x, seats: x.seats.map((s, j) => (j === i ? { ...s, ...patch } : s)) }));

  const applyGoal = (key: string) => {
    const g = GOALS.find((x) => x.key === key);
    if (!g) return;
    setGoal(key);
    setD((x) => ({ ...x, seats: x.seats.map((s, i) => ({ ...s, role: g.roles[i], evidence: defaultEvidence(g.roles[i]) })) }));
  };

  const cents = d.seats.map((s) => Math.round((Number(s.dollars) || 0) * 100));
  const pool = cents.reduce((a, b) => a + b, 0);
  const fee = Math.round((pool * feePercent) / 100);
  const minutes = d.seats.reduce((a, s) => a + ROLES[s.role].minutes, 0);

  const check = (s: number): string | null => {
    if (s === 0) {
      if (!d.name.trim()) return 'Give the product a name.';
      if (d.tagline.trim().length < 3) return 'Add a one-line tagline.';
      if (!d.url.trim()) return 'Add a link to the product or prototype.';
      if (d.description.trim().length < 20) return 'Describe the product in at least 20 characters.';
      if (!d.category) return 'Pick a category.';
      if (!d.stage) return 'Pick a stage.';
      if (d.audience.trim().length < 2) return 'Say who it is for.';
    }
    if (s === 1) {
      if (d.question.trim().length < 8) return 'Ask the table one main question.';
      if (d.seats.some((x) => x.role === 'breaker') && !d.testScope.trim()) return 'You have a Breaker seat. Say what they may test.';
    }
    if (s === 2) {
      for (const c of cents) {
        if (c < 0 || (c > 0 && (c < minCents || c > maxCents))) return `Rewards are $0 (free) or between ${money(minCents)} and ${money(maxCents)}.`;
      }
      if (pool > 0 && !paidAllowed) return 'Paid seats are not available yet. Set every reward to $0.';
    }
    return null;
  };

  const next = () => {
    const p = check(step);
    setProblem(p);
    if (!p) setStep((s) => Math.min(3, s + 1));
  };

  const payload = JSON.stringify({
    name: d.name,
    tagline: d.tagline,
    url: d.url,
    description: d.description,
    category: d.category,
    audience: d.audience,
    stage: d.stage,
    question: d.question,
    instructions: d.instructions,
    competitors: d.competitors,
    testScope: d.testScope,
    deadlineDays: d.deadlineDays,
    seats: d.seats.map((s, i) => ({ role: s.role, rewardCents: cents[i], mode: s.mode, evidence: s.evidence, criteria: s.criteria })),
  });

  return (
    <div>
      <ol className="steps" aria-label="Progress" style={{ padding: 0 }}>
        {STEP_NAMES.map((n, i) => (
          <li key={n} aria-current={i === step ? 'step' : undefined}>
            <div className={`step-bar${i <= step ? ' done' : ''}`} />
            <div className={`step-name${i === step ? ' cur' : ''}`}>{n}</div>
          </li>
        ))}
      </ol>

      {step === 0 ? (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, ['--gap' as string]: '16px' }}>
          <legend className="h2" style={{ marginBottom: 6 }}>
            What are you putting on the table?
          </legend>
          <Text label="Product name" value={d.name} onChange={(v) => set('name', v)} max={60} placeholder="Lamp Notes" />
          <Text label="Tagline" value={d.tagline} onChange={(v) => set('tagline', v)} max={80} placeholder="Notes that resurface when they matter" />
          <Text label="Link to the product or prototype" value={d.url} onChange={(v) => set('url', v)} max={300} placeholder="https://" type="url" />
          <Area label="Description" value={d.description} onChange={(v) => set('description', v)} max={1500} hint="What it does, how it works, and anything a reviewer needs before opening it." />
          <div className="row row-wrap" style={{ ['--gap' as string]: '12px', alignItems: 'flex-start' }}>
            <label className="field grow" style={{ minWidth: 180 }}>
              <span className="label">Category</span>
              <select className="select" value={d.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">Choose…</option>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <div className="field grow" style={{ minWidth: 180, marginTop: 0 }}>
              <span className="label">Stage</span>
              <div className="chips" role="radiogroup" aria-label="Stage">
                {STAGES.map((s) => (
                  <button key={s.key} type="button" className="chip" role="radio" aria-checked={d.stage === s.key} aria-pressed={d.stage === s.key} onClick={() => set('stage', s.key)}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <Text label="Who is it for?" value={d.audience} onChange={(v) => set('audience', v)} max={140} placeholder="Freelance designers who juggle many clients" />
        </fieldset>
      ) : null}

      {step === 1 ? (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, ['--gap' as string]: '16px' }}>
          <legend className="h2" style={{ marginBottom: 6 }}>
            Brief the table
          </legend>
          <Area label="Your one main question" value={d.question} onChange={(v) => set('question', v)} max={240} rows={2} hint="Every seat answers it from their angle. Example: “Would a freelancer pay $8/month for this?”" />
          <Area label="Instructions for reviewers (optional)" value={d.instructions} onChange={(v) => set('instructions', v)} max={1500} hint="Test accounts, flows to try, anything to skip." />
          <Text label="Competitors or alternatives (optional)" value={d.competitors} onChange={(v) => set('competitors', v)} max={400} placeholder="Notion, Apple Notes, Mem" />
          <Area
            label={`What testers may test${d.seats.some((s) => s.role === 'breaker') ? '' : ' (optional)'}`}
            value={d.testScope}
            onChange={(v) => set('testScope', v)}
            max={800}
            rows={3}
            hint="Reviewers only test what you authorize here. Name the environment and anything that is off-limits."
          />
          <label className="field">
            <span className="label">Deadline</span>
            <select className="select" value={d.deadlineDays} onChange={(e) => set('deadlineDays', Number(e.target.value))} style={{ maxWidth: 220 }}>
              {[3, 5, 7, 10, 14, 21, 30].map((n) => (
                <option key={n} value={n}>
                  {n} days
                </option>
              ))}
            </select>
          </label>
        </fieldset>
      ) : null}

      {step === 2 ? (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, ['--gap' as string]: '18px' }}>
          <legend className="h2" style={{ marginBottom: 2 }}>
            Choose your five seats
          </legend>
          <div className="field">
            <span className="label">What do you want to find out?</span>
            <div className="chips" role="radiogroup" aria-label="What you want to find out">
              {GOALS.map((g) => (
                <button key={g.key} type="button" className="chip" role="radio" aria-checked={goal === g.key} aria-pressed={goal === g.key} onClick={() => applyGoal(g.key)}>
                  {g.label}
                </button>
              ))}
            </div>
            <span className="hint">We suggest the five seats that fit. You can change any of them below.</span>
          </div>
          <p className="muted small">Any mix works, including two of the same role. Each seat says how the reviewer may use AI and what evidence you need. Reviewers see these terms before they accept, and they cannot change afterwards. Leave a reward at $0 for a free practice seat.</p>
          <div className="seat-pick">
            {d.seats.map((s, i) => (
              <div className="seat-slot stack" key={i} style={{ ['--gap' as string]: '8px', borderTop: `3px solid ${ROLES[s.role].color}` }}>
                <label>
                  <span className="sr-only">Seat {i + 1} role</span>
                  <select className="select" value={s.role} onChange={(e) => setSeat(i, { role: e.target.value as RoleKey })}>
                    {ROLE_KEYS.map((r) => (
                      <option key={r} value={r}>
                        {ROLES[r].name}
                      </option>
                    ))}
                  </select>
                </label>
                <p className="tiny" style={{ color: 'var(--ink-2)', minHeight: 36 }}>
                  <b style={{ color: PERSPECTIVES[PERSPECTIVE_OF[s.role]].color }}>{PERSPECTIVES[PERSPECTIVE_OF[s.role]].name}.</b> {ROLES[s.role].asks}
                </p>
                <label>
                  <span className="sr-only">Seat {i + 1} contribution mode</span>
                  <select className="select" value={s.mode} onChange={(e) => setSeat(i, { mode: e.target.value as ModeKey })} title={MODES[s.mode].rule}>
                    {MODE_KEYS.map((m) => (
                      <option key={m} value={m}>
                        {MODES[m].name}
                        {m === DEFAULT_MODE ? ' (recommended)' : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className="sr-only">Seat {i + 1} evidence</span>
                  <select className="select" value={s.evidence} onChange={(e) => setSeat(i, { evidence: e.target.value as EvidenceKey })} title={EVIDENCE[s.evidence].detail}>
                    {EVIDENCE_KEYS.map((k) => (
                      <option key={k} value={k}>
                        Evidence: {EVIDENCE[k].name}
                      </option>
                    ))}
                  </select>
                </label>
                <details>
                  <summary className="tiny strong" style={{ cursor: 'pointer' }}>
                    Acceptance criteria{s.criteria ? ' ✓' : ''}
                  </summary>
                  <textarea
                    className="textarea"
                    value={s.criteria}
                    onChange={(e) => setSeat(i, { criteria: e.target.value.slice(0, 600) })}
                    placeholder="What must this take contain to be approved? e.g. answer my main question and list three specific findings."
                    style={{ minHeight: 80, marginTop: 6 }}
                    aria-label={`Seat ${i + 1} acceptance criteria`}
                  />
                </details>
                <label className="money-input">
                  <span aria-hidden="true">$</span>
                  <input
                    className="input"
                    inputMode="decimal"
                    value={s.dollars}
                    onChange={(e) => setSeat(i, { dollars: e.target.value.replace(/[^0-9.]/g, '').slice(0, 6) })}
                    aria-label={`Seat ${i + 1} reward in dollars`}
                    disabled={!paidAllowed}
                  />
                </label>
              </div>
            ))}
          </div>
          {!paidAllowed ? <p className="notice small">Paid seats are not available on this server yet, so every seat is free. Reviewers still build reputation.</p> : <p className="tiny muted">Paid seats: {money(minCents)}–{money(maxCents)} each.</p>}
          <div className="card card-mist">
            <RoundTableSvg
              seats={d.seats.map((s, i) => ({ id: `p${i}`, role: s.role, open: true, judgeName: null, rewardCents: cents[i] }))}
              rotation={0}
              lit={null}
              label="Preview of your table"
            />
          </div>
        </fieldset>
      ) : null}

      {step === 3 ? (
        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          <h2 className="h2">Check and publish</h2>
          <div className="card">
            <p className="strong">{d.name}</p>
            <p className="small muted">{d.tagline}</p>
            <p className="small" style={{ marginTop: 10 }}>
              <b>Main question:</b> {d.question}
            </p>
          </div>
          <div className="dt-wrap">
            <table className="dt">
              <thead>
                <tr>
                  <th>Seat</th>
                  <th>Delivers</th>
                  <th>AI use</th>
                  <th>Evidence</th>
                  <th className="r">Time</th>
                  <th className="r">Reward</th>
                </tr>
              </thead>
              <tbody>
                {d.seats.map((s, i) => (
                  <tr key={i}>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <span className="row" style={{ ['--gap' as string]: '7px' }}>
                        <span className="role-dot" style={{ background: ROLES[s.role].color }} />
                        <b>{ROLES[s.role].name}</b>
                      </span>
                    </td>
                    <td className="small">{ROLES[s.role].deliverable}</td>
                    <td className="small">{MODES[s.mode].short}</td>
                    <td className="small">{EVIDENCE[s.evidence].name}</td>
                    <td className="r num small">~{ROLES[s.role].minutes}m</td>
                    <td className="r num">{cents[i] ? money(cents[i]) : 'Free'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="card small">
            <div className="summary-row">
              <span>Reviewer rewards</span>
              <b className="num">{money(pool)}</b>
            </div>
            <div className="summary-row">
              <span>Platform fee ({feePercent}%)</span>
              <b className="num">{money(fee)}</b>
            </div>
            <div className="summary-row">
              <span>Total you pay</span>
              <b className="num">{money(pool + fee)}</b>
            </div>
            <div className="summary-row">
              <span>Reviewer effort</span>
              <span className="num">about {Math.round(minutes / 5) * 5} minutes in total</span>
            </div>
            <div className="summary-row">
              <span>Takes arrive</span>
              <span>within {d.deadlineDays} days{pool ? ', counted from funding' : ''}</span>
            </div>
          </div>
          {pool ? (
            <p className="notice notice-ember small">
              Next you will pay {money(pool + fee)} through Gumroad. Paid seats open once the payment is confirmed. You only owe a reward for takes you approve; undecided takes approve themselves after 7 days. Unfilled paid seats are refunded after the deadline.
            </p>
          ) : (
            <p className="notice small">This is a free table. It opens as soon as you publish.</p>
          )}
        </div>
      ) : null}

      {problem ? (
        <p className="notice notice-bad small" role="alert" style={{ marginTop: 18 }}>
          {problem}
        </p>
      ) : null}
      {state.error ? (
        <p className="notice notice-bad small" role="alert" style={{ marginTop: 18 }}>
          {state.error}
        </p>
      ) : null}

      <div className="row spread" style={{ marginTop: 28 }}>
        {step > 0 ? (
          <button className="btn" type="button" onClick={() => (setProblem(null), setStep((s) => s - 1))}>
            Back
          </button>
        ) : (
          <span />
        )}
        {step < 3 ? (
          <button className="btn btn-ink" type="button" onClick={next}>
            Continue
          </button>
        ) : (
          <form action={action}>
            <input type="hidden" name="payload" value={payload} />
            <Publish />
          </form>
        )}
      </div>
    </div>
  );
}

function Text({ label, value, onChange, max, placeholder, type = 'text' }: { label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string; type?: string }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <input className="input" type={type} value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Area({ label, value, onChange, max, hint, rows = 4 }: { label: string; value: string; onChange: (v: string) => void; max: number; hint?: string; rows?: number }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <textarea className="textarea" rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} style={{ minHeight: rows * 26 }} />
      {hint ? <span className="hint">{hint}</span> : null}
    </label>
  );
}
