import { buildReportView, deleteReport, getOwnedReport, refreshOfficialMetadata } from '@/lib/reports.ts';
import { getSettings } from '@/lib/settings.ts';
import { env, paymentsConfigured } from '@/lib/env.ts';
import { fail, json, sameOrigin, visitorHash } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

const NOT_FOUND = () => fail(404, 'not_found', 'This report does not exist, has expired, or belongs to a different browser.');

export async function GET(_req: Request, { params }: Ctx) {
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return NOT_FOUND();
  const settings = await getSettings();
  // Best-effort: fill real profile metadata from the official API when configured.
  try {
    await refreshOfficialMetadata(report.id, report.target_username, env());
  } catch {
    /* official metadata is optional; the user can fill it in */
  }
  const view = await buildReportView(report, settings);
  return json({ report: view, priceDisplay: settings.priceDisplay, checkoutAvailable: paymentsConfigured(env()) });
}

export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return NOT_FOUND();
  await deleteReport(report.id);
  return json({ deleted: true });
}
