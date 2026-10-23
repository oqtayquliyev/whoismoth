// Live state of one store for the 3D room: seat requests (who is asking for which seat), seat status and tasks.
// Polled every few seconds by the open room. Read-only.
import { currentUser, isAdmin } from '@/lib/session.ts';
import { requestsFor } from '@/lib/city/requests.ts';
import { listTasks, maskTask } from '@/lib/tasks.ts';
import { getDb } from '@/lib/db.ts';
import { canViewProduct, type ProductRow } from '@/lib/tables.ts';

export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('product') ?? '';
  if (!/^[A-Za-z0-9_-]{6,64}$/.test(id)) return Response.json({ ok: false }, { status: 400 });
  const user = await currentUser();
  const admin = user ? await isAdmin(user) : false;
  const db = await getDb();
  const p = await db.get<ProductRow>('SELECT * FROM products WHERE id = ?', [id]);
  if (!p || p.status === 'hidden' || !(await canViewProduct(p, user, admin))) return Response.json({ ok: false }, { status: 404 });
  const requests = await requestsFor(id, user?.id ?? null, admin);
  const seats = await db.all<{ id: string; status: string; judge_id: string | null }>('SELECT id, status, judge_id FROM seats WHERE product_id = ?', [id]);
  const mySeatIds = new Set(seats.filter((s) => user && s.judge_id === user.id).map((s) => s.id));
  const isOwner = Boolean(user) && (p.owner_id === user!.id || admin);
  const tasks = (await listTasks(id)).map((t) => {
    const m = maskTask(t, isOwner || (t.seat_id !== null && mySeatIds.has(t.seat_id)));
    return { id: m.id, seatId: m.seat_id, title: m.title, due: m.due_at, status: m.status, cents: m.reward_cents };
  });
  return Response.json({ ok: true, requests, tasks, seats: seats.map((s) => ({ id: s.id, status: s.status })) }, { headers: { 'Cache-Control': 'no-store' } });
}
