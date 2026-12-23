// Tests for the Human Capability Development Platform:
// - 33 distinct behavioral assessments covering all 15 capability families
// - 5-level scoring + performance telemetry (accuracy, consistency, adaptability)
// - Real role-linked development pathways & career-switch merging
// - Verifiable digital certificates issuance, ownership enforcement & public lookup
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FAMILIES } from '../src/lib/human/families.ts';
import {
  ASSESSMENT_SEED,
  CAPABILITY_LEVELS,
  levelForScore,
  recordAssessmentAttempt,
  scoreAssessment,
} from '../src/lib/human/assessments.ts';
import {
  buildDashboardSummary,
  buildRoleDevelopmentPath,
  buildTrendingInfographicsData,
  getCertificateByCode,
  getFeaturedRoles,
  issueCertificate,
  listCertificates,
} from '../src/lib/human/development.ts';
import { hxIndex } from '../src/lib/human/store.ts';

test('Assessment library has 33+ unique assessments covering all 15 capability families', () => {
  assert.ok(ASSESSMENT_SEED.length >= 33, `expected >= 33 assessments, got ${ASSESSMENT_SEED.length}`);
  const slugs = new Set(ASSESSMENT_SEED.map((a) => a.slug));
  assert.equal(slugs.size, ASSESSMENT_SEED.length, 'every assessment slug must be unique');

  const coveredFamilies = new Set(ASSESSMENT_SEED.map((a) => a.familyId));
  for (const fam of FAMILIES) {
    assert.ok(coveredFamilies.has(fam.id), `family ${fam.id} must have at least one assessment`);
  }

  for (const a of ASSESSMENT_SEED) {
    assert.ok(a.scenarios.length >= 4, `${a.slug} should have at least 4 rounds`);
    assert.ok(a.dimensions.length >= 3, `${a.slug} should have at least 3 dimensions`);
    assert.ok(a.format, `${a.slug} must have an explicit test format`);
    assert.ok(a.difficultyTier && a.difficultyTier >= 1 && a.difficultyTier <= 5, `${a.slug} must have difficultyTier 1..5`);
  }
});

test('5-level progression and telemetry scoring behave consistently', () => {
  assert.equal(CAPABILITY_LEVELS.length, 5);
  assert.equal(levelForScore(30).label, 'Foundation');
  assert.equal(levelForScore(55).label, 'Developing');
  assert.equal(levelForScore(70).label, 'Independent');
  assert.equal(levelForScore(82).label, 'Advanced');
  assert.equal(levelForScore(94).label, 'Professional Mastery');

  const asmt = ASSESSMENT_SEED[0];
  const perfectAnswers: Record<string, string> = {};
  for (const sc of asmt.scenarios) {
    const best = [...sc.options].sort(
      (a, b) =>
        Object.values(b.scores).reduce((x, y) => x + y, 0) -
        Object.values(a.scores).reduce((x, y) => x + y, 0),
    )[0];
    perfectAnswers[sc.id] = best.id;
  }

  const scored = scoreAssessment(asmt, perfectAnswers);
  assert.equal(scored.score, 100);
  assert.equal(scored.levelNum, 5);
  assert.equal(scored.accuracyPct, 100);
  assert.ok(scored.consistencyPct >= 90);
  assert.ok(scored.strongestAreas.length >= 1);
  assert.ok(scored.growthAreas.length >= 1);
});

test('Role development pathway, infographics, dashboard, and verifiable certificates work end-to-end', async () => {
  const featured = await getFeaturedRoles();
  assert.ok(featured.length >= 5, 'should return featured real roles from hx_roles');

  const sessionKey = `test_cdev_${Date.now()}`;
  const asmt = ASSESSMENT_SEED.find((a) => a.slug === 'emotional-shift-calibration')!;
  const answers: Record<string, string> = {};
  for (const sc of asmt.scenarios) {
    const best = [...sc.options].sort(
      (a, b) =>
        Object.values(b.scores).reduce((x, y) => x + y, 0) -
        Object.values(a.scores).reduce((x, y) => x + y, 0),
    )[0];
    answers[sc.id] = best.id;
  }

  const res = await recordAssessmentAttempt({
    assessmentSlug: asmt.slug,
    userId: null,
    sessionKey,
    answers,
    durationSeconds: 145,
  });
  assert.ok(res);
  assert.equal(res.attempt.score, 100);

  // Build career-switch pathway between two real roles
  const pathway = await buildRoleDevelopmentPath({
    currentRoleId: featured[0].id,
    targetRoleId: featured[1].id,
    attempts: [res.attempt],
  });
  assert.ok(pathway);
  assert.ok(pathway.steps.length >= 4);
  assert.equal(pathway.targetRole?.id, featured[1].id);

  // Infographics & Dashboard
  const idx = await hxIndex();
  const infographics = await buildTrendingInfographicsData(pathway, idx);
  assert.ok(infographics.citations.some((c) => c.id === 'wef-foj-2025'));
  assert.ok(infographics.humanAdvantage.totalCapabilities >= 1000);
  assert.ok(infographics.futureValueMatrix.rows.length >= 1);

  // Issue verifiable digital certificate
  const certRes = await issueCertificate({
    sessionKey,
    holderName: 'Ada Lovelace',
    attemptId: res.attempt.id,
  });
  assert.ok('certificate' in certRes, 'should issue certificate for score >= 60');
  assert.match(certRes.certificate.certCode, /^WIM-\d{4}-[A-Z0-9]+$/);

  // Verify public lookup
  const lookedUp = await getCertificateByCode(certRes.certificate.certCode);
  assert.ok(lookedUp);
  assert.equal(lookedUp.holderName, 'Ada Lovelace');
  assert.equal(lookedUp.score, 100);

  // Verify wrong session cannot steal certificate issuance for someone else's attempt
  const hijack = await issueCertificate({
    sessionKey: 'wrong_session_key',
    holderName: 'Intruder',
    attemptId: res.attempt.id,
  });
  assert.ok('error' in hijack && hijack.status === 403);

  const myCerts = await listCertificates({ sessionKey });
  assert.ok(myCerts.some((c) => c.certCode === certRes.certificate.certCode));

  const dash = buildDashboardSummary([], myCerts, pathway, idx);
  assert.equal(dash.familyProgress.length, FAMILIES.length);
  assert.equal(dash.weeklyActivity.length, 7);
});
