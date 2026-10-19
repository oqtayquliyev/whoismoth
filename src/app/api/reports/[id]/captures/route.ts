import { addSnapshot, getOwnedReport } from '@/lib/reports.ts';
import { parseSnapshotInput } from '@/lib/providers/manual.ts';
import { getSettings } from '@/lib/settings.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { clientKey, fail, json, readJson, sameOrigin, visitorHash } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

export async function POST(req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return fail(404, 'not_found', 'This report does not exist or has expired.');
  if (!(await hitRateLimit(await clientKey('captures'), 120, 3600)).allowed) return fail(429, 'rate_limited', 'Too many captures in a short time. Try again later.');

  const body = await readJson<Record<string, unknown>>(req, 64_000);
  if (!body) return fail(400, 'invalid_body', 'The capture could not be read.');
  const parsed = parseSnapshotInput(body, new Date());
  if (!parsed.ok) return fail(400, 'invalid_capture', parsed.errors[0], { errors: parsed.errors.slice(0, 10) });

  const settings = await getSettings();
  const out = await addSnapshot(report.id, parsed.value, {
    clientKey: typeof body.clientKey === 'string' ? body.clientKey : null,
    confirmDuplicate: body.confirmDuplicate === true,
    settings,
  });
  if (!out.ok) {
    return out.code === 'duplicate_snapshot'
      ? fail(409, 'duplicate_snapshot', `This list is identical to capture ${out.matchesCapture}. Save it anyway only if Instagram really showed the same list again.`, { matchesCapture: out.matchesCapture })
      : fail(400, 'too_many_captures', 'This report already has the maximum number of captures.');
  }
  return json({ snapshotId: out.snapshotId, captureNumber: out.captureNumber }, out.replayed ? 200 : 201);
}
