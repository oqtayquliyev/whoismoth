// Daily retention purge, called by Vercel Cron (see vercel.json). Vercel sends
// "Authorization: Bearer <CRON_SECRET>" when CRON_SECRET is set in the project.
import { purgeExpired } from '@/lib/retention.ts';
import { safeEqual } from '@/lib/crypto.ts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization') ?? '';
  if (!secret || !safeEqual(auth, `Bearer ${secret}`)) return new Response('unauthorized', { status: 401 });
  const result = await purgeExpired();
  return Response.json(result);
}
