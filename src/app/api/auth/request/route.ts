import { createLoginToken, isAllowlisted, normalizeEmail } from '@/lib/auth/core.ts';
import { sendLoginEmail } from '@/lib/auth/email.ts';
import { authConfigured, env } from '@/lib/env.ts';
import { getSettings } from '@/lib/settings.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { audit } from '@/lib/audit.ts';
import { clientKey, fail, json, readJson, sameOrigin } from '@/lib/http.ts';
import { keyedHash } from '@/lib/crypto.ts';

export const runtime = 'nodejs';

// The response is identical whether or not the address is authorized, so the
// endpoint cannot be used to discover the administrator's email.
const GENERIC = { sent: true, message: 'If that address is authorized, a sign-in link is on its way. It expires in 15 minutes.' };

export async function POST(req: Request) {
  if (!(await sameOrigin())) return fail(403, 'bad_origin', 'This request did not come from WhoIsMoth.');
  const e = env();
  if (!authConfigured(e)) return fail(503, 'auth_not_configured', 'Sign-in is not set up yet.');

  const limit = (await getSettings()).loginRequestsPerHour;
  if (!(await hitRateLimit(await clientKey('login'), limit, 3600)).allowed) {
    return fail(429, 'rate_limited', 'Too many sign-in requests. Try again later.');
  }
  const body = await readJson<{ email?: unknown }>(req);
  const email = normalizeEmail(body?.email);
  if (!email) return fail(400, 'invalid_email', 'Enter a valid email address.');
  if (!(await hitRateLimit(`login_email:${keyedHash(email).slice(0, 32)}`, limit, 3600)).allowed) return json(GENERIC);

  if (!isAllowlisted(email, e.adminEmails)) {
    await audit('security.login_request_unlisted', null);
    return json(GENERIC);
  }
  const token = await createLoginToken(email);
  const link = `${e.appUrl}/admin/login/confirm?token=${encodeURIComponent(token)}`;
  const sent = await sendLoginEmail(e, email, link);
  await audit(sent.ok ? 'auth.login_link_sent' : 'auth.login_link_failed', null, sent.ok ? {} : { reason: sent.reason });
  return json(GENERIC);
}
