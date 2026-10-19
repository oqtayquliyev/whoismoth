import { addObservationBatch, batchCount, deleteObservationBatch, getOwnedReport, MAX_BATCHES_PER_REPORT } from '@/lib/reports.ts';
import { providers } from '@/lib/providers/index.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { clientKey, fail, json, readJson, sameOrigin, visitorHash } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return fail(404, 'not_found', 'This report does not exist or has expired.');

  const rl = await hitRateLimit(await clientKey('observations'), 120, 3600);
  if (!rl.allowed) return fail(429, 'rate_limited', 'Too many changes in a short time. Try again later.');
  if (await batchCount(report.id) >= MAX_BATCHES_PER_REPORT) {
    return fail(400, 'too_many_sets', `A report can hold up to ${MAX_BATCHES_PER_REPORT} observation sets.`);
  }

  const body = await readJson(req, 48_000);
  if (!body) return fail(400, 'invalid_body', 'The observation set could not be read.');
  const parsed = providers.manual.parseBatch(body, new Date());
  if (!parsed.ok) return fail(400, 'invalid_observations', parsed.errors[0], { errors: parsed.errors.slice(0, 10) });

  const batchId = await addObservationBatch(report.id, parsed.observations);
  return json({ batchId, recorded: parsed.observations.length }, 201);
}

export async function DELETE(req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return fail(404, 'not_found', 'This report does not exist or has expired.');
  const batch = new URL(req.url).searchParams.get('batch') || '';
  if (!/^[A-Za-z0-9_-]{6,20}$/.test(batch) || !(await deleteObservationBatch(report.id, batch))) {
    return fail(404, 'not_found', 'That observation set was not found.');
  }
  return json({ deleted: true });
}
