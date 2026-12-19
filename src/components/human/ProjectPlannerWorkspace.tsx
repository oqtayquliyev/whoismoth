'use client';
// Employer Project Planner Workspace:
// 1. Project Requirements Studio (project type, objectives, required outcomes, custom brief)
// 2. Employer Project Requirements Infographic (visual graph + fullscreen expand)
// 3. Team Composition Intelligence (perspective coverage, missing specializations + 1-click add, synergies)
// 4. Interactive Project Table (add/remove/edit roles, budgets, responsibilities, deliverables, tiered capabilities,
//    discover/invite/recruit matched WhoIsMoth professionals, save workspace, and launch into /submit?plan=<id>)
import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { money } from '@/lib/roles.ts';
import type { ProjectPlanEdge, ProjectPlanResponse, ProjectPlanRole } from '@/lib/human/projectIntelligence.ts';
import { OBJECTIVE_OPTIONS, OUTCOME_OPTIONS } from '@/lib/human/projectBlueprints.ts';
import { ProjectRequirementsGraph } from './ProjectRequirementsGraph.tsx';
import { HxIcon } from './HxIcon.tsx';

interface BlueprintSummary {
  slug: string;
  name: string;
  category: string;
  summary: string;
  roleCount: number;
}

interface Props {
  initialPlan: ProjectPlanResponse;
  blueprints: BlueprintSummary[];
  allRoleTitles: string[];
  signedIn: boolean;
}

export function ProjectPlannerWorkspace({ initialPlan, blueprints, allRoleTitles, signedIn }: Props) {
  const router = useRouter();
  const tableRef = useRef<HTMLDivElement>(null);

  const [plan, setPlan] = useState<ProjectPlanResponse>(initialPlan);
  const [selectedUid, setSelectedUid] = useState<string>(initialPlan.roles[0]?.uid ?? '');
  const [tableOpen, setTableOpen] = useState<boolean>(true);
  const [busyGen, setBusyGen] = useState(false);
  const [busyAdd, setBusyAdd] = useState(false);
  const [busySave, setBusySave] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  // Configurator form state
  const [blueprintSlug, setBlueprintSlug] = useState(initialPlan.blueprintSlug);
  const [projectTitle, setProjectTitle] = useState(initialPlan.title);
  const [objectives, setObjectives] = useState<string[]>(initialPlan.objectives);
  const [outcomes, setOutcomes] = useState<string[]>(initialPlan.outcomes);
  const [brief, setBrief] = useState(initialPlan.brief);
  const [workOrder, setWorkOrder] = useState<'sequential' | 'parallel'>(initialPlan.workOrder);

  // Add role search input in Interactive Project Table
  const [newRoleTitle, setNewRoleTitle] = useState('');
  const [roleSuggestOpen, setRoleSuggestOpen] = useState(false);
  const [expandedProsUid, setExpandedProsUid] = useState<string | null>(initialPlan.roles[0]?.uid ?? null);
  const [invitedMap, setInvitedMap] = useState<Record<string, boolean>>({});
  const [invitingKey, setInvitingKey] = useState<string | null>(null);

  const totalBudgetCents = useMemo(
    () => plan.roles.reduce((s, r) => s + (Number(r.budgetCents) || 0), 0),
    [plan.roles],
  );

  const roleSuggestions = useMemo(() => {
    const q = newRoleTitle.trim().toLowerCase();
    const existing = new Set(plan.roles.map((r) => r.title.toLowerCase()));
    return allRoleTitles
      .filter((t) => !existing.has(t.toLowerCase()) && (!q || t.toLowerCase().includes(q)))
      .slice(0, 8);
  }, [newRoleTitle, allRoleTitles, plan.roles]);

  // Keep selectedUid valid if roles list changes
  useEffect(() => {
    if (!plan.roles.some((r) => r.uid === selectedUid)) {
      setSelectedUid(plan.roles[0]?.uid ?? '');
    }
  }, [plan.roles, selectedUid]);

  function toggleChip(list: string[], setList: (v: string[]) => void, item: string) {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  async function regeneratePlan(overrides?: { slug?: string; nextObjectives?: string[]; nextOutcomes?: string[]; nextBrief?: string; nextOrder?: 'sequential' | 'parallel' }) {
    setBusyGen(true);
    setErrorMsg('');
    setStatusMsg('');
    const slug = overrides?.slug ?? blueprintSlug;
    const bp = blueprints.find((b) => b.slug === slug);
    try {
      const r = await fetch('/api/human/project-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generate',
          blueprintSlug: slug,
          projectType: bp?.name ?? plan.projectType,
          title: bp ? `${bp.name} Team Plan` : projectTitle,
          objectives: overrides?.nextObjectives ?? objectives,
          outcomes: overrides?.nextOutcomes ?? outcomes,
          brief: overrides?.nextBrief ?? brief,
          workOrder: overrides?.nextOrder ?? workOrder,
        }),
      });
      if (!r.ok) throw new Error('Could not generate requirements map.');
      const d = (await r.json()) as { plan: ProjectPlanResponse };
      setPlan(d.plan);
      setProjectTitle(d.plan.title);
      setWorkOrder(d.plan.workOrder);
      setObjectives(d.plan.objectives);
      setOutcomes(d.plan.outcomes);
      setSelectedUid(d.plan.roles[0]?.uid ?? '');
      setExpandedProsUid(d.plan.roles[0]?.uid ?? null);
    } catch {
      setErrorMsg('Could not generate the project requirements map. Please try again.');
    } finally {
      setBusyGen(false);
    }
  }

  async function refreshAnalysis(nextRoles: ProjectPlanRole[], nextEdges: ProjectPlanEdge[]) {
    try {
      const r = await fetch('/api/human/project-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'analyze',
          blueprintSlug,
          brief: `${objectives.join(' ')} ${outcomes.join(' ')} ${brief}`,
          roles: nextRoles,
        }),
      });
      if (r.ok) {
        const a = (await r.json()) as Pick<ProjectPlanResponse, 'perspectiveCoverage' | 'missingSpecializations' | 'synergies'>;
        setPlan((prev) => ({
          ...prev,
          roles: nextRoles,
          edges: nextEdges,
          totalBudgetCents: nextRoles.reduce((s, x) => s + x.budgetCents, 0),
          ...a,
        }));
      }
    } catch {
      /* keep local update */
    }
  }

  async function addRole(title: string, extra?: { specialization?: string; budgetCents?: number; deliverables?: string; responsibilities?: string }) {
    const clean = title.trim();
    if (!clean || busyAdd) return;
    setBusyAdd(true);
    setErrorMsg('');
    try {
      const r = await fetch('/api/human/project-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'enrich-role',
          title: clean,
          specialization: extra?.specialization,
          budgetCents: extra?.budgetCents,
          deliverables: extra?.deliverables,
          responsibilities: extra?.responsibilities,
        }),
      });
      if (!r.ok) throw new Error('Failed to add role.');
      const d = (await r.json()) as { role: ProjectPlanRole };
      const anchor = plan.roles[plan.roles.length - 1];
      const nextRoles = [...plan.roles, d.role];
      const nextEdges: ProjectPlanEdge[] = anchor
        ? [
            ...plan.edges,
            {
              fromUid: anchor.uid,
              toUid: d.role.uid,
              fromTitle: anchor.title,
              toTitle: d.role.title,
              label: d.role.stage === 'verify' ? 'Review & verification' : 'Collaborates on deliverables',
              kind: d.role.stage === 'verify' ? 'verifies' : 'collaborates',
            },
          ]
        : plan.edges;
      setPlan((prev) => ({
        ...prev,
        roles: nextRoles,
        edges: nextEdges,
        totalBudgetCents: nextRoles.reduce((s, x) => s + x.budgetCents, 0),
      }));
      setSelectedUid(d.role.uid);
      setExpandedProsUid(d.role.uid);
      setNewRoleTitle('');
      setRoleSuggestOpen(false);
      await refreshAnalysis(nextRoles, nextEdges);
    } catch {
      setErrorMsg('Could not add that role right now.');
    } finally {
      setBusyAdd(false);
    }
  }

  function removeRole(uid: string) {
    if (plan.roles.length <= 1) return;
    const nextRoles = plan.roles.filter((r) => r.uid !== uid);
    const nextEdges = plan.edges.filter((e) => e.fromUid !== uid && e.toUid !== uid);
    setPlan((prev) => ({
      ...prev,
      roles: nextRoles,
      edges: nextEdges,
      totalBudgetCents: nextRoles.reduce((s, x) => s + x.budgetCents, 0),
    }));
    void refreshAnalysis(nextRoles, nextEdges);
  }

  function updateRole(uid: string, patch: Partial<ProjectPlanRole>) {
    setPlan((prev) => {
      const nextRoles = prev.roles.map((r) => (r.uid === uid ? { ...r, ...patch } : r));
      const nextEdges =
        patch.title !== undefined
          ? prev.edges.map((e) => ({
              ...e,
              fromTitle: e.fromUid === uid ? patch.title! : e.fromTitle,
              toTitle: e.toUid === uid ? patch.title! : e.toTitle,
            }))
          : prev.edges;
      return {
        ...prev,
        roles: nextRoles,
        edges: nextEdges,
        totalBudgetCents: nextRoles.reduce((s, x) => s + x.budgetCents, 0),
      };
    });
  }

  async function persistWorkspace(andPublish = false): Promise<string | null> {
    setBusySave(true);
    setErrorMsg('');
    setStatusMsg('');
    try {
      const r = await fetch('/api/human/project-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save',
          planId: plan.planId,
          blueprintSlug,
          title: projectTitle.trim() || plan.title,
          projectType: plan.projectType,
          category: plan.category,
          objectives,
          outcomes,
          brief,
          workOrder,
          roles: plan.roles,
          edges: plan.edges,
        }),
      });
      const d = (await r.json()) as { ok?: boolean; planId?: string; publishUrl?: string; error?: string };
      if (!r.ok || !d.planId) {
        setErrorMsg(d.error || 'Could not save workspace.');
        return null;
      }
      setPlan((prev) => ({ ...prev, planId: d.planId }));
      try {
        const u = new URL(window.location.href);
        u.searchParams.set('plan', d.planId);
        window.history.replaceState(window.history.state, '', u.toString());
      } catch {
        /* ignore */
      }
      if (andPublish && d.publishUrl) {
        router.push(signedIn ? d.publishUrl : `/signup?as=client&next=${encodeURIComponent(d.publishUrl)}`);
      } else {
        setStatusMsg('Project table saved. Share this URL or publish directly into WhoIsMoth.');
      }
      return d.planId;
    } catch {
      setErrorMsg('Could not save your project table right now.');
      return null;
    } finally {
      setBusySave(false);
    }
  }

  async function invitePro(role: ProjectPlanRole, proUserId: string, proName: string) {
    if (!signedIn) {
      const pid = await persistWorkspace(false);
      const next = pid ? `/project-planner?plan=${encodeURIComponent(pid)}` : '/project-planner';
      router.push(`/login?next=${encodeURIComponent(next)}`);
      return;
    }
    const key = `${role.uid}:${proUserId}`;
    setInvitingKey(key);
    setErrorMsg('');
    try {
      const pid = plan.planId ?? (await persistWorkspace(false));
      if (!pid) return;
      const r = await fetch('/api/human/project-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'invite',
          planId: pid,
          roleUid: role.uid,
          roleTitle: role.title,
          proUserId,
          projectTitle: projectTitle.trim() || plan.title,
          note: `Role deliverables: ${role.deliverables}`,
        }),
      });
      const d = (await r.json()) as { ok?: boolean; error?: string };
      if (!r.ok) {
        setErrorMsg(d.error || 'Could not send invite.');
      } else {
        setInvitedMap((prev) => ({ ...prev, [key]: true }));
        setStatusMsg(`Invited ${proName} for ${role.title}.`);
      }
    } catch {
      setErrorMsg('Could not send invitation.');
    } finally {
      setInvitingKey(null);
    }
  }

  function handleOpenTable() {
    setTableOpen(true);
    setTimeout(() => {
      tableRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 40);
  }

  return (
    <div className="pp-shell wrap">
      {/* Compact Employer Project Definition Studio */}
      <section className="pp-studio" aria-label="Define your project">
        <div className="pp-studio-head">
          <div>
            <span className="pp-eyebrow">Employer project intelligence</span>
            <h1 className="pp-h1">What kind of project do you need done?</h1>
            <p className="pp-lead">
              Define your project type, objectives, and outcomes to map every required role, tiered human capability, and team connection—then turn it into an actionable hiring table.
            </p>
          </div>
          <div className="pp-studio-cta">
            <Link href="/human-jobs/roles" className="btn btn-sm">
              Explore Role Market
            </Link>
            <button type="button" className="btn btn-ink btn-sm" onClick={() => void persistWorkspace(true)} disabled={busySave}>
              {busySave ? 'Preparing…' : 'Publish project table'}
            </button>
          </div>
        </div>

        <div className="pp-blueprints" role="group" aria-label="Project types">
          {blueprints.map((bp) => (
            <button
              key={bp.slug}
              type="button"
              className={`pp-bp-btn${blueprintSlug === bp.slug ? ' on' : ''}`}
              onClick={() => {
                setBlueprintSlug(bp.slug);
                void regeneratePlan({ slug: bp.slug });
              }}
              aria-pressed={blueprintSlug === bp.slug}
            >
              <b>{bp.name}</b>
              <span>
                {bp.category} · {bp.roleCount} roles
              </span>
            </button>
          ))}
        </div>

        <div className="pp-config-grid">
          <div className="pp-field">
            <label htmlFor="pp-title">Project name</label>
            <input
              id="pp-title"
              type="text"
              className="input"
              value={projectTitle}
              onChange={(e) => setProjectTitle(e.target.value)}
              placeholder="e.g. B2B Analytics Platform MVP"
            />
          </div>
          <div className="pp-field">
            <label htmlFor="pp-brief">Objectives, context & constraints (optional)</label>
            <input
              id="pp-brief"
              type="text"
              className="input"
              value={brief}
              onChange={(e) => setBrief(e.target.value)}
              placeholder="e.g. Need enterprise security audit, Stripe billing, and accessible onboarding"
            />
          </div>
          <div className="pp-field pp-field-order">
            <label>Collaboration mode</label>
            <div className="pp-seg" role="group" aria-label="Workflow order">
              <button type="button" className={workOrder === 'sequential' ? 'on' : ''} onClick={() => setWorkOrder('sequential')}>
                Sequential
              </button>
              <button type="button" className={workOrder === 'parallel' ? 'on' : ''} onClick={() => setWorkOrder('parallel')}>
                Parallel
              </button>
            </div>
          </div>
          <div className="pp-field pp-field-go">
            <button type="button" className="btn btn-ink" onClick={() => void regeneratePlan()} disabled={busyGen}>
              {busyGen ? 'Mapping…' : 'Update map'}
            </button>
          </div>
        </div>

        <div className="pp-chips-row">
          <div>
            <span className="pp-chip-k">Objectives</span>
            <div className="pp-chips">
              {OBJECTIVE_OPTIONS.map((o) => (
                <button key={o} type="button" className={objectives.includes(o) ? 'on' : ''} onClick={() => toggleChip(objectives, setObjectives, o)}>
                  {o}
                </button>
              ))}
            </div>
          </div>
          <div>
            <span className="pp-chip-k">Required outcomes</span>
            <div className="pp-chips">
              {OUTCOME_OPTIONS.map((o) => (
                <button key={o} type="button" className={outcomes.includes(o) ? 'on' : ''} onClick={() => toggleChip(outcomes, setOutcomes, o)}>
                  {o}
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Employer Project Requirements Infographic */}
      <ProjectRequirementsGraph
        title={projectTitle || plan.title}
        projectType={plan.projectType}
        category={plan.category}
        workOrder={workOrder}
        totalBudgetCents={totalBudgetCents}
        roles={plan.roles}
        edges={plan.edges}
        selectedUid={selectedUid}
        onSelectRole={(uid) => {
          setSelectedUid(uid);
          setExpandedProsUid(uid);
        }}
        onOpenTable={handleOpenTable}
        tableOpen={tableOpen}
      />

      {/* Team Composition Intelligence: Perspective Balance, Missing Specializations & Synergies */}
      <section className="pp-intel-grid" aria-label="Team composition recommendations">
        <div className="pp-intel-card">
          <h3>Team judgment coverage</h3>
          <p className="pp-muted">Balanced teams pair product strategy, clarity, design craft, engineering rigor, and real human verification.</p>
          <ul className="pp-pers-list">
            {plan.perspectiveCoverage.map((p) => (
              <li key={p.key}>
                <span className="pp-pers-name">
                  <i style={{ background: p.color }} />
                  {p.name}
                </span>
                <span className="pp-pers-bar">
                  <b style={{ width: `${Math.min(100, p.count * 38)}%`, background: p.color }} />
                </span>
                <strong className="pp-pers-n">{p.count}</strong>
              </li>
            ))}
          </ul>
          {plan.synergies.length > 0 ? (
            <div className="pp-synergies">
              <h4>Strong professional combinations</h4>
              <ul>
                {plan.synergies.map((s) => (
                  <li key={s.pair}>
                    <b>{s.pair}:</b> {s.why}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>

        <div className="pp-intel-card">
          <h3>Recommended additions & missing specializations</h3>
          <p className="pp-muted">Detected from your project objectives and the Global Professional Intelligence Database.</p>
          {plan.missingSpecializations.length ? (
            <ul className="pp-missing-list">
              {plan.missingSpecializations.map((m) => (
                <li key={m.title}>
                  <div className="pp-missing-t">
                    <b>
                      {m.title}
                      {m.priority === 'high' ? <em>High impact</em> : null}
                    </b>
                    <span>{m.specialization} · Est. {money(m.budgetCents)}</span>
                    <p>{m.reason}</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busyAdd}
                    onClick={() =>
                      void addRole(m.title, {
                        specialization: m.specialization,
                        budgetCents: m.budgetCents,
                        deliverables: m.deliverables,
                        responsibilities: m.reason,
                      })
                    }
                  >
                    + Add role
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="pp-muted">Your current team covers every major perspective for this project type.</p>
          )}
        </div>
      </section>

      {/* Interactive Project Table Workspace */}
      <section ref={tableRef} className="pp-table-section" aria-label="Interactive project table">
        <div className="pp-table-head">
          <div>
            <span className="pp-eyebrow">Actionable workspace</span>
            <h2>Interactive project table</h2>
            <p className="pp-muted">
              Add, edit, or remove roles, define budgets and deliverables, invite matched professionals, and publish directly into WhoIsMoth.
            </p>
          </div>
          <div className="pp-table-add">
            <div className="pp-add-wrap">
              <input
                type="text"
                className="input"
                placeholder="Add any profession (e.g. UX Researcher, DevOps Engineer)…"
                value={newRoleTitle}
                onFocus={() => setRoleSuggestOpen(true)}
                onBlur={() => setTimeout(() => setRoleSuggestOpen(false), 180)}
                onChange={(e) => {
                  setNewRoleTitle(e.target.value);
                  setRoleSuggestOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && newRoleTitle.trim()) {
                    e.preventDefault();
                    void addRole(newRoleTitle);
                  }
                }}
                aria-label="Add professional role to table"
              />
              {roleSuggestOpen && roleSuggestions.length > 0 ? (
                <div className="pp-add-menu">
                  {roleSuggestions.map((t) => (
                    <button key={t} type="button" onMouseDown={() => void addRole(t)}>
                      {t}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>
            <button type="button" className="btn btn-ink btn-sm" onClick={() => void addRole(newRoleTitle)} disabled={!newRoleTitle.trim() || busyAdd}>
              {busyAdd ? 'Adding…' : '+ Add role'}
            </button>
          </div>
        </div>

        {statusMsg ? <p className="notice notice-ok small">{statusMsg}</p> : null}
        {errorMsg ? <p className="ha-error">{errorMsg}</p> : null}

        <div className="pp-rows">
          {plan.roles.map((r, idx) => {
            const isSel = r.uid === selectedUid;
            const prosExpanded = expandedProsUid === r.uid;
            return (
              <article key={r.uid} className={`pp-row${isSel ? ' on' : ''}`}>
                <div className="pp-row-top">
                  <div className="pp-row-id">
                    <span className="pp-row-num" style={{ background: r.color }}>
                      {idx + 1}
                    </span>
                    <div className="pp-row-inputs">
                      <input
                        type="text"
                        className="pp-inline-title"
                        value={r.title}
                        onFocus={() => setSelectedUid(r.uid)}
                        onChange={(e) => updateRole(r.uid, { title: e.target.value })}
                        aria-label="Role title"
                      />
                      <input
                        type="text"
                        className="pp-inline-sub"
                        value={r.specialization}
                        onFocus={() => setSelectedUid(r.uid)}
                        onChange={(e) => updateRole(r.uid, { specialization: e.target.value })}
                        aria-label="Specialization"
                      />
                    </div>
                  </div>

                  <div className="pp-row-budget">
                    <label className="pp-bud-lbl">
                      <span>Budget (USD)</span>
                      <input
                        type="number"
                        min={25}
                        step={25}
                        value={Math.round(r.budgetCents / 100)}
                        onChange={(e) => updateRole(r.uid, { budgetCents: Math.max(25, Number(e.target.value) || 25) * 100 })}
                      />
                    </label>
                    <select
                      value={r.pricing}
                      onChange={(e) => updateRole(r.uid, { pricing: e.target.value === 'hourly' ? 'hourly' : 'fixed' })}
                      aria-label="Pricing model"
                    >
                      <option value="fixed">Fixed</option>
                      <option value="hourly">Hourly</option>
                    </select>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => {
                        setSelectedUid(r.uid);
                        setExpandedProsUid(prosExpanded ? null : r.uid);
                      }}
                    >
                      <HxIcon name="user" size={14} /> Talent ({r.matchedPros.length})
                    </button>
                    {plan.roles.length > 1 ? (
                      <button type="button" className="pp-remove" onClick={() => removeRole(r.uid)} aria-label={`Remove ${r.title}`}>
                        Remove
                      </button>
                    ) : null}
                  </div>
                </div>

                <div className="pp-row-fields">
                  <label>
                    <span>Responsibilities</span>
                    <textarea
                      rows={2}
                      value={r.responsibilities}
                      onChange={(e) => updateRole(r.uid, { responsibilities: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>Requirements</span>
                    <textarea
                      rows={2}
                      value={r.requirements}
                      onChange={(e) => updateRole(r.uid, { requirements: e.target.value })}
                    />
                  </label>
                  <label>
                    <span>Deliverables</span>
                    <textarea
                      rows={2}
                      value={r.deliverables}
                      onChange={(e) => updateRole(r.uid, { deliverables: e.target.value })}
                    />
                  </label>
                </div>

                <div className="pp-row-caps">
                  <div className="pp-tier-group">
                    <span className="pp-tier-lbl essential">Essential</span>
                    <span>{r.capabilities.essential.map((c) => c.name).join(' · ') || 'Domain judgment'}</span>
                  </div>
                  <div className="pp-tier-group">
                    <span className="pp-tier-lbl valuable">Highly valuable</span>
                    <span>{r.capabilities.valuable.map((c) => c.name).join(' · ') || 'Collaboration & synthesis'}</span>
                  </div>
                  <div className="pp-tier-group">
                    <span className="pp-tier-lbl complementary">Complementary</span>
                    <span>{r.capabilities.complementary.map((c) => c.name).join(' · ') || 'Adaptability'}</span>
                  </div>
                </div>

                {prosExpanded ? (
                  <div className="pp-pros-drawer">
                    <div className="pp-pros-head">
                      <b>Matched professionals for {r.title}</b>
                      <Link href={`/pros?q=${encodeURIComponent(r.title)}`} className="ha-link">
                        Browse full talent directory →
                      </Link>
                    </div>
                    {r.matchedPros.length ? (
                      <div className="pp-pros-grid">
                        {r.matchedPros.map((pro) => {
                          const key = `${r.uid}:${pro.id}`;
                          const invited = Boolean(invitedMap[key]);
                          return (
                            <div key={pro.id} className="pp-pro-card">
                              <div className="pp-pro-info">
                                <Link href={`/u/${pro.handle}`}>
                                  <b>{pro.name}</b>
                                </Link>
                                <span className="pp-pro-meta">
                                  {pro.headline}
                                  {pro.country ? ` · ${pro.country}` : ''}
                                  {pro.approved > 0 ? ` · ${pro.approved} approved` : ''}
                                </span>
                                <span className="pp-pro-why">{pro.matchReasons.join(' · ')}</span>
                              </div>
                              <div className="pp-pro-act">
                                {pro.rateCents ? <span className="pp-pro-rate">{money(pro.rateCents)}</span> : null}
                                <button
                                  type="button"
                                  className={`btn btn-sm${invited ? '' : ' btn-ink'}`}
                                  disabled={invited || invitingKey === key}
                                  onClick={() => void invitePro(r, pro.id, pro.name)}
                                >
                                  {invited ? 'Invited' : invitingKey === key ? 'Sending…' : 'Invite'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="pp-muted">
                        No direct profiles matched yet — publish this table to receive HIQ-verified proposals from specialists on WhoIsMoth, or{' '}
                        <Link href={`/pros?q=${encodeURIComponent(r.title)}`} className="ha-link">
                          search professionals
                        </Link>
                        .
                      </p>
                    )}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>

        <footer className="pp-table-foot">
          <div className="pp-foot-totals">
            <div>
              <span>Total roles</span>
              <strong>{plan.roles.length}</strong>
            </div>
            <div>
              <span>Estimated team budget</span>
              <strong>{money(totalBudgetCents)}</strong>
            </div>
            <div>
              <span>Workflow</span>
              <strong>{workOrder === 'sequential' ? 'Sequential handoffs' : 'Parallel execution'}</strong>
            </div>
          </div>
          <div className="pp-foot-actions">
            <button type="button" className="btn" onClick={() => void persistWorkspace(false)} disabled={busySave}>
              {busySave ? 'Saving…' : 'Save table'}
            </button>
            <button type="button" className="btn btn-ink btn-lg" onClick={() => void persistWorkspace(true)} disabled={busySave}>
              {busySave ? 'Opening publish flow…' : 'Publish project table on WhoIsMoth'}
            </button>
          </div>
        </footer>
      </section>
    </div>
  );
}
