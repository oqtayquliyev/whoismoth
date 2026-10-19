import { deleteReport, getReportById } from '@/lib/reports.ts';
import { audit } from '@/lib/audit.ts';
import { fail, json, requireAdminApi, sameOrigin } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

export async function DELETE(_req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const gate = await requireAdminApi();
  if ('response' in gate) return gate.response;
  const { id } = await params;
  if (!(await getReportById(id))) return fail(404, 'not_found', 'Report not found.');
  await deleteReport(id);
  await audit('report.delete', gate.user.id, { reportId: id });
  return json({ deleted: true });
}
