import { getOwnedReport } from '@/lib/reports.ts';
import { startCheckout } from '@/lib/payments/gumroad.ts';
import { env } from '@/lib/env.ts';
import { fail, json, sameOrigin, visitorHash } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return fail(404, 'not_found', 'This report does not exist or has expired.');
  if (report.status !== 'complete' || report.result_count === 0) {
    return fail(400, 'nothing_to_unlock', 'Analyze the report first. There is nothing to unlock yet.');
  }
  const res = await startCheckout(report.id, env());
  if (!res.ok) {
    return res.error === 'already_paid'
      ? fail(409, 'already_paid', 'This report is already unlocked.')
      : fail(503, 'checkout_unavailable', 'Checkout is not set up yet. The site owner needs to add Gumroad settings.');
  }
  return json({ url: res.url });
}
