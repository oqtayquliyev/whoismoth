import { describe, it, before } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv } from './helpers.ts';
import { getDb } from '../src/lib/db.ts';
import { ensureHuman, capabilityDetail, hxIndex } from '../src/lib/human/store.ts';
import {
  ensureProjectBlueprints,
  generateProjectPlan,
  getGlobalMarketOverview,
  getProjectPlan,
  listProjectBlueprints,
  saveProjectPlan,
  searchProjectsAndTemplates,
} from '../src/lib/human/projectIntelligence.ts';
import {
  ensureAssessments,
  getAssessmentBySlug,
  listAssessmentAttempts,
  listAssessments,
  recordAssessmentAttempt,
} from '../src/lib/human/assessments.ts';

testEnv();
freshDb();

describe('Master Product Evolution: 1,000+ Capabilities, 1,000+ Roles, 200+ Templates & Assessments Lab', () => {
  before(async () => {
    const db = await getDb();
    await ensureHuman();
    await ensureProjectBlueprints(db);
    await ensureAssessments(db);
  });

  it('seeds 1,000+ unique human capabilities with structured enrichment fields', async () => {
    const idx = await hxIndex();
    assert.ok(idx.list.length >= 1000, `Expected >= 1000 capabilities, got ${idx.list.length}`);
    assert.equal(idx.families.length, 15, 'Expected all 15 capability families');

    const sample = idx.list[0];
    const detail = await capabilityDetail(sample.id);
    assert.ok(detail, 'Capability detail should load');
    assert.ok(detail.indicators.length > 0, 'Should include observable behavioral indicators');
    assert.ok(detail.assessmentMethods.length > 0, 'Should include assessment methods');
    assert.ok(detail.developmentMethods.length > 0, 'Should include development methods');
    assert.ok(detail.aiExposure.length > 0, 'Should include AI exposure explanation');
  });

  it('seeds 1,000+ distinct professions and 200+ project templates with live DB overview counts', async () => {
    const overview = await getGlobalMarketOverview();
    assert.ok(overview.totalRoles >= 1000, `Expected >= 1000 roles, got ${overview.totalRoles}`);
    assert.ok(overview.capabilitiesCount >= 1000, `Expected >= 1000 capabilities, got ${overview.capabilitiesCount}`);
    assert.ok(overview.templatesCount >= 200, `Expected >= 200 project templates, got ${overview.templatesCount}`);
    assert.ok(overview.assessmentsCount >= 8, `Expected >= 8 published assessments, got ${overview.assessmentsCount}`);

    const blueprints = await listProjectBlueprints();
    assert.ok(blueprints.length >= 200, `Expected >= 200 blueprints, got ${blueprints.length}`);
    assert.ok(blueprints[0].phases.length >= 3, 'Each blueprint should include execution phases');
  });

  it('generates, scales budgets, adapts phases, and persists project plans cleanly', async () => {
    const plan = await generateProjectPlan({
      blueprintSlug: 'saas-product',
      title: 'Clinical Billing Portal',
      brief: 'Build a HIPAA-aware multi-tenant billing portal with strict audit logging.',
      constraints: 'HIPAA compliance and Postgres row-level isolation',
      targetBudgetCents: 4000000,
      deadline: '10 weeks',
      workOrder: 'parallel',
    });

    assert.equal(plan.title, 'Clinical Billing Portal');
    assert.equal(plan.workOrder, 'parallel');
    assert.ok(plan.phases.length >= 3, 'Generated plan should contain phases');
    assert.ok(plan.roles.length >= 4, 'Generated plan should contain roles');
    assert.ok(
      plan.totalBudgetCents >= 3500000 && plan.totalBudgetCents <= 4500000,
      `Expected budget scaled near $40k, got ${plan.totalBudgetCents}`,
    );
    assert.ok(
      plan.phases[0].tasks.some((t) => t.includes('HIPAA')),
      'First phase should incorporate user constraints',
    );
    assert.equal(plan.phases[plan.phases.length - 1].window, 'Target: 10 weeks');

    const saved = await saveProjectPlan(null, {
      blueprintSlug: plan.blueprintSlug,
      title: plan.title,
      projectType: plan.projectType,
      category: plan.category,
      objectives: plan.objectives,
      outcomes: plan.outcomes,
      brief: plan.brief,
      constraints: plan.constraints,
      targetBudgetCents: plan.targetBudgetCents,
      deadline: plan.deadline,
      workOrder: plan.workOrder,
      phases: plan.phases,
      roles: plan.roles,
      edges: plan.edges,
    });

    const loaded = await getProjectPlan(saved.id);
    assert.ok(loaded, 'Saved plan should reload from DB');
    assert.equal(loaded.constraints, 'HIPAA compliance and Postgres row-level isolation');
    assert.equal(loaded.deadline, '10 weeks');
    assert.equal(loaded.phases.length, plan.phases.length);
  });

  it('searches 200+ project templates cleanly via Projects search', async () => {
    const hits = await searchProjectsAndTemplates('security', 6);
    assert.ok(hits.length > 0, 'Projects search should return template hits');
    assert.ok(hits.some((h) => h.kind === 'template' && h.href.startsWith('/project-planner?type=')), 'Should link directly to template');
  });

  it('runs interactive behavioral assessments, scores dimensions, and tracks attempt progress', async () => {
    const all = await listAssessments();
    assert.ok(all.length >= 8, `Expected >= 8 assessments, got ${all.length}`);
    assert.ok(all.some((a) => a.validationStatus === 'validated'), 'Should include validated instruments');
    assert.ok(all.some((a) => a.validationStatus === 'experimental'), 'Should include experimental exercises');

    const asmt = await getAssessmentBySlug('emotional-shift-calibration');
    assert.ok(asmt, 'Should load emotional-shift-calibration');

    // First attempt: lower-calibration answers ('c')
    const firstAnswers: Record<string, string> = {};
    for (const sc of asmt.scenarios) firstAnswers[sc.id] = 'c';
    const r1 = await recordAssessmentAttempt({
      assessmentSlug: asmt.slug,
      userId: null,
      sessionKey: 'test_session_01',
      answers: firstAnswers,
      durationSeconds: 75,
    });
    assert.ok(r1, 'First attempt should succeed');
    assert.equal(r1.previousScore, null);
    assert.ok(r1.attempt.recommendations.length > 0, 'Should provide development recommendations');

    // Second attempt: high-calibration answers ('a')
    const secondAnswers: Record<string, string> = {};
    for (const sc of asmt.scenarios) secondAnswers[sc.id] = 'a';
    const r2 = await recordAssessmentAttempt({
      assessmentSlug: asmt.slug,
      userId: null,
      sessionKey: 'test_session_01',
      answers: secondAnswers,
      durationSeconds: 65,
    });
    assert.ok(r2, 'Second attempt should succeed');
    assert.equal(r2.attempt.score, 100);
    assert.equal(r2.attempt.level, 'Professional Mastery');
    assert.ok((r2.delta ?? 0) > 0, 'Second attempt should show positive score improvement delta');

    const history = await listAssessmentAttempts({ userId: null, sessionKey: 'test_session_01', assessmentSlug: asmt.slug });
    assert.equal(history.length, 2, 'Should persist both attempts for progress tracking');
  });
});
