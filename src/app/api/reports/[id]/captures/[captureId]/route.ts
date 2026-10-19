import { getOwnedReport, removeSnapshot, reviseSnapshot } from '@/lib/reports.ts';
import { parseSnapshotInput } from '@/lib/providers/manual.ts';
import { getSettings } from '@/lib/settings.ts';
import { fail, json, readJson, sameOrigin, visitorHash } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string; captureId: string }> };

async function owned(params: Ctx['params']) {
  const { id, captureId } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report || !/^[A-Za-z0-9_-]{6,40}$/.test(captureId)) return null;
  return { report, captureId };
}

/** Correct a capture. Saves a new version; the original is kept as superseded. */
export async function PUT(req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const o = await owned(params);
  if (!o) return fail(404, 'not_found', 'That capture was not found.');
  if (o.report.analyzed_at && o.report.purchase_status !== 'paid') {
    return fail(403, 'withheld', 'Captures of a finished, locked report cannot be edited because their contents are hidden. Add a new capture instead.');
  }
  const body = await readJson(req, 64_000);
  const parsed = parseSnapshotInput(body, new Date());
  if (!parsed.ok) return fail(400, 'invalid_capture', parsed.errors[0], { errors: parsed.errors.slice(0, 10) });
  const out = await reviseSnapshot(o.report.id, o.captureId, parsed.value, await getSettings());
  return out.ok ? json({ snapshotId: out.snapshotId }) : fail(404, 'not_found', 'That capture was not found.');
}

export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const o = await owned(params);
  if (!o) return fail(404, 'not_found', 'That capture was not found.');
  const ok = await removeSnapshot(o.report.id, o.captureId, await getSettings());
  return ok ? json({ removed: true }) : fail(404, 'not_found', 'That capture was not found.');
}
