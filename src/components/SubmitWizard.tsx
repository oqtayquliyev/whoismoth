'use client';
// Submit flow: 1 which roles you need (3 to any number, from the role market or typed) → 2 your budget (a fixed amount from $25 or your own) and how it is split
// → 3 the product (link or screenshot, public or private) → 4 review. Every table is paid; big budgets start with a deposit.
import { useActionState, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { lensFor, CATEGORIES, DEFAULT_MODE, DEFAULT_TABLE, GOALS, MAIN_ROLES, ROLES, ROLE_ORDER, STAGES, defaultEvidence, inWorkingOrder, money, type RoleKey } from '@/lib/roles.ts';
import { createTableAction } from '@/app/actions/tables.ts';
import { RoundTableSvg } from './RoundTable.tsx';
import { RolePicker } from './RolePicker.tsx';
import { shrinkImage } from './ImagePicker.tsx';
import { floorFor } from '@/lib/pricing.ts';
import { MIN_BUDGET_CENTS, MIN_SEATS, depositFor, evenSplit, feesFor, splitBudget, type FeeTier, type Tier } from '@/lib/budget.ts';
import { COUNTRIES } from '@/lib/countries.ts';
<<<<<<< HEAD
import { LEAD_ROLE, POPULAR_TEMPLATES, TEAM_TEMPLATES, type TeamTemplate } from '@/lib/teamTemplates.ts';
import { RoundTableSvg } from './RoundTable.tsx';
import { MiniTable } from './MiniTable.tsx';
import { RoleSearch } from './RoleSearch.tsx';
import { IChevronDown, IHr, IPlus, ISearch } from './Icons.tsx';
=======
>>>>>>> parent of 5981b62 (redesign layout)

const STEP_NAMES = ['Roles', 'Budget', 'Product', 'Review'];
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
  clientCountry: string;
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
  /** Specialised seats carried over from a duplicated table. */
  specials?: { label: string; role: RoleKey }[];
  workOrder: 'parallel' | 'sequential';
  budgetCents?: number;
}

export interface WizardRules {
  maxSeats: number;
  presets: number[];
  tiers: Tier[];
  hasCustom: boolean;
  depositAboveCents: number;
  depositPercent: number;
}

type Special = { label: string; role: RoleKey };
type Hourly = { rate: string; hours: string };

export function SubmitWizard({ minCents, feeTiers, minHourlyCents, rules, country, initial, specs = [], preRole }: { minCents: number; feeTiers: FeeTier[]; minHourlyCents: number; rules: WizardRules; country: string; initial?: WizardInitial; specs?: string[]; preRole?: string }) {
<<<<<<< HEAD
  const MAX = rules.maxSeats;
  const titles = useMemo(() => {
    const core = (Object.keys(ROLES) as RoleKey[]).map((k) => ROLES[k].name);
    const seen = new Set<string>();
    return [...core, ...specs].filter((t) => (seen.has(t.toLowerCase()) ? false : (seen.add(t.toLowerCase()), true))).sort((a, b) => a.localeCompare(b));
  }, [specs]);

  const [team, setTeam] = useState<TeamRole[]>(() => {
    const out: TeamRole[] = [];
    if (initial) {
      initial.roles.forEach((k, i) => out.push(makeRole(ROLES[k].name, initial.cents[i] ?? 0)));
      (initial.specials ?? []).forEach((s) => out.push({ ...makeRole(s.label), role: s.role }));
    }
    if (preRole) out.push(makeRole(preRole));
    return out;
  });
  const [template, setTemplate] = useState<string>('own');
  const [tplQ, setTplQ] = useState('');
  const [leadNote, setLeadNote] = useState(false);
  const [sequential, setSequential] = useState<boolean>(initial?.workOrder === 'sequential');
=======
  const SEATS = rules.maxSeats;
  // Specialised roles from the role market or typed by the client. Each works through a lens (its take form and order).
  const [specials, setSpecials] = useState<Special[]>(() => [...(initial?.specials ?? []), ...(preRole ? [{ label: preRole.slice(0, 70), role: lensFor(preRole) }] : [])]);
  const [specQ, setSpecQ] = useState('');
  const [hourly, setHourly] = useState<Record<string, Hourly | undefined>>({});
>>>>>>> parent of 5981b62 (redesign layout)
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
  const [budget, setBudget] = useState<number>(initial?.budgetCents ?? (initial ? initial.cents.reduce((a, b) => a + b, 0) : 10000));
  const [custom, setCustom] = useState<string>(initial?.budgetCents && !rules.presets.includes(initial.budgetCents) ? String(initial.budgetCents / 100) : '');
  const [how, setHow] = useState<'link' | 'shot'>('link');
  const [shot, setShot] = useState<{ url: string; name: string } | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const [d, setD] = useState<Draft>({
    name: '', tagline: '', url: '', imageId: null, description: '', category: '', audience: '', stage: '',
    question: '', instructions: '', competitors: '', testScope: '', deadlineDays: 7, visibility: 'public', anonymous: false, clientCountry: country,
    ...(initial?.draft ?? {}),
  });
  const [state, action] = useActionState(createTableAction, {});
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((x) => ({ ...x, [k]: v }));

  const ordered = inWorkingOrder([...roles.map((role) => ({ role, label: '' })), ...specials]);
  const seatCount = ordered.length;
  const keyOf = (i: number) => `${ordered[i]?.role}-${ordered[i]?.label ?? ''}-${i}`;
  const nameOf = (i: number) => ordered[i]?.label || ROLES[ordered[i].role].name;
  const hourlyCents = (h: Hourly | undefined) => (h ? Math.round(Math.round((Number(h.rate) || 0) * 100) * (Number(h.hours) || 0)) : 0);
  const cents = ordered.map((_, i) => (hourly[keyOf(i)] ? hourlyCents(hourly[keyOf(i)]) : Math.round((Number(dollars[keyOf(i)]) || 0) * 100)));
  const addSpecial = (raw: string) => {
    const label = raw.replace(/\s+/g, ' ').trim().slice(0, 70);
    if (label.length < 2 || specials.some((x) => x.label.toLowerCase() === label.toLowerCase())) return;
    setSpecials((x) => [...x, { label, role: lensFor(label) }]);
    setSpecQ('');
  };
  const seatSum = cents.reduce((a, b) => a + b, 0);
  const { poolCents: pool, feeCents: fee, totalCents: total, feePercent } = splitBudget(budget, feeTiers);
  const proFeePercent = feesFor(budget, feeTiers).proPct;
  const cheaper = feeTiers.find((t) => t.fromCents > budget);
  const left = pool - seatSum;
  const deposit = depositFor(total, { depositAboveCents: rules.depositAboveCents, depositPercent: rules.depositPercent, tiers: rules.tiers, custom: rules.hasCustom ? { url: 'x', productId: 'x' } : null });
  const hasBreaker = roles.includes('breaker');

  const splitEvenly = (b = budget, list = ordered) => {
    const parts = evenSplit(b, list.length);
    setDollars(Object.fromEntries(list.map((s, i) => [`${s.role}-${s.label ?? ''}-${i}`, String(parts[i] / 100)])));
  };
<<<<<<< HEAD
  const applyTemplate = (key: string) => {
    setTemplate(key);
    if (key === 'own') return setTeam((t) => t.filter((r) => r.hr));
    const tp = TEAM_TEMPLATES.find((x) => x.key === key)!;
    setSequential(tp.sequential);
    setTeam((t) => {
      const lead = t.filter((r) => r.hr);
      return [...lead, ...tp.roles.filter((r) => !lead.some((l) => l.title === r.title)).map((r) => makeRole(r.title, r.cents, r.responsibilities))];
    });
  };
  const toggleHr = () => {
    const on = team.some((r) => r.hr);
    setTeam((t) => (on ? t.filter((r) => !r.hr) : [makeRole(LEAD_ROLE.title, LEAD_ROLE.cents, LEAD_ROLE.responsibilities, true), ...t.filter((r) => r.title !== LEAD_ROLE.title)]));
    if (!on) setLeadNote(true);
  };
  const tplMatches = TEAM_TEMPLATES.filter((t) => !tplQ.trim() || `${t.name} ${t.roles.map((r) => r.title).join(' ')}`.toLowerCase().includes(tplQ.trim().toLowerCase()));
  const tplCard = (t: TeamTemplate, big = false) => (
    <button key={t.key} type="button" role="radio" aria-checked={template === t.key} className={`tb-tpl${big ? ' tb-tpl-big' : ''}${template === t.key ? ' on' : ''}`} onClick={() => applyTemplate(t.key)}>
      <MiniTable seats={t.roles.map((r) => ({ name: r.title, open: true }))} size={big ? 84 : 64} prices={false} />
      <span className="tb-tpl-t">
        <b>{t.name}</b>
        <span>{t.roles.map((r) => r.title).join(' · ')}</span>
        <i>
          {t.roles.length} roles · {t.sequential ? 'In order' : 'Flexible'}
        </i>
      </span>
    </button>
  );
  const move = (i: number, dir: -1 | 1) =>
    setTeam((t) => {
      const j = i + dir;
      if (j < 0 || j >= t.length) return t;
      const c = [...t];
      [c[i], c[j]] = [c[j], c[i]];
      return c;
=======
  const pickBudget = (c: number) => {
    setBudget(c);
    splitEvenly(c);
  };
  const weighted = () => {
    // Longer jobs get a bigger share: split by each role's usual time.
    const mins = ordered.map((s) => ROLES[s.role].minutes);
    const all = mins.reduce((a, b) => a + b, 0);
    let rest = pool;
    const parts = mins.map((m, i) => {
      if (i === mins.length - 1) return rest;
      const v = Math.floor((pool * m) / all / 100) * 100;
      rest -= v;
      return v;
>>>>>>> parent of 5981b62 (redesign layout)
    });
    setDollars(Object.fromEntries(ordered.map((s, i) => [keyOf(i), String(parts[i] / 100)])));
  };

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
    if (s === 0 && (seatCount < MIN_SEATS || seatCount > SEATS)) return `Pick ${MIN_SEATS} to ${SEATS} roles for your table (${seatCount} so far).`;
    if (s === 1) {
      if (budget < MIN_BUDGET_CENTS) return `The minimum budget is ${money(MIN_BUDGET_CENTS)}.`;
      for (let i = 0; i < cents.length; i++) {
        if (cents[i] < minCents) return `Every seat is paid: at least ${money(minCents)} each.`;
        const h = hourly[keyOf(i)];
        if (h) {
          if (minHourlyCents > 0 && Math.round((Number(h.rate) || 0) * 100) < minHourlyCents) return `${nameOf(i)}: hourly seats pay at least ${money(minHourlyCents)} an hour.`;
          continue;
        }
        if (minHourlyCents > 0 && cents[i] < floorFor(ordered[i].role, minHourlyCents)) return `A ${nameOf(i)} seat takes about ${ROLES[ordered[i].role].minutes} minutes, so it has to pay at least ${money(floorFor(ordered[i].role, minHourlyCents))} to be fair. Raise the budget or move money to it.`;
      }
      if (left !== 0) return left > 0 ? `${money(left)} of the team's share is not given to a seat yet. Split it, or press “Split evenly”.` : `The seats add up to ${money(-left)} more than the team's share. Lower a seat or raise the budget.`;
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
    if (!p) {
      // Entering the budget step for the first time: share the budget out evenly.
      if (step === 0 && seatSum === 0) splitEvenly(budget, ordered);
      setStep((s) => Math.min(3, s + 1));
    }
  };

  const payload = JSON.stringify({
    ...d,
    url: how === 'link' ? d.url : '',
    imageId: how === 'shot' ? d.imageId : null,
    workOrder,
    budgetCents: budget,
    seats: ordered.map((s, i) => {
      const h = hourly[keyOf(i)];
      return {
        role: s.role,
        label: s.label,
        rewardCents: cents[i],
        mode: DEFAULT_MODE,
        evidence: defaultEvidence(s.role),
        criteria: '',
        ...(h ? { pricing: 'hourly', hourlyRateCents: Math.round((Number(h.rate) || 0) * 100), maxHours: Number(h.hours) || 0 } : {}),
      };
    }),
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
<<<<<<< HEAD
        <div className="tb-cols">
        <div className="tb-body">
          <h1 className="tb-h">Build your team</h1>

          <section className="tb-block">
            <h2 className="tb-label">Popular templates</h2>
            <div className="tb-popular" role="radiogroup" aria-label="Popular templates">
              {POPULAR_TEMPLATES.map((t) => tplCard(t, true))}
            </div>
            <div className="tb-tpl-bar">
              <h2 className="tb-label">All templates</h2>
              <label className="tb-tpl-search">
                <ISearch size={16} />
                <input value={tplQ} onChange={(e) => setTplQ(e.target.value)} placeholder="Search templates" aria-label="Search templates" />
              </label>
            </div>
            <div className="tb-slider" role="radiogroup" aria-label="Templates">
              <button type="button" role="radio" aria-checked={template === 'own'} className={`tb-tpl tb-own${template === 'own' ? ' on' : ''}`} onClick={() => applyTemplate('own')}>
                <span className="tb-own-ico">
                  <IPlus size={22} />
                </span>
                <span className="tb-tpl-t">
                  <b>Create your own table</b>
                  <span>Pick every role yourself</span>
                </span>
              </button>
              {tplMatches.map((t) => tplCard(t))}
              {!tplMatches.length ? <p className="tb-hint" style={{ alignSelf: 'center' }}>No template matches. Create your own table.</p> : null}
            </div>
          </section>

          <section className="tb-block">
            <div className="tb-row-head">
              <h2 className="tb-label">Roles</h2>
              <div className="seg" role="radiogroup" aria-label="Working order">
                <button type="button" role="radio" aria-checked={!sequential} onClick={() => setSequential(false)}>
                  Flexible order
                </button>
                <button type="button" role="radio" aria-checked={sequential} onClick={() => setSequential(true)}>
                  In order
                </button>
              </div>
            </div>
            <p className="tb-hint">{sequential ? 'Each role starts after the one above it is approved.' : 'Professionals join and start in any order.'}</p>
            <RoleSearch titles={titles} onAdd={(t) => addRole(t)} exclude={team.map((r) => r.title)} disabled={team.length >= MAX} />

            {team.length ? (
              <ol className="tb-roles">
                {team.map((r, i) => {
                  const briefOpen = openBrief === r.uid;
                  return (
                    <li key={r.uid} className="tb-role">
                      <div className="tb-role-top">
                        <span className="tb-n">{i + 1}</span>
                        <span className="tb-role-t">
                          <b>{r.title}</b>
                          {r.hr ? <i>Picks the roles and organises the team</i> : null}
                        </span>
                        <div className="seg seg-sm" role="radiogroup" aria-label={`${r.title} pay type`}>
                          <button type="button" role="radio" aria-checked={r.pricing === 'fixed'} onClick={() => patch(r.uid, { pricing: 'fixed' })}>
                            Fixed
                          </button>
                          <button type="button" role="radio" aria-checked={r.pricing === 'hourly'} onClick={() => patch(r.uid, { pricing: 'hourly', rate: r.rate || '40', hours: r.hours || String(Math.max(1, Math.round((centsOf(r) || 4000) / 4000))) })}>
                            Hourly
                          </button>
                        </div>
                        {r.pricing === 'fixed' ? (
                          <label className="tb-money">
                            <span aria-hidden="true">$</span>
                            <input inputMode="decimal" value={r.price} placeholder="0" onChange={(e) => patch(r.uid, { price: e.target.value.replace(/[^0-9.]/g, '').slice(0, 9) })} aria-label={`${r.title} price in dollars`} />
                          </label>
                        ) : (
                          <span className="tb-hourly">
                            <label className="tb-money">
                              <span aria-hidden="true">$</span>
                              <input inputMode="decimal" value={r.rate} onChange={(e) => patch(r.uid, { rate: e.target.value.replace(/[^0-9.]/g, '').slice(0, 7) })} aria-label={`${r.title} hourly rate`} />
                              <em>/h</em>
                            </label>
                            <label className="tb-money tb-hours">
                              <input inputMode="decimal" value={r.hours} onChange={(e) => patch(r.uid, { hours: e.target.value.replace(/[^0-9.]/g, '').slice(0, 5) })} aria-label={`${r.title} maximum hours`} />
                              <em>h max</em>
                            </label>
                          </span>
                        )}
                        <span className="tb-role-actions">
                          <button type="button" className="tb-icon" onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${r.title} up`}>
                            ↑
                          </button>
                          <button type="button" className="tb-icon" onClick={() => move(i, 1)} disabled={i === team.length - 1} aria-label={`Move ${r.title} down`}>
                            ↓
                          </button>
                          <button type="button" className="tb-icon" onClick={() => setTeam((t) => t.filter((x) => x.uid !== r.uid))} aria-label={`Remove ${r.title}`}>
                            ×
                          </button>
                        </span>
                      </div>
                      <button type="button" className={`tb-brief-toggle${briefOpen ? ' on' : ''}`} onClick={() => setOpenBrief(briefOpen ? null : r.uid)} aria-expanded={briefOpen}>
                        {r.requirements || r.responsibilities ? 'Edit brief' : 'Add requirements and instructions'}
                        <IChevronDown size={15} />
                        {!briefOpen && (r.requirements || r.responsibilities) ? <span className="tb-brief-peek">{r.responsibilities || r.requirements}</span> : null}
                      </button>
                      {briefOpen ? (
                        <div className="tb-brief">
                          <label className="field">
                            <span className="label">Requirements</span>
                            <textarea className="textarea" rows={2} maxLength={BRIEF_MAX} value={r.requirements} placeholder="Skills, tools, experience, language…" onChange={(e) => patch(r.uid, { requirements: e.target.value })} />
                          </label>
                          <label className="field">
                            <span className="label">Responsibilities and instructions</span>
                            <textarea className="textarea" rows={2} maxLength={BRIEF_MAX} value={r.responsibilities} placeholder="What this person delivers and how" onChange={(e) => patch(r.uid, { responsibilities: e.target.value })} />
                          </label>
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ol>
            ) : (
              <p className="tb-empty">Pick a template or search for roles. You can add more roles later.</p>
            )}
          </section>

          <button type="button" className={`tb-hr${hasHr ? ' on' : ''}`} onClick={toggleHr} aria-pressed={hasHr}>
            <IHr size={22} />
            <span>
              <b>Let a Project Manager build the team</b>
              <i>They plan the work, pick the right roles and organise everyone for you</i>
            </span>
            <em>{hasHr ? 'Added' : 'Add'}</em>
          </button>
          {leadNote ? (
            <div className="tb-modal" role="dialog" aria-modal="true" aria-labelledby="lead-t" onClick={() => setLeadNote(false)}>
              <div className="tb-modal-box" onClick={(e) => e.stopPropagation()}>
                <span className="tb-modal-ico">
                  <IHr size={26} />
                </span>
                <h3 id="lead-t">Project Manager added first</h3>
                <p>The Project Manager starts before everyone else. They read your brief, choose and adjust the other roles, invite professionals, set the order and keep the team on schedule.</p>
                <p className="muted">You can still add or remove roles yourself at any time.</p>
                <button type="button" className="btn btn-ink" onClick={() => setLeadNote(false)} autoFocus>
                  Got it
                </button>
              </div>
            </div>
          ) : null}

          {summary}
          {deposit ? <p className="tb-hint">Large budget: a {money(deposit)} deposit opens the project, the rest is due when the work is done.</p> : null}
=======
        <div className="stack" style={{ ['--gap' as string]: '16px' }}>
          <h2 className="h2">Which roles do you need?</h2>
          <p className="muted small">Pick {MIN_SEATS} to {SEATS} roles ({seatCount} so far). Search the role market, type a role unique to your project, or use the quick picks below. You can rearrange who starts first later.</p>
          <div className="spec-add">
            <input
              className="input"
              list="spec-list"
              value={specQ}
              maxLength={70}
              onChange={(e) => setSpecQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addSpecial(specQ);
                }
              }}
              placeholder="Search a role (e.g. Registered Nurse, AI Governance Officer) or type your own"
              aria-label="Add a specialised role"
            />
            <datalist id="spec-list">
              {specs.map((t) => (
                <option key={t} value={t} />
              ))}
            </datalist>
            <button type="button" className="btn" disabled={specQ.trim().length < 2 || seatCount >= SEATS} onClick={() => addSpecial(specQ)}>
              Add role
            </button>
          </div>
          {specials.length ? (
            <ul className="spec-list">
              {specials.map((x) => (
                <li key={x.label}>
                  <b>{x.label}</b>
                  <label>
                    works as
                    <select value={x.role} onChange={(e) => setSpecials((all) => all.map((y) => (y.label === x.label ? { ...y, role: e.target.value as RoleKey } : y)))}>
                      {(Object.keys(ROLES) as RoleKey[]).map((k) => (
                        <option key={k} value={k}>{ROLES[k].name}</option>
                      ))}
                    </select>
                  </label>
                  <button type="button" className="link" onClick={() => setSpecials((all) => all.filter((y) => y.label !== x.label))} aria-label={`Remove ${x.label}`}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
          <span className="label small" style={{ margin: 0 }}>Quick picks</span>
          <div className="chips">
            <button type="button" className="chip" onClick={() => setRoles([...DEFAULT_TABLE].slice(0, SEATS))} aria-pressed={roles.join() === DEFAULT_TABLE.slice(0, SEATS).join()}>
              Recommended mix
            </button>
            <button type="button" className="chip" onClick={() => setRoles(['analyst', 'designer', 'human'])} aria-pressed={roles.join() === 'analyst,designer,human'}>
              Small team of 3
            </button>
            {GOALS.slice(0, 6).map((g) => (
              <button key={g.key} type="button" className="chip" aria-pressed={roles.join() === g.roles.slice(0, SEATS).join()} onClick={() => setRoles(g.roles.slice(0, SEATS))}>
                {g.label}
              </button>
            ))}
          </div>
          <RolePicker main={MAIN_ROLES} max={Math.max(0, SEATS - specials.length)} value={roles} onChange={setRoles} />
>>>>>>> parent of 5981b62 (redesign layout)
        </div>
        <aside className="tb-live" aria-label="Your table">
          <div className="tb-live-in">
            <p className="tb-live-k">Your table</p>
            {team.length ? (
              <RoundTableSvg
                seats={team.map((r, i) => ({ id: r.uid, role: r.role, name: r.title, open: true, judgeName: null, rewardCents: cents[i] }))}
                rotation={0}
                lit={null}
                label="Preview of your table"
                centerTitle={d.name || 'Your project'}
                centerSub={money(budget)}
                moth={false}
              />
            ) : (
              <div className="tb-live-empty">
                <MiniTable seats={[]} size={180} />
                <p>Seats appear here as you add roles.</p>
              </div>
            )}
            <div className="tb-live-sum">
              <span>
                <b>{team.length}</b> seats
              </span>
              <span>
                Team <b className="hl">{money(budget)}</b>
              </span>
            </div>
          </div>
        </aside>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="stack" style={{ ['--gap' as string]: '16px' }}>
          <h2 className="h2">What is your budget?</h2>
          <p className="muted small">
            What the team shares, from {money(MIN_BUDGET_CENTS)}, no upper limit. You decide how it is shared, and can change it later. A service fee is added at checkout: {feeTiers.map((t, i) => `${t.clientPct}%${i === 0 ? '' : ` from ${money(t.fromCents)}`}`).join(', ')}.
          </p>
          <div className="budget-grid" role="radiogroup" aria-label="Budget">
            {rules.presets.map((c) => (
              <button key={c} type="button" role="radio" aria-checked={budget === c && !custom} className={`budget-tile${budget === c && !custom ? ' on' : ''}`} onClick={() => (setCustom(''), pickBudget(c))}>
                {money(c)}
              </button>
            ))}
          </div>
          <label className="budget-custom">
            <span aria-hidden="true">$</span>
            <input
              className="input"
              inputMode="decimal"
              placeholder="Other amount"
              value={custom}
              onChange={(e) => {
                const v = e.target.value.replace(/[^0-9.]/g, '').slice(0, 9);
                setCustom(v);
                const c = Math.round((Number(v) || 0) * 100);
                if (c >= MIN_BUDGET_CENTS) pickBudget(c);
              }}
              aria-label="Other amount in dollars"
            />
            <i>USD · min {money(MIN_BUDGET_CENTS)}</i>
          </label>
          {custom && Math.round((Number(custom) || 0) * 100) < MIN_BUDGET_CENTS ? <p className="small" style={{ color: 'var(--bad, #c92a2a)' }}>The minimum is {money(MIN_BUDGET_CENTS)}.</p> : null}

          <div className="card card-mist small">
            <div className="summary-row"><span>Budget for the team</span><b className="num">{money(budget)}</b></div>
            <div className="summary-row"><span>Service fee ({feePercent}%)</span><span className="num">{money(fee)}</span></div>
            <div className="summary-row"><span>You pay</span><b className="num">{money(total)}</b></div>
            {cheaper ? <p className="tiny muted" style={{ marginTop: 6 }}>From a {money(cheaper.fromCents)} budget the fee drops to {cheaper.clientPct}% (and professionals keep more).</p> : null}
            {deposit ? (
              <p className="notice notice-ember small" style={{ marginTop: 10 }}>
                Big budget: you pay a {money(deposit)} deposit now to open the table, and the remaining {money(total - deposit)} once the work is done.
              </p>
            ) : (
              <p className="tiny muted" style={{ marginTop: 8 }}>Paid once, up front. Nobody hired? You get it back.</p>
            )}
          </div>

          <div className="row spread row-wrap">
            <span className="label" style={{ margin: 0 }}>How is it shared?</span>
            <span className="chips">
              <button type="button" className="chip" onClick={() => splitEvenly()}>Split evenly</button>
              <button type="button" className="chip" onClick={weighted}>By time each role takes</button>
            </span>
          </div>
          <div className="bd-list">
            {ordered.map((s, i) => (
              <div key={keyOf(i)} className="bd-row" style={{ ['--c' as string]: ROLES[s.role].color }}>
                <span className="bd-n">{i + 1}</span>
                <span className="bd-t">
                  <b>{nameOf(i)}</b>
                  <i>{s.label ? `works as ${ROLES[s.role].name} · ` : ''}{ROLE_ORDER[s.role].step}</i>
                  {minHourlyCents > 0 && !hourly[keyOf(i)] ? <i>Fair floor {money(floorFor(s.role, minHourlyCents))}</i> : null}
                  <span className="bd-mode">
                    <button type="button" aria-pressed={!hourly[keyOf(i)]} onClick={() => setHourly((x) => ({ ...x, [keyOf(i)]: undefined }))}>Fixed</button>
                    <button type="button" aria-pressed={Boolean(hourly[keyOf(i)])} onClick={() => setHourly((x) => ({ ...x, [keyOf(i)]: x[keyOf(i)] ?? { rate: '40', hours: String(Math.max(1, Math.round((cents[i] || 4000) / 4000))) } }))}>Hourly</button>
                  </span>
                </span>
                {hourly[keyOf(i)] ? (
                  <span className="bd-hourly">
                    <label>
                      $/h
                      <input className="input" inputMode="decimal" value={hourly[keyOf(i)]!.rate} onChange={(e) => setHourly((x) => ({ ...x, [keyOf(i)]: { ...x[keyOf(i)]!, rate: e.target.value.replace(/[^0-9.]/g, '').slice(0, 7) } }))} aria-label={`${nameOf(i)} hourly rate`} />
                    </label>
                    <label>
                      max h
                      <input className="input" inputMode="decimal" value={hourly[keyOf(i)]!.hours} onChange={(e) => setHourly((x) => ({ ...x, [keyOf(i)]: { ...x[keyOf(i)]!, hours: e.target.value.replace(/[^0-9.]/g, '').slice(0, 5) } }))} aria-label={`${nameOf(i)} maximum hours`} />
                    </label>
                    <b className="num">= {money(cents[i])} cap</b>
                  </span>
                ) : (
                  <span className="money-input">
                    <span aria-hidden="true">$</span>
                    <input className="input" inputMode="decimal" value={dollars[keyOf(i)] ?? ''} placeholder="0" onChange={(e) => setDollars((x) => ({ ...x, [keyOf(i)]: e.target.value.replace(/[^0-9.]/g, '').slice(0, 9) }))} aria-label={`${nameOf(i)} share in dollars`} />
                  </span>
                )}
              </div>
            ))}
          </div>
          <p className={`small ${left === 0 ? 'muted' : ''}`} style={left === 0 ? undefined : { color: 'var(--ember-ink)' }}>
            {left === 0 ? `All ${money(pool)} is shared out.` : left > 0 ? `${money(left)} still to share out.` : `${money(-left)} over the team's share.`}
          </p>
          <div className="field">
            <span className="label">How should the table work?</span>
            <div className="chips" role="radiogroup" aria-label="Working order">
              <button type="button" className="chip" role="radio" aria-checked={workOrder === 'parallel'} aria-pressed={workOrder === 'parallel'} onClick={() => setWorkOrder('parallel')}>All at once</button>
              <button type="button" className="chip" role="radio" aria-checked={workOrder === 'sequential'} aria-pressed={workOrder === 'sequential'} onClick={() => setWorkOrder('sequential')}>In order</button>
            </div>
            <span className="hint">{workOrder === 'parallel' ? 'Fastest: every role can start straight away.' : 'Each role starts after the one before it is approved, and reads their summary first. Slower, with less repeated work. You can skip a step later.'}</span>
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
            <RoundTableSvg seats={ordered.map((s, i) => ({ id: `p${i}`, role: s.role, name: s.label || undefined, open: true, judgeName: null, rewardCents: cents[i] }))} rotation={0} lit={null} label="Preview of your table" centerTitle={d.name || 'Your table'} centerSub={money(pool)} moth={false} />
          </div>
          <div className="card small">
            <div className="summary-row"><span>Budget for the team</span><b className="num">{money(pool)}</b></div>
            <div className="summary-row"><span>Service fee ({feePercent}%)</span><b className="num">{money(fee)}</b></div>
            <div className="summary-row"><span>You pay</span><b className="num">{money(total)}</b></div>
            {deposit ? <div className="summary-row"><span>You pay now (deposit)</span><b className="num">{money(deposit)}</b></div> : null}
            {deposit ? <div className="summary-row"><span>After the work is done</span><b className="num">{money(total - deposit)}</b></div> : null}
            <div className="summary-row"><span>Takes arrive</span><span>within {d.deadlineDays} days, counted from payment</span></div>
          </div>
          <p className="notice notice-ember small">
            Next you pay {money(deposit || total)}. Professionals see their seat price; WhoIsMoth keeps {proFeePercent}% of what they earn. Seats open once the payment is confirmed. You can change the split later. Nobody hired by the deadline? Unfilled seats come back to you, and you can cancel for a full refund before anyone starts.
          </p>
          {d.visibility === 'private' ? <p className="notice small">After publishing, open your table and create an invite link for each seat.</p> : null}
          <label className="field">
            <span className="label">Your country (private: professionals see only the country on the client card)</span>
            <select className="select" value={d.clientCountry} onChange={(e) => set('clientCountry', e.target.value)} style={{ maxWidth: 320 }}>
              <option value="">Prefer not to say</option>
              {COUNTRIES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
            </select>
          </label>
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
