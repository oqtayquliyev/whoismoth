import { lockedIds } from '@/lib/city/chat.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get('ids') ?? '').split(',');
  return Response.json({ locked: await lockedIds(ids) }, { headers: { 'Cache-Control': 'no-store' } });
}
