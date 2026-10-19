import { getOwnedReport, saveTargetProfile } from '@/lib/reports.ts';
import { parseTargetProfileInput } from '@/lib/providers/manual.ts';
import { fail, json, readJson, sameOrigin, visitorHash } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

/** Saves the profile details the user can see on the target's public profile. */
export async function PUT(req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return fail(404, 'not_found', 'This report does not exist or has expired.');
  const parsed = parseTargetProfileInput(await readJson(req));
  if (!parsed.ok) return fail(400, 'invalid_profile', parsed.errors[0]);
  await saveTargetProfile(report.id, parsed.value);
  return json({ saved: true });
}
