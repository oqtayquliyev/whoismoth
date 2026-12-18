import test from 'node:test';
import assert from 'node:assert/strict';
import { freshDb, makeTable, makeUser, testEnv } from './helpers.ts';
import { getDb } from '../src/lib/db.ts';
import { requestSeat } from '../src/lib/requests.ts';
import {
  calculateAHIS,
  calculateEvidenceConfidence,
  calculateHCI,
  calculateQIS,
  classifyQIS,
  complexityTierForBudget,
} from '../src/lib/trace/scoring.ts';
import {
  evaluateAnswerDeterministic,
  generateAdaptiveFollowup,
  scoreQuestionDeterministic,
} from '../src/lib/trace/evaluator.ts';
import {
  addTraceEvidenceRecord,
  createProfessionFramework,
  ensureTraceSeeded,
  getOrCreateSeatAssessment,
  getOrGenerateQuestionsForSeat,
  getProposalHiqByRequests,
  getTraceAdminAnalytics,
  getTraceAssessmentById,
  listFrameworks,
  persistProposalHiqResponses,
  submitHumanTraceReview,
  updateFrameworkWeights,
  verifiedTraceForProducts,
} from '../src/lib/trace/store.ts';

test('TRACE HCI deterministic formula and zero-evidence guard', () => {
  // Exact weighted sum: 25*(4/4) + 25*(3/4) + 20*(2/4) + 15*(4/4) + 15*(2/4)
  // = 25 + 18.75 + 10 + 15 + 7.5 = 76.25 -> 76
  const calc = calculateHCI({
    independent_thinking: 4,
    problem_solving: 3,
    professional_craftsmanship: 2,
    creative_contribution: 4,
    accountability: 2,
  });
  assert.equal(calc.exactTotal, 76.25);
  assert.equal(calc.total, 76);

  // Never award points without supporting evidence
  const guarded = calculateHCI(
    {
      independent_thinking: 4,
      problem_solving: 4,
      professional_craftsmanship: 4,
      creative_contribution: 4,
      accountability: 4,
    },
    {
      evidenceByDimension: {
        independent_thinking: true,
        problem_solving: false,
        professional_craftsmanship: false,
        creative_contribution: false,
        accountability: false,
      },
    },
  );
  assert.equal(guarded.total, 25);
  assert.equal(guarded.dimensions.find((d) => d.code === 'problem_solving')?.behavioralScore, 0);
});

test('QIS and AHIS scoring are separate, deterministic, and classify properly', () => {
  const genericQ = scoreQuestionDeterministic('How many years of experience do you have?');
  assert.equal(genericQ.tier, 'generic');
  assert.ok(genericQ.qis_score < 35);

  const strongQ = scoreQuestionDeterministic(
    'If you could challenge one assumption in our current checkout interface before redesigning it, what user drop-off risk would you investigate first and why?',
    'checkout interface redesign mobile drop-off',
  );
  assert.ok(strongQ.qis_score >= 72, `expected high QIS, got ${strongQ.qis_score}`);
  assert.ok(['contextual', 'critical_thinking', 'original_thought_provoking'].includes(strongQ.tier));

  const qisManual = calculateQIS({ specificity: 4, critical_thinking: 4, originality: 4, open_mindedness: 4, human_insight: 4 });
  assert.equal(qisManual.total, 100);
  assert.equal(classifyQIS(100), 'original_thought_provoking');

  const ahisManual = calculateAHIS({
    depth_of_reasoning: 3,
    contextual_understanding: 4,
    original_thinking: 2,
    empathy_perspective: 3,
    practical_judgment: 4,
  });
  // 25*(3/4) + 20*(4/4) + 20*(2/4) + 15*(3/4) + 20*(4/4) = 18.75 + 20 + 10 + 11.25 + 20 = 80
  assert.equal(ahisManual.total, 80);
});

test('AHIS evaluates substance over polish: concise non-native insight beats verbose buzzword fluff', () => {
  const q = 'If you could challenge one assumption in our checkout redesign before starting, what would you test first?';
  const ctx = 'Mobile e-commerce checkout redesign for returning customers';

  const conciseSubstantive = evaluateAnswerDeterministic({
    questionText: q,
    projectContext: ctx,
    answerText:
      'First I check mobile checkout drop-off after shipping cost shows, because usually users leave from surprise fees, not form layout. I test 5 returning buyers before redesigning screens.',
  });

  const verboseFluff = evaluateAnswerDeterministic({
    questionText: q,
    projectContext: ctx,
    answerText:
      'I am a passionate hardworking designer with many years of experience delivering high-quality world-class seamless end-to-end solutions with 100% satisfaction and unlimited revisions following best practices. I am the right fit and look forward to working with you.',
  });

  assert.ok(
    conciseSubstantive.ahis_score > verboseFluff.ahis_score + 20,
    `concise substantive (${conciseSubstantive.ahis_score}) should decisively outscore buzzword fluff (${verboseFluff.ahis_score})`,
  );
  assert.equal(verboseFluff.is_generic, true);
  assert.ok(verboseFluff.unsupported_claims.length > 0);
});

test('Adaptive follow-ups trigger on generic answers and strictly enforce max 2 attempts', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const q = 'What hidden usability failure could hurt mobile checkout after launch?';
    const ctx = 'Mobile checkout redesign';

    const a1 = await generateAdaptiveFollowup({
      questionText: q,
      answerText: 'I follow best practices and deliver high-quality designs with unlimited revisions.',
      projectContext: ctx,
      attemptNumber: 1,
    });
    assert.equal(a1.shouldFollowup, true);
    assert.ok(a1.followupQuestion.length > 15);

    const a3 = await generateAdaptiveFollowup({
      questionText: q,
      answerText: 'I follow best practices and deliver high-quality designs with unlimited revisions.',
      projectContext: ctx,
      attemptNumber: 3,
    });
    assert.equal(a3.shouldFollowup, false);
    assert.equal(a3.followupQuestion, '');
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('Complexity tier scaling and Evidence Confidence stay independent of HCI', () => {
  assert.equal(complexityTierForBudget(15000, 'graphic-design'), 'lightweight');
  assert.equal(complexityTierForBudget(80000, 'ui-ux-design'), 'standard');
  assert.equal(complexityTierForBudget(300000, 'software-development'), 'comprehensive');

  const lowConf = calculateEvidenceConfidence({
    tier: 'comprehensive',
    presentKinds: ['brief_interpretation'],
    hasWorkingArtifacts: false,
    hasClientFeedback: false,
    substantiveItemCount: 1,
  });
  const highConf = calculateEvidenceConfidence({
    tier: 'lightweight',
    presentKinds: ['brief_interpretation', 'proposed_approach', 'final_deliverable'],
    hasWorkingArtifacts: true,
    hasClientFeedback: true,
    substantiveItemCount: 3,
  });
  assert.ok(highConf >= 90 && lowConf <= 25);
});

test('End-to-end TRACE & HIQ database workflow: 9 seeded professions, HIQ proposals, evidence, reviewer override, immutability, anti-fabrication', async () => {
  freshDb();
  const e = testEnv();
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;

  try {
    const db = await getDb();
    await ensureTraceSeeded(db);

    // 1. All 9 professions seeded
    const frameworks = await listFrameworks(db);
    assert.equal(frameworks.length, 9);
    for (const fw of frameworks) {
      assert.equal(fw.dimensions.length, 5);
      const sum = fw.dimensions.reduce((a, d) => a + d.weight, 0);
      assert.equal(sum, 100);
      assert.ok(fw.competencies.length >= 2);
    }

    // 2. Admin can add a new profession without code changes
    const adminId = await makeUser('Admin Reviewer');
    const created = await createProfessionFramework(db, adminId, {
      profession: 'Data Engineering',
      description: 'Evaluates pipeline reliability, schema judgment, and observability.',
    });
    assert.equal(created.ok, true);
    assert.equal((await listFrameworks(db)).length, 10);

    // 3. Create project + seat + HIQ contextual questions + proposal
    const clientId = await makeUser('Client Owner');
    const proId = await makeUser('Pro Contributor');
    const tbl = await makeTable(clientId, e);
    const seat = await db.get<{ id: string; product_id: string }>('SELECT id, product_id FROM seats WHERE product_id = ? LIMIT 1', [tbl.id]);
    assert.ok(seat);

    // Unverified projects must NEVER return fabricated TRACE scores
    const unverifiedMap = await verifiedTraceForProducts(db, [tbl.id]);
    assert.equal(unverifiedMap.size, 0);

    const hiqPack = await getOrGenerateQuestionsForSeat(db, {
      productId: tbl.id,
      seatId: seat.id,
      projectTitle: 'Lamp Notes',
      projectBrief: 'A note-taking app that resurfaces notes at the moment they are relevant.',
      roleTitle: 'UI/UX Designer',
      deliverable: 'Onboarding and resurfacing flow audit',
      budgetCents: 60000,
    });
    assert.ok(hiqPack.questions.length >= 3 && hiqPack.questions.length <= 5);
    assert.equal(hiqPack.framework.slug, 'ui-ux-design');

    const reqRes = await requestSeat(proId, seat.id, {
      text: 'I will audit the onboarding friction and test a day-one resurfacing sample with five busy freelancers.',
    });
    assert.equal(reqRes.ok, true);
    if (!reqRes.ok) return;

    const persisted = await persistProposalHiqResponses(db, {
      requestId: reqRes.request.id,
      productId: tbl.id,
      seatId: seat.id,
      userId: proId,
      projectContext: 'Lamp Notes onboarding and resurfacing flow',
      meta: {
        intro: 'Product designer focused on retention and onboarding workflows.',
        proposedApproach: 'Audit day-one empty state first, prototype live sample notes, validate with 5 users.',
        estimatedBudgetCents: 60000,
        deliveryDays: 5,
        additionalComments: '',
      },
      answers: hiqPack.questions.map((q) => ({
        questionId: q.id,
        answerText:
          'Before redesigning Lamp Notes, I would inspect where users drop off on day one because waiting 3 days hides the core resurfacing value. Instead of adding tooltips, I would seed 3 sample notes so users feel the trigger immediately.',
      })),
    });
    assert.equal(persisted.responseCount, hiqPack.questions.length);
    assert.ok(persisted.avgAhis != null && persisted.avgAhis >= 50);

    const reviewMap = await getProposalHiqByRequests(db, [reqRes.request.id]);
    const view = reviewMap.get(reqRes.request.id);
    assert.ok(view);
    assert.equal(view.items.length, hiqPack.questions.length);
    assert.equal(view.meta?.deliveryDays, 5);

    // 4. Progressive TRACE evidence & preliminary assessment
    const assessment = await getOrCreateSeatAssessment(db, seat.id, proId);
    assert.ok(assessment);
    const ev1 = await addTraceEvidenceRecord(db, {
      assessmentId: assessment.id,
      userId: proId,
      kind: 'brief_interpretation',
      title: 'Day-one activation gap',
      content: 'The core assumption in Lamp Notes is that users wait 3 days to see resurfacing; we should challenge that because empty states drive 70% of day-1 churn.',
    });
    assert.equal(ev1.ok, true);
    const ev2 = await addTraceEvidenceRecord(db, {
      assessmentId: assessment.id,
      userId: proId,
      kind: 'rejected_alternatives',
      title: 'Why we cut the onboarding wizard',
      content: 'We tested a 4-step modal wizard and rejected it instead of interactive sample notes because busy freelancers skipped modal text.',
      artifactUrl: 'https://figma.com/file/example-trace-demo',
    });
    assert.equal(ev2.ok, true);
    if (!ev2.ok) return;
    assert.ok(ev2.assessment.human_contribution_score != null);
    assert.ok(ev2.assessment.evidence_confidence > 0);

    // 5. Human reviewer verifies score -> audit log created + verified project summary now populated
    const review = await submitHumanTraceReview(db, adminId, {
      assessmentId: assessment.id,
      scores: {
        independent_thinking: 4,
        problem_solving: 3,
        professional_craftsmanship: 4,
        creative_contribution: 3,
        accountability: 4,
      },
      humanSkillScore: 88,
      decision: 'adjusted',
      notes: 'Strong independent framing and clear rejected-alternative rationale.',
    });
    assert.equal(review.ok, true);
    if (!review.ok) return;
    // 25*(4/4) + 25*(3/4) + 20*(4/4) + 15*(3/4) + 15*(4/4) = 25 + 18.75 + 20 + 11.25 + 15 = 90
    assert.equal(review.finalHci, 90);

    const verifiedMap = await verifiedTraceForProducts(db, [tbl.id]);
    const summary = verifiedMap.get(tbl.id);
    assert.ok(summary);
    assert.equal(summary.verified, true);
    assert.equal(summary.hciScore, 90);

    // 6. Changing rubric weights afterwards MUST NOT mutate the historical verified assessment score
    const weightRes = await updateFrameworkWeights(
      db,
      adminId,
      assessment.framework_id,
      {
        independent_thinking: 40,
        problem_solving: 20,
        professional_craftsmanship: 20,
        creative_contribution: 10,
        accountability: 10,
      },
      'Quarterly rubric recalibration',
    );
    assert.equal(weightRes.ok, true);

    const historical = await getTraceAssessmentById(db, assessment.id);
    assert.ok(historical);
    assert.equal(historical.final_hci, 90);
    assert.equal(historical.scores.find((s) => s.dimension_code === 'independent_thinking')?.weight_snapshot, 25);

    // 7. Admin analytics & audit logs populated
    const analytics = await getTraceAdminAnalytics(db);
    assert.ok(analytics.auditLogs.length >= 3);
    assert.equal(analytics.reviewerAgreement.reviews, 1);
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});
