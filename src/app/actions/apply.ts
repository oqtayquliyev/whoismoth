'use server';
// Applying for a seat from the apply page: one proposal (1 Connect). Tables that do not approve who sits seat the
// professional right away; tables that do approve keep the proposal waiting for the client.
import { requireUser } from '@/lib/session.ts';
import { requestSeat } from '@/lib/requests.ts';
import { claimSeat, CLAIM_MESSAGES, getProduct } from '@/lib/tables.ts';
import { getDb } from '@/lib/db.ts';
import { getProfile } from '@/lib/users.ts';
import { proGaps } from '@/lib/pros.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';

export type ApplyResult = { ok: true; kind: 'pending' | 'seated'; href: string } | { ok: false; error: string; href?: string };

export async function applyAction(input: { seatId: string; text: string; link?: string; uploadId?: string | null; terms: boolean }): Promise<ApplyResult> {
  const user = await requireUser('/tables');
  const seatId = String(input.seatId ?? '');
  const profile = await getProfile(user.id);
  if (profile && proGaps(profile).length) return { ok: false, error: 'Finish your professional profile first (LinkedIn, title, country, experience).', href: `/pro/setup?seat=${encodeURIComponent(seatId)}` };
  const seat = await (await getDb()).get<{ product_id: string }>('SELECT product_id FROM seats WHERE id = ?', [seatId]);
  const p = seat ? await getProduct(seat.product_id) : null;
  if (!p) return { ok: false, error: 'That seat does not exist.' };
  const r = await requestSeat(user.id, seatId, { text: String(input.text ?? ''), link: typeof input.link === 'string' ? input.link : '', uploadId: input.uploadId ? String(input.uploadId) : null });
  if (!r.ok) return r;
  if (p.approve_seats) return { ok: true, kind: 'pending', href: `/p/${p.slug}` };
  if (!input.terms) return { ok: false, error: 'Accept the seat terms to start.' };
  if (!(await hitRateLimit(`claim:${user.id}`, 20, 3600)).allowed) return { ok: false, error: 'You are claiming seats very quickly. Finish a take first.' };
  const c = await claimSeat(user.id, seatId, false, new Date(), true);
  if (!c.ok) return { ok: false, error: CLAIM_MESSAGES[c.error] };
  return { ok: true, kind: 'seated', href: `/seat/${c.seatId}?new=1` };
}
