import { test } from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, testEnv } from './helpers.ts';
import { getDb, nowIso } from '../src/lib/db.ts';
import {
  analyzeTeamComposition,
  enrichRoleIntelligence,
  generateProjectPlan,
  getGlobalMarketOverview,
  getInfographicTableData,
  getProjectPlan,
  inviteProToPlanRole,
  listProjectBlueprints,
  saveProjectPlan,
} from '../src/lib/human/projectIntelligence.ts';

testEnv();
freshDb();

test('Global Professional Intelligence Database seeds blueprints and serves live market stats', async () => {
  const blueprints = await listProjectBlueprints();
  assert.ok(blueprints.length >= 10, `expected >= 10 blueprints, got ${blueprints.length}`);
  const overview = await getGlobalMarketOverview();
  assert.ok(overview.totalRoles > 100);
  assert.ok(overview.industriesCount > 10);
  assert.ok(overview.capabilitiesCount > 100);
  assert.ok(overview.futureRolesCount > 5);
  assert.ok(overview.growingPct >= 0 && overview.growingPct <= 100);
});

test('Employer Project Requirements generator returns roles, collaboration edges, tiered capabilities, and missing specializations', async () => {
  const plan = await generateProjectPlan({
    blueprintSlug: 'saas-product',
    objectives: ['Launch a new product or MVP', 'Audit security, privacy, and compliance'],
    outcomes: ['Production-ready build', 'QA sign-off and security verification'],
    brief: 'We need enterprise security and Stripe payment checkout.',
  });

  assert.equal(plan.blueprintSlug, 'saas-product');
  assert.ok(plan.roles.length >= 4);
  assert.ok(plan.edges.length >= 3);
  assert.ok(plan.totalBudgetCents > 0);
  // Triggered by 'security' / 'enterprise' brief keyword
  assert.ok(
    plan.roles.some((r) => r.title.toLowerCase().includes('penetration')),
    'expected Penetration Tester to be auto-added for security/enterprise brief',
  );

  for (const r of plan.roles) {
    assert.ok(r.capabilities.essential.length > 0, `role ${r.title} should have essential capabilities`);
    assert.ok(r.capabilities.valuable.length > 0, `role ${r.title} should have highly valuable capabilities`);
    assert.ok(r.technicalSkills.length > 0, `role ${r.title} should have technical skills`);
  }

  assert.equal(plan.perspectiveCoverage.length, 5);
  assert.ok(plan.missingSpecializations.length >= 1);
  assert.ok(plan.synergies.length >= 1);
});

test('Interactive Project Table supports adding roles, saving, loading, and inviting matched pros', async () => {
  const db = await getDb();
  const now = nowIso();
  // Create a client and a matching professional
  await db.run(
    `INSERT INTO users (id, email, name, handle, password_hash, account_type, skills, specializations, headline, available, created_at)
     VALUES (?, ?, ?, ?, ?, 'client', '', '', 'Founder', 1, ?)`,
    ['u_client_pi', 'client.pi@example.com', 'Alex Client', 'alex-client-pi', 'hash', now],
  );
  await db.run(
    `INSERT INTO users (id, email, name, handle, password_hash, account_type, skills, specializations, headline, linkedin_url, available, created_at)
     VALUES (?, ?, ?, ?, ?, 'pro', 'designer', 'UI Designer\nUX Researcher', 'Senior SaaS Product & UI Designer', 'https://www.linkedin.com/in/maya-designer', 1, ?)`,
    ['u_pro_pi', 'pro.pi@example.com', 'Maya Designer', 'maya-designer-pi', 'hash', now],
  );

  const extra = await enrichRoleIntelligence({ title: 'UI Designer', budgetCents: 55000 });
  assert.equal(extra.title, 'UI Designer');
  assert.ok(extra.capabilities.essential.length > 0);
  assert.ok(extra.matchedPros.some((p) => p.id === 'u_pro_pi'), 'should match Maya Designer from users table');

  const analysis = analyzeTeamComposition([extra]);
  assert.ok(analysis.missingSpecializations.length > 0, 'single-role team should report missing specializations');

  const saved = await saveProjectPlan('u_client_pi', {
    blueprintSlug: 'saas-product',
    title: 'NextGen SaaS Launch',
    projectType: 'SaaS Product & MVP',
    category: 'Software development',
    objectives: ['Launch a new product or MVP'],
    outcomes: ['Production-ready build'],
    brief: 'Launch v1 quickly.',
    workOrder: 'sequential',
    roles: [extra],
    edges: [],
  });

  const loaded = await getProjectPlan(saved.id);
  assert.ok(loaded);
  assert.equal(loaded.title, 'NextGen SaaS Launch');
  assert.equal(loaded.roles.length, 1);

  const inv = await inviteProToPlanRole({
    planId: saved.id,
    roleUid: extra.uid,
    roleTitle: extra.title,
    proUserId: 'u_pro_pi',
    inviterId: 'u_client_pi',
    inviterName: 'Alex Client',
    projectTitle: loaded.title,
    note: 'Would love your help on our design system.',
  });
  assert.equal(inv.ok, true);

  const reloaded = await getProjectPlan(saved.id);
  assert.ok(reloaded);
  assert.equal(reloaded.invites.length, 1);
  assert.equal(reloaded.invites[0].proUserId, 'u_pro_pi');
});

test('Infographic detailed table returns tiered capabilities, forecasts, alternative careers, and live project matches', async () => {
  const globalTable = await getInfographicTableData('market', '');
  assert.ok(globalTable.professions.length >= 10);
  const first = globalTable.professions[0];
  assert.ok(first.essentialCaps.length > 0);

  const roleTable = await getInfographicTableData('role', String(first.roleId));
  assert.equal(roleTable.focusTitle, first.title);
  assert.ok(roleTable.professions.length >= 1);
  assert.ok(roleTable.relatedAlternatives.length >= 1);
});
