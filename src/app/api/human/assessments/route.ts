// GET /api/human/assessments — list published behavioral assessments + caller's recent attempt history
// POST /api/human/assessments — score & persist an interactive assessment attempt with improvement delta
import { currentUser } from '@/lib/session.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import {
  listAssessmentAttempts,
  listAssessments,
  recordAssessmentAttempt,
} from '@/lib/human/assessments.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const u = new URL(req.url);
  const slug = (u.searchParams.get('slug') ?? '').trim();
  const sessionKey = (u.searchParams.get('session') ?? '').trim().slice(0, 64);

  try {
    const [user, assessments] = await Promise.all([currentUser(), listAssessments()]);
    const attempts = await listAssessmentAttempts({
      userId: user?.id ?? null,
      sessionKey,
      assessmentSlug: slug || undefined,
      limit: 20,
    });

    return Response.json({
      assessments: assessments.map((a) => ({
        id: a.id,
        slug: a.slug,
        title: a.title,
        summary: a.summary,
        methodology: a.methodology,
        validationStatus: a.validationStatus,
        durationMinutes: a.durationMinutes,
        familyId: a.familyId,
        capabilityIds: a.capabilityIds,
        scenarioCount: a.scenarios.length,
      })),
      attempts,
    });
  } catch (err) {
    console.error('[api/human/assessments] GET error:', err instanceof Error ? err.message : err);
    return Response.json({ error: 'Could not load capability assessments.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return Response.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const slug = typeof body.slug === 'string' ? body.slug.trim().slice(0, 80) : '';
  const sessionKey = typeof body.sessionKey === 'string' ? body.sessionKey.trim().slice(0, 64) : 'anon';
  const durationSeconds = typeof body.durationSeconds === 'number' ? body.durationSeconds : 90;
  const rawAnswers = body.answers;

  if (!slug || !rawAnswers || typeof rawAnswers !== 'object' || Array.isArray(rawAnswers)) {
    return Response.json({ error: 'Assessment slug and scenario answers are required.' }, { status: 400 });
  }

  const answers: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawAnswers as Record<string, unknown>)) {
    if (typeof k === 'string' && typeof v === 'string') {
      answers[k.slice(0, 32)] = v.slice(0, 16);
    }
  }

  try {
    const user = await currentUser();
    const rlKey = user ? `asmt_submit:${user.id}` : `asmt_submit:${sessionKey || 'anon'}`;
    if (!(await hitRateLimit(rlKey, 60, 3600)).allowed) {
      return Response.json({ error: 'Too many submissions right now. Try again shortly.' }, { status: 429 });
    }

    const result = await recordAssessmentAttempt({
      assessmentSlug: slug,
      userId: user?.id ?? null,
      sessionKey,
      answers,
      durationSeconds,
    });
    if (!result) return Response.json({ error: 'Assessment not found.' }, { status: 404 });

    const history = await listAssessmentAttempts({
      userId: user?.id ?? null,
      sessionKey,
      assessmentSlug: slug,
      limit: 10,
    });

    return Response.json({
      ok: true,
      ...result,
      history,
    });
  } catch (err) {
    console.error('[api/human/assessments] POST error:', err instanceof Error ? err.message : err);
    return Response.json({ error: 'Could not record assessment attempt.' }, { status: 500 });
  }
}
