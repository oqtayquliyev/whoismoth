import { normalizeUsername } from '@/lib/username.ts';
import { createReport } from '@/lib/reports.ts';
import { getSettings } from '@/lib/settings.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { maybePurge } from '@/lib/retention.ts';
import { clientKey, ensureVisitorHash, fail, json, readJson, sameOrigin } from '@/lib/http.ts';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const body = await readJson<{ username?: unknown }>(req);
  const u = normalizeUsername(body?.username);
  if (!u.ok) return fail(400, 'invalid_username', u.error);

  const settings = await getSettings();
  const rl = await hitRateLimit(await clientKey('report_create'), settings.analysesPerHour * 2, 3600);
  if (!rl.allowed) return fail(429, 'rate_limited', 'Too many new reports from this connection. Try again later.', { retryAfterSeconds: rl.retryAfterSeconds });

  await maybePurge();
  const owner = await ensureVisitorHash();
  const id = await createReport(owner, u.username, settings.retentionDays, new Date(), settings.targetCaptures);
  return json({ id }, 201);
}
