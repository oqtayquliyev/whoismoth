import { analyzeReport, getOwnedReport } from '@/lib/reports.ts';
import { getSettings } from '@/lib/settings.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { clientKey, fail, json, sameOrigin, visitorHash } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

export async function POST(_req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return fail(404, 'not_found', 'This report does not exist or has expired.');

  const settings = await getSettings();
  const rl = await hitRateLimit(await clientKey('analyze'), settings.analysesPerHour, 3600);
  if (!rl.allowed) return fail(429, 'rate_limited', 'You have reached the hourly analysis limit. Try again later.', { retryAfterSeconds: rl.retryAfterSeconds });

  const out = await analyzeReport(report.id, settings);
  if (!out.ok) {
    return out.code === 'no_observations'
      ? fail(400, 'no_observations', 'Record at least one observation set before analyzing.')
      : fail(500, 'analysis_failed', 'The analysis could not be completed. Your observations are saved; try again.');
  }
  return json({ resultCount: out.resultCount });
}
