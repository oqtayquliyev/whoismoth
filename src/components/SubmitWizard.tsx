'use client';
// Publish a project in three steps: 1 the team (templates, any number of roles, each with its own pay, requirements and
// instructions, the working order, optional HR organiser) → 2 the project → 3 review and publish.
// The team budget is the sum of the roles. Every role is paid; big budgets start with a deposit.
import { useActionState, useMemo, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { lensFor, CATEGORIES, DEFAULT_MODE, ROLES, STAGES, defaultEvidence, money, type RoleKey } from '@/lib/roles.ts';
import { createTableAction } from '@/app/actions/tables.ts';
import { shrinkImage } from './ImagePicker.tsx';
import { floorFor } from '@/lib/pricing.ts';
import { MIN_BUDGET_CENTS, MIN_SEATS, depositFor, feesFor, splitBudget, type FeeTier, type Tier } from '@/lib/budget.ts';
import { COUNTRIES } from '@/lib/countries.ts';
import { LEAD_ROLE, POPULAR_TEMPLATES, TEAM_TEMPLATES, type TeamTemplate } from '@/lib/teamTemplates.ts';
import { RoundTableSvg } from './RoundTable.tsx';
import { MiniTable } from './MiniTable.tsx';
import { RoleSearch } from './RoleSearch.tsx';
import { IChevronDown, IHr, IPlus, ISearch } from './Icons.tsx';

const STEP_NAMES = ['Team', 'Project', 'Review'];
const MAX_BYTES = 5 * 1024 * 1024;
const BRIEF_MAX = 280;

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

interface TeamRole {
  uid: string;
  title: string;
  role: RoleKey;
  /** true when the title is one of the core roles (sent without a label). */
  core: boolean;
  pricing: 'fixed' | 'hourly';
  price: string;
  rate: string;
  hours: string;
  requirements: string;
  responsibilities: string;
  hr?: boolean;
}

function Publish() {
  const { pending } = useFormStatus();
  return (
    <button className="btn btn-ink btn-lg" type="submit" disabled={pending}>
      {pending ? 'Publishing…' : 'Publish project'}
    </button>
  );
}

export interface WizardInitial {
  draft: Partial<Draft>;
  roles: RoleKey[];
  cents: number[];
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

let uidN = 0;
const uid = () => `r${Date.now().toString(36)}${(uidN++).toString(36)}`;
const coreKeyOf = (title: string) => (Object.keys(ROLES) as RoleKey[]).find((k) => ROLES[k].name.toLowerCase() === title.toLowerCase());

function makeRole(title: string, cents = 0, responsibilities = '', hr = false): TeamRole {
  const core = coreKeyOf(title);
  return { uid: uid(), title, role: core ?? lensFor(title), core: Boolean(core), pricing: 'fixed', price: cents ? String(cents / 100) : '', rate: '', hours: '', requirements: '', responsibilities, hr };
}

/** Requirements and instructions travel in the seat's criteria (shown to the professional as "Approved when"). */
function criteriaOf(r: TeamRole): string {
  const parts = [];
  if (r.requirements.trim()) parts.push(`Requirements: ${r.requirements.trim()}`);
  if (r.responsibilities.trim()) parts.push(`Responsibilities: ${r.responsibilities.trim()}`);
  return parts.join('\n').slice(0, 600);
}

export function SubmitWizard({ minCents, feeTiers, minHourlyCents, rules, country, initial, specs = [], preRole }: { minCents: number; feeTiers: FeeTier[]; minHourlyCents: number; rules: WizardRules; country: string; initial?: WizardInitial; specs?: string[]; preRole?: string }) {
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
  const [step, setStep] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);
  const [openBrief, setOpenBrief] = useState<string | null>(null);
  const [idem] = useState(() => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replace(/-/g, '') : String(Math.random()).slice(2) + Date.now()));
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
  const patch = (id: string, p: Partial<TeamRole>) => setTeam((t) => t.map((r) => (r.uid === id ? { ...r, ...p } : r)));

  const centsOf = (r: TeamRole) => (r.pricing === 'hourly' ? Math.round(Math.round((Number(r.rate) || 0) * 100) * (Number(r.hours) || 0)) : Math.round((Number(r.price) || 0) * 100));
  const cents = team.map(centsOf);
  const budget = cents.reduce((a, b) => a + b, 0);
  const { feeCents: fee, totalCents: total, feePercent } = splitBudget(budget, feeTiers);
  const proFeePercent = feesFor(budget, feeTiers).proPct;
  const deposit = depositFor(total, { depositAboveCents: rules.depositAboveCents, depositPercent: rules.depositPercent, tiers: rules.tiers, custom: rules.hasCustom ? { url: 'x', productId: 'x' } : null });
  const hasHr = team.some((r) => r.hr);
  const hasBreaker = team.some((r) => r.role === 'breaker');

  const addRole = (title: string, c = 0, resp = '') => {
    if (team.length >= MAX) return setProblem(`A project can have up to ${MAX} roles.`);
    if (team.some((r) => r.title.toLowerCase() === title.toLowerCase())) return;
    setProblem(null);
    setTeam((t) => [...t, makeRole(title, c, resp)]);
  };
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
    });

  const upload = async (f: File | undefined) => {
    if (!f) return;
    setProblem(null);
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(f.type)) return setProblem('Upload a PNG, JPG, WebP or GIF.');
    if (f.size > MAX_BYTES) return setProblem('That file is over 5 MB.');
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
      setProblem('Upload failed. Try again.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const check = (s: number): string | null => {
    if (s === 0) {
      if (team.length < MIN_SEATS) return `Add at least ${MIN_SEATS} roles (${team.length} so far).`;
      if (team.length > MAX) return `Up to ${MAX} roles.`;
      for (let i = 0; i < team.length; i++) {
        const r = team[i];
        if (cents[i] < minCents) return `${r.title}: set a price of at least ${money(minCents)}.`;
        if (r.pricing === 'hourly') {
          if (minHourlyCents > 0 && Math.round((Number(r.rate) || 0) * 100) < minHourlyCents) return `${r.title}: at least ${money(minHourlyCents)} an hour.`;
        } else if (minHourlyCents > 0 && cents[i] < floorFor(r.role, minHourlyCents)) return `${r.title}: at least ${money(floorFor(r.role, minHourlyCents))} for this role.`;
      }
      if (budget < MIN_BUDGET_CENTS) return `The minimum budget is ${money(MIN_BUDGET_CENTS)}.`;
    }
    if (s === 1) {
      if (!d.name.trim()) return 'Add a project title.';
      if (d.tagline.trim().length < 3) return 'Add a one-line summary.';
      if (how === 'link' && !d.url.trim()) return 'Add a link.';
      if (how === 'shot' && !d.imageId) return 'Upload an image, or switch to a link.';
      if (d.description.trim().length < 20) return 'Describe the project (20 characters or more).';
      if (!d.category) return 'Pick a category.';
      if (!d.stage) return 'Pick a stage.';
      if (d.audience.trim().length < 2) return 'Say who it is for.';
      if (d.question.trim().length < 8) return 'Add the main goal.';
      if (hasBreaker && how === 'shot') return 'Security testing needs a link to the product.';
      if (hasBreaker && !d.testScope.trim()) return 'Say what may be tested (under More details).';
    }
    return null;
  };

  const next = () => {
    if (uploading) return;
    const p = check(step);
    setProblem(p);
    if (!p) setStep((s) => Math.min(2, s + 1));
  };

  const payload = JSON.stringify({
    ...d,
    url: how === 'link' ? d.url : '',
    imageId: how === 'shot' ? d.imageId : null,
    workOrder: sequential ? 'sequential' : 'parallel',
    keepOrder: true,
    budgetCents: budget,
    seats: team.map((r, i) => ({
      role: r.role,
      label: r.core ? '' : r.title,
      rewardCents: cents[i],
      mode: DEFAULT_MODE,
      evidence: defaultEvidence(r.role),
      criteria: criteriaOf(r),
      ...(r.pricing === 'hourly' ? { pricing: 'hourly', hourlyRateCents: Math.round((Number(r.rate) || 0) * 100), maxHours: Number(r.hours) || 0 } : {}),
    })),
  });

  const summary = (
    <div className="tb-sum">
      <span>
        <b>{team.length}</b> roles
      </span>
      <span>
        Team <b>{money(budget)}</b>
      </span>
      <span>
        Fee {feePercent}% <b>{money(fee)}</b>
      </span>
      <span className="tb-sum-total">
        You pay <b>{money(total)}</b>
      </span>
    </div>
  );

  return (
    <div className="tb">
      <ol className="tb-steps" aria-label="Progress">
        {STEP_NAMES.map((n, i) => (
          <li key={n} aria-current={i === step ? 'step' : undefined} className={i < step ? 'done' : ''}>
            <span>{i + 1}</span>
            {n}
          </li>
        ))}
      </ol>

      {step === 0 ? (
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
        <fieldset className="tb-body" style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className="tb-h">About the project</legend>
          <Text label="Project title" value={d.name} onChange={(v) => set('name', v)} max={60} placeholder="Onboarding redesign for a budgeting app" />
          <Text label="One-line summary" value={d.tagline} onChange={(v) => set('tagline', v)} max={80} placeholder="Fewer teams should drop off before inviting a colleague" />
          <Area label="Description" value={d.description} onChange={(v) => set('description', v)} max={1500} />
          <div className="field">
            <span className="label">Link or image</span>
            <div className="seg" role="radiogroup" aria-label="How to share the project">
              <button type="button" role="radio" aria-checked={how === 'link'} onClick={() => setHow('link')}>
                Link
              </button>
              <button type="button" role="radio" aria-checked={how === 'shot'} onClick={() => setHow('shot')}>
                Image
              </button>
            </div>
            {how === 'link' ? (
              <input className="input" type="url" value={d.url} maxLength={300} placeholder="https://" onChange={(e) => set('url', e.target.value)} aria-label="Link" style={{ marginTop: 8 }} />
            ) : (
              <div style={{ marginTop: 8 }}>
                <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => upload(e.target.files?.[0])} disabled={uploading} aria-label="Image" />
                {uploading ? <p className="small muted">Uploading…</p> : null}
                {shot ? (
                  <div className="up-prev">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={shot.url} alt="Uploaded image" />
                    <button type="button" className="btn btn-ghost btn-sm" onClick={() => (setShot(null), set('imageId', null))}>
                      Remove
                    </button>
                  </div>
                ) : null}
              </div>
            )}
          </div>
          <div className="tb-two">
            <label className="field">
              <span className="label">Category</span>
              <select className="select" value={d.category} onChange={(e) => set('category', e.target.value)}>
                <option value="">Choose…</option>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="label">Stage</span>
              <select className="select" value={d.stage} onChange={(e) => set('stage', e.target.value)}>
                <option value="">Choose…</option>
                {STAGES.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Text label="Who is it for?" value={d.audience} onChange={(v) => set('audience', v)} max={140} placeholder="Small teams that share a budget" />
          <Area label="Main goal" value={d.question} onChange={(v) => set('question', v)} max={240} rows={2} />
          <div className="field">
            <span className="label">Visibility</span>
            <div className="seg" role="radiogroup" aria-label="Visibility">
              <button type="button" role="radio" aria-checked={d.visibility === 'public'} onClick={() => set('visibility', 'public')}>
                Public
              </button>
              <button type="button" role="radio" aria-checked={d.visibility === 'private'} onClick={() => set('visibility', 'private')}>
                Invite only
              </button>
            </div>
            <label className="check-row" style={{ marginTop: 10 }}>
              <input type="checkbox" checked={d.anonymous} onChange={(e) => set('anonymous', e.target.checked)} />
              <span>Hide team names from others</span>
            </label>
          </div>
          <details>
            <summary className="small strong" style={{ cursor: 'pointer' }}>
              More details
            </summary>
            <div className="stack" style={{ ['--gap' as string]: '14px', marginTop: 12 }}>
              <Area label="Instructions for the team" value={d.instructions} onChange={(v) => set('instructions', v)} max={1500} />
              <Text label="Competitors or alternatives" value={d.competitors} onChange={(v) => set('competitors', v)} max={400} />
              <Area label={`What may be tested${hasBreaker ? ' (required)' : ''}`} value={d.testScope} onChange={(v) => set('testScope', v)} max={800} rows={3} />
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
            </div>
          </details>
        </fieldset>
      ) : null}

      {step === 2 ? (
        <div className="tb-body">
          <h1 className="tb-h">Review and publish</h1>
          <div className="tb-review">
            <div>
              <b className="tb-review-title">{d.name}</b>
              <p className="muted small">{d.tagline}</p>
              <p className="small" style={{ marginTop: 6 }}>
                {d.category} · {sequential ? 'In order' : 'Flexible order'} · {d.visibility === 'private' ? 'Invite only' : 'Public'}
              </p>
            </div>
            <ol className="tb-review-roles">
              {team.map((r, i) => (
                <li key={r.uid}>
                  <span>
                    {i + 1}. {r.title}
                  </span>
                  <b>
                    {money(cents[i])}
                    {r.pricing === 'hourly' ? ` (${money(Math.round((Number(r.rate) || 0) * 100))}/h)` : ''}
                  </b>
                </li>
              ))}
            </ol>
          </div>
          <div className="tb-totals">
            <div>
              <span>Team budget</span>
              <b>{money(budget)}</b>
            </div>
            <div>
              <span>Service fee ({feePercent}%)</span>
              <b>{money(fee)}</b>
            </div>
            {deposit ? (
              <div>
                <span>Deposit now</span>
                <b>{money(deposit)}</b>
              </div>
            ) : null}
            <div className="tb-totals-main">
              <span>You pay</span>
              <b>{money(total)}</b>
            </div>
          </div>
          <p className="tb-hint">
            Held until you approve each role. Professionals keep {100 - proFeePercent}%. Unfilled roles are refunded. You can add roles later.
          </p>
          <label className="field">
            <span className="label">Your country</span>
            <select className="select" value={d.clientCountry} onChange={(e) => set('clientCountry', e.target.value)} style={{ maxWidth: 320 }}>
              <option value="">Prefer not to say</option>
              {COUNTRIES.map(([c, n]) => (
                <option key={c} value={c}>
                  {n}
                </option>
              ))}
            </select>
          </label>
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

      <div className="tb-nav">
        {step > 0 ? (
          <button className="btn" type="button" onClick={() => (setProblem(null), setStep((s) => s - 1))}>
            Back
          </button>
        ) : (
          <span />
        )}
        {step < 2 ? (
          <button className="btn btn-ink" type="button" onClick={next} disabled={uploading}>
            Continue
          </button>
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

function Text({ label, value, onChange, max, placeholder }: { label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <input className="input" value={value} maxLength={max} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Area({ label, value, onChange, max, rows = 4 }: { label: string; value: string; onChange: (v: string) => void; max: number; rows?: number }) {
  return (
    <label className="field">
      <span className="label">{label}</span>
      <textarea className="textarea" rows={rows} value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} style={{ minHeight: rows * 26 }} />
    </label>
  );
}
