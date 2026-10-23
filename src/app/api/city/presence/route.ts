// Live presence for the 3D city. POST where you stand; get back everyone else in the same day's city.
import { currentUser } from '@/lib/session.ts';
import { cleanPresence, updatePresence } from '@/lib/city/presence.ts';
import { roomFullFor } from '@/lib/city/room.ts';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const user = await currentUser();
  if (!user) return Response.json({ ok: false, error: 'Sign in to walk the city.' }, { status: 401 });
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > 4000) return Response.json({ ok: false }, { status: 413 });
    body = JSON.parse(text);
  } catch {
    return Response.json({ ok: false }, { status: 400 });
  }
  const input = cleanPresence(body);
  if (!input) return Response.json({ ok: false }, { status: 400 });
  // a full room turns non-members away at the door
  const full = input.inside ? await roomFullFor(user.id, input.inside) : null;
  if (full) return Response.json({ ok: true, players: [], full: full.limit }, { headers: { 'Cache-Control': 'no-store' } });
  const players = await updatePresence({ id: user.id, name: user.name, handle: user.handle }, input);
  return Response.json({ ok: true, players }, { headers: { 'Cache-Control': 'no-store' } });
}
