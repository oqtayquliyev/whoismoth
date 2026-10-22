'use client';
// Submit flow: 1 which roles you need → 2 your budget → 3 the product (link or screenshot, public or private) → 4 review.
import { useActionState, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { CATEGORIES, DEFAULT_MODE, DEFAULT_TABLE, GOALS, MAIN_ROLES, ROLES, ROLE_ORDER, STAGES, defaultEvidence, inWorkingOrder, money, type RoleKey } from '@/lib/roles.ts';
import { createTableAction } from '@/app/actions/tables.ts';
import { RoundTableSvg } from './RoundTable.tsx';
import { RolePicker } from './RolePicker.tsx';
import { shrinkImage } from './ImagePicker.tsx';
import { floorFor, suggestedFor } from '@/lib/pricing.ts';

const STEP_NAMES = ['Roles', 'Budget', 'Product', 'Review'];
const SEATS = 5;
const MAX_BYTES = 5 * 1024 * 1024;

interface Draft {
  name: string;
  tagline: string;
  url: string;
  imageId: string | null;
  description: string;
  category: string;
  audience: string;
  stage: string;
  question: string;
  instructions: string;
  competitors: string;
  testScope: string;
  deadlineDays: number;
  visibility: 'public' | 'private';
  anonymous: boolean;
}

function Publish() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-ember btn-lg" type="submit" disabled={pending}>
      {pending ? 'Setting the table…' : 'Put it on the table'}
    </button>
  );
}

export interface WizardInitial {
  draft: Partial<Draft>;
  roles: RoleKey[];
  cents: number[];
  workOrder: 'parallel' | 'sequential';
}

export function SubmitWizard({ paidAllowed, minCents, maxCents, feePercent, minHourlyCents, newSeatCapCents, initial }: { paidAllowed: boolean; minCents: number; maxCents: number; feePercent: number; minHourlyCents: number; newSeatCapCents: number | null; initial?: WizardInitial }) {
  const [step, setStep] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [roles, setRoles] = useState<RoleKey[]>(initial?.roles ?? []);
  const [workOrder, setWorkOrder] = useState<'parallel' | 'sequential'>(initial?.workOrder ?? 'parallel');
  const [idem] = useState(() => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '') : String(Math.random()).slice(2) + Date.now()));
  const [dollars, setDollars] = useState<Record<string, string>>(() => {
    if (!initial) return {};
    const ord = inWorkingOrder(initial.roles.map((role, i) => ({ role, cents: initial.cents[i] ?? 0 })));
    return Object.fromEntries(ord.map((s, i) => [`${s.role}-${i}`, s.cents ? String(s.cents / 100) : '']));
  });
  const [how, setHow] = useState<'link' | 'shot'>('link');
  const [shot, setShot] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [d, setD] = useState<Draft>({
    name: '', tagline: '', url: '', imageId: null, description: '', category: '', audience: '', stage: '',
    question: '', instructions: '', competitors: '', testScope: '', deadlineDays: 7, visibility: 'public', anonymous: false,
    ...(initial?.draft ?? {}),
  });
  const [state, action] = useActionState(createTableAction, {});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const ordered = inWorkingOrder(roles.map((role) => ({ role })));
  const keyOf = (i: number) => `${ordered[i]?.role}-${i}`;
  const cents = ordered.map((_, i) => Math.round((Number(dollars[keyOf(i)]) || 0) * 100));
  const pool = cents.reduce((a, b) => a + b, 0);
  const fee = Math.round((pool * feePercent) / 100);
  const hasBreaker = roles.includes('breaker');

  const setAll = (v: string) => setDollars(Object.fromEntries(ordered.map((_, i) => [keyOf(i), v])));

  const upload = async (f: File | undefined) => {
    if (!f) return;
    setProblem(null);
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return setProblem('Upload a PNG, JPG, WebP or GIF screenshot.');
    if (f.size > MAX_BYTES) return setProblem('That file is over 5 MB. Choose a smaller screenshot.');
    setUploading(true);
    try {
      const blob = await shrinkImage(f);
      const fd = new FormData();
      fd.append('file', blob, f.name);
      const res = await fetch('/api/uploads', { method: 'POST', body: fd });
      const j = (await res.json().catch(() => ({}))) as { id?: string; url?: string; error?: string };
      if (!res.ok || !j.id) setProblem(j.error ?? 'Upload failed. Try again.');
      else {
        set('imageId', j.id);
        setShot({ url: j.url!, name: f.name });
      }
    } catch {
      setProblem('Upload failed. Check your connection and try again.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const check = (s: number): string | null => {
    if (s === 0 && roles.length !== SEATS) return `Pick ${SEATS} roles for your table (${roles.length} so far).`;
    if (s === 1) {
      for (const c of cents) if (c < 0 || (c > 0 && (c < minCents || c > maxCents))) return `Each price is $0 (free) or between ${money(minCents)} and ${money(maxCents)}.`;
      for (let i = 0; i < cents.length; i++) {
        if (cents[i] > 0 && minHourlyCents > 0 && cents[i] < floorFor(ordered[i].role, minHourlyCents)) return `A ${ROLES[ordered[i].role].name} seat takes about ${ROLES[ordered[i].role].minutes} minutes, so it has to pay at least ${money(floorFor(ordered[i].role, minHourlyCents))} to be fair.`;
        if (newSeatCapCents !== null && cents[i] > newSeatCapCents) return `While your account is new a seat can pay up to ${money(newSeatCapCents)}. The limit lifts as you complete work.`;
      }
      if (pool > 0 && !paidAllowed) return 'Paid seats are not available yet. Set every price to $0.';
    }
    if (s === 2) {
      if (!d.name.trim()) return 'Give the product a name.';
      if (d.tagline.trim().length < 3) return 'Add a one-line tagline.';
      if (how === 'link' && !d.url.trim()) return 'Add a link to the product.';
      if (how === 'shot' && !d.imageId) return 'Upload a screenshot, or switch to a link.';
      if (d.description.trim().length < 20) return 'Describe the product in at least 20 characters.';
      if (!d.category) return 'Pick a category.';
      if (!d.stage) return 'Pick a stage.';
      if (d.audience.trim().length < 2) return 'Say who it is for.';
      if (d.question.trim().length < 8) return 'Ask the table one main question.';
      if (hasBreaker && how === 'shot') return 'A Security tester needs a link to the product on its own domain, so you can prove you own it. Switch to a link.';
      if (hasBreaker && !d.testScope.trim()) return 'You have a Security tester. Say what they may test (under More details).';
    }
    return null;
  };

  const next = () => {
    if (uploading) return;
    const p = check(step);
    setProblem(p);
    if (!p) setStep((s) => Math.min(3, s + 1));
  };

  const payload = JSON.stringify({
    ...d,
    url: how === 'link' ? d.url : '',
    imageId: how === 'shot' ? d.imageId : null,
    workOrder,
    seats: ordered.map((s, i) => ({ role: s.role, rewardCents: cents[i], mode: DEFAULT_MODE, evidence: defaultEvidence(s.role), criteria: '' })),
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
        <div className="stack" style={{ ['--gap' as string]: '16px' }}>
          <h2 className="h2">Which roles do you need?</h2>
          <p className="muted small">Pick {SEATS}. They sit in working order, and the bottle points at the next step that needs someone.</p>
          <div className="chips">
            <button type="button" className="chip" onClick={() => setRoles([...DEFAULT_TABLE])} aria-pressed={roles.join() === DEFAULT_TABLE.join()}>
              Recommended mix
            </button>
            {GOALS.slice(0, 6).map((g) => (
              <button key={g.key} type="button" className="chip" aria-pressed={roles.join() === g.roles.join()} onClick={() => setRoles([...g.roles])}>
                {g.label}
              </button>
            ))}
          </div>
          <RolePicker main={MAIN_ROLES} max={SEATS} value={roles} onChange={setRoles} />
        </div>
      ) : null}

      {step === 1 ? (
        <div className="stack" style={{ ['--gap' as string]: '16px' }}>
          <h2 className="h2">What is your budget?</h2>
          <p className="muted small">Set a price for each role, any amount from {money(minCents)} to {money(maxCents)}. $0 makes a free seat.</p>
          {paidAllowed ? (
            <div className="chips">
              <button type="button" className="chip" onClick={() => setAll('0')}>All free</button>
              <button type="button" className="chip" onClick={() => setAll('5')}>$5 each</button>
              <button type="button" className="chip" onClick={() => setAll('10')}>$10 each</button>
              <button type="button" className="chip" onClick={() => setAll('25')}>$25 each</button>
              <button type="button" className="chip" onClick={() => setDollars(Object.fromEntries(ordered.map((s, i) => [keyOf(i), String(suggestedFor(s.role, minHourlyCents || 1200) / 100)])))}>Suggested prices</button>
            </div>
          ) : (
            <p className="notice small">Paid seats are not available on this server yet, so every seat is free. Reviewers still build reputation.</p>
          )}
          <div className="bd-list">
            {ordered.map((s, i) => (
              <label key={keyOf(i)} className="bd-row" style={{ ['--c' as string]: ROLES[s.role].color }}>
                <span className="bd-n">{i + 1}</span>
                <span className="bd-t">
                  <b>{ROLES[s.role].name}</b>
                  <i>{ROLE_ORDER[s.role].step}</i>
                  <i>Fair floor {money(floorFor(s.role, minHourlyCents || 1200))} · suggested {money(suggestedFor(s.role, minHourlyCents || 1200))}</i>
                </span>
                <span className="money-input">
                  <span aria-hidden="true">$</span>
                  <input className="input" inputMode="decimal" value={dollars[keyOf(i)] ?? ''} placeholder="0" disabled={!paidAllowed} onChange={(e) => setDollars((x) => ({ ...x, [keyOf(i)]: e.target.value.replace(/[^0-9.]/g, '').slice(0, 6) }))} aria-label={`${ROLES[s.role].name} price in dollars`} />
                </span>
              </label>
            ))}
          </div>
          <div className="field">
            <span className="label">How should the table work?</span>
            <div className="chips" role="radiogroup" aria-label="Working order">
              <button type="button" className="chip" role="radio" aria-checked={workOrder === 'parallel'} aria-pressed={workOrder === 'parallel'} onClick={() => setWorkOrder('parallel')}>All at once</button>
              <button type="button" className="chip" role="radio" aria-checked={workOrder === 'sequential'} aria-pressed={workOrder === 'sequential'} onClick={() => setWorkOrder('sequential')}>In order</button>
            </div>
            <span className="hint">{workOrder === 'parallel' ? 'Fastest: every role can start straight away.' : 'Each role starts after the one before it is approved, and reads their summary first. Slower, with less repeated work. You can skip a step later.'}</span>
          </div>
          <div className="card card-mist small">
            <div className="summary-row"><span>Rewards</span><b className="num">{money(pool)}</b></div>
            <div className="summary-row"><span>Platform fee ({feePercent}%)</span><b className="num">{money(fee)}</b></div>
            <div className="summary-row"><span>Total</span><b className="num">{money(pool + fee)}</b></div>
          </div>
        </div>
      ) : null}

      {step === 2 ? (
        <fieldset className="stack" style={{ border: 0, padding: 0, margin: 0, ['--gap' as string]: '16px' }}>
          <legend className="h2" style={{ marginBottom: 6 }}>What are you putting on the table?</legend>
          <Text label="Name" value={d.name} onChange={(v) => set('name', v)} max={60} placeholder="Lamp Notes" />
          <Text label="Tagline" value={d.tagline} onChange={(v) => set('tagline', v)} max={80} placeholder="Notes that resurface when they matter" />

          <div className="field">
            <span className="label">Show them the product</span>
            <div className="chips" role="radiogroup" aria-label="How to share the product">
              <button type="button" className="chip" role="radio" aria-checked={how === 'link'} aria-pressed={how === 'link'} onClick={() => setHow('link')}>Link</button>
              <button type="button" className="chip" role="radio" aria-checked={how === 'shot'} aria-pressed={how === 'shot'} onClick={() => setHow('shot')}>Screenshot</button>
            </div>
            {how === 'link' ? (
              <input className="input" type="url" value={d.url} maxLength={300} placeholder="https://" onChange={(e) => set('url', e.target.value)} aria-label="Link to the product" style={{ marginTop: 8 }} />
            ) : (
              <div style={{ marginTop: 8 }}>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => upload(e.target.files?.[0])} disabled={uploading} aria-label="Screenshot" />
                <span className="hint">PNG, JPG, WebP or GIF, up to 5 MB. Large images are shrunk for you.</span>
                {uploading ? <p className="small muted">Uploading…</p> : null}
                {shot ? (
                  <div className="up-prev">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shot.url} alt="Your screenshot" />
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => { setShot(null); set('imageId', null); }}>Remove</button>
                  </div>
                ) : null}
              </div>
            )}
          </div>

          <Area label="Description" value={d.description} onChange={(v) => set('description', v)} max={1500} hint="What it does and anything a reviewer needs before opening it." />
          <div className="row row-wrap" style={{ ['--gap' as string]: '12px', alignItems: 'flex-start' }}>
            <label className="field grow" style={{ minWidth: 180 }}>
              <span className="label">Category</span>
              <select className="select" value={d.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">Choose…</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <div className="field grow" style={{ minWidth: 180, marginTop: 0 }}>
              <span className="label">Stage</span>
              <div className="chips" role="radiogroup" aria-label="Stage">
                {STAGES.map((s) => (
                  <button key={s.key} type="button" className="chip" role="radio" aria-checked={d.stage === s.key} aria-pressed={d.stage === s.key} onClick={() => set('stage', s.key)}>{s.label}</button>
                ))}
              </div>
            </div>
          </div>
          <Text label="Who is it for?" value={d.audience} onChange={(v) => set('audience', v)} max={140} placeholder="Freelance designers who juggle many clients" />
          <Area label="Your one main question" value={d.question} onChange={(v) => set('question', v)} max={240} rows={2} hint="Every seat answers it from their angle." />

          <div className="field">
            <span className="label">Who can see this table?</span>
            <div className="vis-opts" role="radiogroup" aria-label="Visibility">
              <button type="button" role="radio" aria-checked={d.visibility === 'public'} className={`vis-opt${d.visibility === 'public' ? ' on' : ''}`} onClick={() => set('visibility', 'public')}>
                <b>Public</b><span>Listed on the site. Anyone can take an open seat.</span>
              </button>
              <button type="button" role="radio" aria-checked={d.visibility === 'private'} className={`vis-opt${d.visibility === 'private' ? ' on' : ''}`} onClick={() => set('visibility', 'private')}>
                <b>Private</b><span>Hidden from the site. Only people you invite by link can see it.</span>
              </button>
            </div>
            <label className="check-row">
              <input type="checkbox" checked={d.anonymous} onChange={(e) => set('anonymous', e.target.checked)} />
              <span>Show participants as “Anonymous” to everyone but me</span>
            </label>
          </div>

          <details>
            <summary className="small strong" style={{ cursor: 'pointer' }}>More details (optional)</summary>
            <div className="stack" style={{ ['--gap' as string]: '14px', marginTop: 12 }}>
              <Area label="Instructions for reviewers" value={d.instructions} onChange={(v) => set('instructions', v)} max={1500} hint="Test accounts, flows to try, anything to skip." />
              <Text label="Competitors or alternatives" value={d.competitors} onChange={(v) => set('competitors', v)} max={400} placeholder="Notion, Apple Notes, Mem" />
              <Area label={`What testers may test${hasBreaker ? ' (required)' : ''}`} value={d.testScope} onChange={(v) => set('testScope', v)} max={800} rows={3} hint="Name the environment and anything off-limits." />
              <label className="field">
                <span className="label">Deadline</span>
                <select className="select" value={d.deadlineDays} onChange={(e) => set('deadlineDays', Number(e.target.value))} style={{ maxWidth: 220 }}>
                  {[3, 5, 7, 10, 14, 21, 30].map((n) => <option key={n} value={n}>{n} days</option>)}
                </select>
              </label>
            </div>
          </details>
        </fieldset>
      ) : null}

      {step === 3 ? (
        <div className="stack" style={{ ['--gap' as string]: '20px' }}>
          <h2 className="h2">Check and publish</h2>
          <div className="card">
            <p className="strong">{d.name}</p>
            <p className="small muted">{d.tagline}</p>
            <p className="small" style={{ marginTop: 10 }}><b>Main question:</b> {d.question}</p>
            <div className="tags" style={{ marginTop: 10 }}>
              <span className="pill">{d.visibility === 'private' ? 'Private' : 'Public'}</span>
              {d.anonymous ? <span className="pill">Anonymous</span> : null}
              <span className="pill">{how === 'link' ? 'Link' : 'Screenshot'}</span>
            </div>
          </div>
          <div className="card card-mist">
            <RoundTableSvg seats={ordered.map((s, i) => ({ id: `p${i}`, role: s.role, open: true, judgeName: null, rewardCents: cents[i] }))} rotation={0} lit={null} label="Preview of your table" centerTitle={d.name || 'Your table'} centerSub={money(pool)} />
          </div>
          <div className="card small">
            <div className="summary-row"><span>Reviewer rewards</span><b className="num">{money(pool)}</b></div>
            <div className="summary-row"><span>Platform fee ({feePercent}%)</span><b className="num">{money(fee)}</b></div>
            <div className="summary-row"><span>Total you pay</span><b className="num">{money(pool + fee)}</b></div>
            <div className="summary-row"><span>Takes arrive</span><span>within {d.deadlineDays} days{pool ? ', counted from funding' : ''}</span></div>
          </div>
          {pool ? (
            <p className="notice notice-ember small">Next you will pay {money(pool + fee)} through Gumroad. Paid seats open once the payment is confirmed. You only owe a reward for takes you approve. Seats nobody fills come back to you as platform credit after the deadline (or as a cash refund on request).</p>
          ) : (
            <p className="notice small">This is a free table. It opens as soon as you publish.</p>
          )}
          {d.visibility === 'private' ? <p className="notice small">After publishing, open your table and create an invite link for each seat.</p> : null}
        </div>
      ) : null}

      {problem ? <p className="notice notice-bad small" role="alert" style={{ marginTop: 18 }}>{problem}</p> : null}
      {state.error ? <p className="notice notice-bad small" role="alert" style={{ marginTop: 18 }}>{state.error}</p> : null}

      <div className="row spread" style={{ marginTop: 28 }}>
        {step > 0 ? (
          <button className="btn" type="button" onClick={() => (setProblem(null), setStep((s) => s - 1))}>Back</button>
        ) : (
          <span />
        )}
        {step < 3 ? (
          <button className="btn btn-ink" type="button" onClick={next} disabled={uploading}>Continue</button>
        ) : (
          <form action={action}>
            <input type="hidden" name="payload" value={payload} />
            <input type="hidden" name="idem" value={idem} />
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
