// Daily housekeeping (Vercel Cron): auto-approve takes creators left undecided
// for 7 days, close tables past their deadline, and clear expired sessions/tokens.
import { autoApproveStale } from '@/lib/takes.ts';
import { getDb, nowIso } from '@/lib/db.ts';
import { safeEqual } from '@/lib/crypto.ts';
import { purgeStaleUploads } from '@/lib/uploads.ts';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') ?? '';
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response('unauthorized', { status: 401 });
  const approved = await autoApproveStale();
  const db = await getDb();
  const now = nowIso();
  const closed = await db.run("UPDATE products SET status = 'closed', updated_at = ? WHERE status = 'open' AND deadline_at <= ?", [now, now]);
  await db.run('DELETE FROM sessions WHERE expires_at <= ?', [now]);
  await db.run('DELETE FROM email_tokens WHERE expires_at <= ?', [now]);
  await db.run('DELETE FROM rate_limits WHERE window_start < ?', [Math.floor(Date.now() / 1000) - 86_400]);
  const purged = await purgeStaleUploads();
  return Response.json({ approved, closed, purged });
}
