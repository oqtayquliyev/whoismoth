// Sends the sign-in link. Uses Resend's HTTP API when configured. In local
// development only, AUTH_DEV_PRINT_LINKS=true prints the link to the server
// console instead (refused in production by env validation).
import type { AppEnv } from '../env.ts';

export type SendResult = { ok: true } | { ok: false; reason: 'not_configured' | 'provider_error' };

export async function sendLoginEmail(e: AppEnv, to: string, link: string, fetchImpl: typeof fetch = fetch): Promise<SendResult> {
  if (e.email) {
    try {
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${e.email.apiKey}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: e.email.from,
          to: [to],
          subject: 'Your WhoIsMoth sign-in link',
          text: `Use this link to sign in to the WhoIsMoth admin dashboard. It works once and expires in 15 minutes.\n\n${link}\n\nIf you did not request it, you can ignore this email.`,
        }),
      });
      return res.ok ? { ok: true } : { ok: false, reason: 'provider_error' };
    } catch {
      return { ok: false, reason: 'provider_error' };
    }
  }
  if (e.devPrintLoginLinks && !e.isProduction) {
    console.info(`[whoismoth dev] sign-in link for ${to}: ${link}`);
    return { ok: true };
  }
  return { ok: false, reason: 'not_configured' };
}
