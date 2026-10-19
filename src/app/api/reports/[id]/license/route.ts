import { getOwnedReport } from '@/lib/reports.ts';
import { redeemLicense } from '@/lib/payments/gumroad.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { env } from '@/lib/env.ts';
import { clientKey, fail, json, readJson, sameOrigin, visitorHash } from '@/lib/http.ts';

export const runtime = 'nodejs';
type Ctx = { params: Promise<{ id: string }> };

const MESSAGES: Record<string, [number, string]> = {
  invalid_license: [400, 'Gumroad did not recognize that license key for this product.'],
  refunded: [400, 'That purchase was refunded or disputed, so it cannot unlock a report.'],
  sale_bound_elsewhere: [409, 'That purchase has already unlocked a different report.'],
  product_mismatch: [400, 'That license key belongs to a different product.'],
  test_purchase_rejected: [400, 'Test purchases are not accepted on this site.'],
  amount_mismatch: [400, 'The purchase amount does not match the report price.'],
  provider_unavailable: [503, 'Gumroad could not be reached. Try again in a minute.'],
  no_verification_method: [503, 'Purchase verification is not set up yet.'],
};

export async function POST(req: Request, { params }: Ctx) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const { id } = await params;
  const report = await getOwnedReport(id, await visitorHash());
  if (!report) return fail(404, 'not_found', 'This report does not exist or has expired.');
  const rl = await hitRateLimit(await clientKey('license'), 10, 3600);
  if (!rl.allowed) return fail(429, 'rate_limited', 'Too many attempts. Try again later.');

  const body = await readJson<{ licenseKey?: unknown }>(req);
  if (typeof body?.licenseKey !== 'string') return fail(400, 'invalid_license', 'Paste the license key from your Gumroad receipt.');
  const res = await redeemLicense(report.id, body.licenseKey, env());
  if (res.ok) return json({ unlocked: true });
  const [status, message] = MESSAGES[res.error] ?? [400, 'The purchase could not be verified.'];
  return fail(status, res.error, message);
}
