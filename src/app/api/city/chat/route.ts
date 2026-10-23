import { currentUser, isAdmin } from '@/lib/session.ts';
import { listMessages, parseChannel } from '@/lib/city/chat.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const channel = parseChannel(url.searchParams.get('channel'));
  if (!channel) return Response.json({ ok: false, error: 'Unknown chat.' }, { status: 400 });
  const since = url.searchParams.get('since');
  const user = await currentUser();
  const r = await listMessages(channel, user?.id ?? null, user ? await isAdmin(user) : false, since && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(since) ? since : null);
  return Response.json(r, { status: r.ok ? 200 : 403, headers: { 'Cache-Control': 'no-store' } });
}
