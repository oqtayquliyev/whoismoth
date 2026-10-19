// Gumroad Ping endpoint. Configure in Gumroad → Settings → Advanced → Ping as
//   https://<your-domain>/api/webhooks/gumroad?token=<GUMROAD_WEBHOOK_SECRET>
// The token only screens out noise; every sale is re-verified with Gumroad.
import { handleGumroadPing } from '@/lib/payments/gumroad.ts';
import { env } from '@/lib/env.ts';
import { audit } from '@/lib/audit.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { clientKey } from '@/lib/http.ts';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get('token');
  const raw = await req.text();
  const result = await handleGumroadPing(raw, token, env());
  if (result.outcome === 'bad_token') {
    // Record at most a few security events per hour per source.
    if ((await hitRateLimit(await clientKey('webhook_bad_token'), 5, 3600)).allowed) await audit('security.webhook_bad_token', null);
  }
  return new Response(result.outcome, { status: result.httpStatus, headers: { 'Content-Type': 'text/plain' } });
}
