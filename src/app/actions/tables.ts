'use server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import type { FormState } from './types.ts';
import { createTable, claimSeat, leaveSeat, toggleUpvote, closeTable, getProduct, CLAIM_MESSAGES, type TableInput } from '@/lib/tables.ts';
import { saveTake, decideTake, passBottle, appeal, REJECT_REASONS, type RejectReason } from '@/lib/takes.ts';
import { askFollowup, answerFollowup, parseRating } from '@/lib/protocol.ts';
import { startFunding } from '@/lib/payments.ts';
import { env, paymentsConfigured } from '@/lib/env.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { currentUser, requireUser, safeNext, isAdmin } from '@/lib/session.ts';
import { getDb } from '@/lib/db.ts';

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === 'string' ? v : '';
};

export async function createTableAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/submit');
  if (!(await hitRateLimit(`create:${user.id}`, 10, 86_400)).allowed) return { error: 'You have opened a lot of tables today. Try again tomorrow.' };
  let payload: TableInput;
  try {
    payload = JSON.parse(str(fd, 'payload'));
  } catch {
    return { error: 'Something went wrong reading the form. Reload and try again.' };
  }
  const r = await createTable(user.id, payload, env(), paymentsConfigured());
  if (!r.ok) return { error: r.error };
  redirect(`/p/${r.slug}?created=1`);
}

export async function upvoteAction(fd: FormData): Promise<void> {
  const back = safeNext(str(fd, 'back'));
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  if (!(await hitRateLimit(`upvote:${user.id}`, 60, 600)).allowed) return;
  await toggleUpvote(str(fd, 'productId'), user.id);
  revalidatePath(back);
}

export async function claimSeatAction(_: FormState, fd: FormData): Promise<FormState> {
  const back = safeNext(str(fd, 'back'));
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(back)}`);
  if (!(await hitRateLimit(`claim:${user.id}`, 20, 3600)).allowed) return { error: 'You are claiming seats very quickly. Finish a take first.' };
  const r = await claimSeat(user.id, str(fd, 'seatId'), str(fd, 'viaSpin') === '1', new Date(), str(fd, 'terms') === 'on');
  if (!r.ok) return { error: CLAIM_MESSAGES[r.error] };
  redirect(`/seat/${r.seatId}?new=1`);
}

export async function leaveSeatAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  await leaveSeat(user.id, str(fd, 'seatId'));
  redirect('/dashboard?tab=seats');
}

export async function saveTakeAction(_: FormState, fd: FormData): Promise<FormState> {
  const seatId = str(fd, 'seatId');
  const user = await requireUser(`/seat/${seatId}`);
  const submit = str(fd, 'intent') === 'submit';
  const r = await saveTake(
    user.id,
    seatId,
    {
      headline: fd.get('headline'),
      works: fd.get('works'),
      fixes: fd.get('fixes'),
      suggestion: fd.get('suggestion'),
      score: fd.get('score'),
      basis: fd.get('basis'),
      evidenceUrl: fd.get('evidenceUrl'),
      coi: fd.get('coi'),
      observations: fd.get('observations'),
      aiUse: fd.get('aiUse'),
      aiNote: fd.get('aiNote'),
    },
    submit,
  );
  if (!r.ok) return { error: r.error };
  if (submit) redirect(`/seat/${seatId}?submitted=1`);
  return { ok: 'Draft saved.' };
}

async function productPathForSeat(seatId: string): Promise<string> {
  const db = await getDb();
  const row = await db.get<{ slug: string }>('SELECT p.slug FROM seats s JOIN products p ON p.id = s.product_id WHERE s.id = ?', [seatId]);
  return row ? `/p/${row.slug}` : '/dashboard';
}

export async function decideAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const seatId = str(fd, 'seatId');
  const kind = str(fd, 'kind');
  const note = str(fd, 'note');
  const reason = str(fd, 'reason');
  const ratings = { relevance: parseRating(fd.get('q_relevance')), specific: parseRating(fd.get('q_specific')), actionable: parseRating(fd.get('q_actionable')), evidence: parseRating(fd.get('q_evidence')) };
  if (kind === 'approve' && Object.values(ratings).some((v) => v === undefined)) return { error: 'Ratings are whole numbers from 1 to 5.' };
  const r = await decideTake(
    user.id,
    seatId,
    kind === 'approve'
      ? { kind: 'approve', ratings: ratings as { relevance: number | null; specific: number | null; actionable: number | null; evidence: number | null } }
      : kind === 'revision'
        ? { kind: 'revision', note }
        : { kind: 'reject', reason: (reason in REJECT_REASONS ? reason : 'off_topic') as RejectReason, note },
  );
  if (!r.ok) return { error: r.error };
  revalidatePath(await productPathForSeat(seatId));
  return { ok: kind === 'approve' ? 'Approved.' : kind === 'revision' ? 'Revision requested.' : 'Rejected. The reviewer can appeal.' };
}

export async function passBottleAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const seatId = str(fd, 'seatId');
  const r = await passBottle(user.id, seatId);
  if (!r.ok) return { error: r.error };
  revalidatePath(await productPathForSeat(seatId));
  return { ok: 'Bottle passed.' };
}

export async function appealAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await appeal(user.id, str(fd, 'seatId'), str(fd, 'reason'));
  if (!r.ok) return { error: r.error };
  revalidatePath(`/seat/${str(fd, 'seatId')}`);
  return { ok: 'Appeal sent. An admin will review it against the published rules.' };
}

export async function fundAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const r = await startFunding(str(fd, 'productId'), user.id, env());
  if (!r.ok) {
    return {
      error:
        r.error === 'not_configured'
          ? 'Payments are not set up on this server yet.'
          : r.error === 'already_funded'
            ? 'This table is already funded.'
            : 'Only the creator can fund this table.',
    };
  }
  redirect(r.url);
}

export async function closeTableAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const id = str(fd, 'productId');
  await closeTable(user.id, id, await isAdmin(user));
  const p = await getProduct(id);
  revalidatePath(p ? `/p/${p.slug}` : '/');
}

export async function askFollowupAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const seatId = str(fd, 'seatId');
  const r = await askFollowup(user.id, seatId, str(fd, 'question'));
  if (!r.ok) return { error: r.error };
  revalidatePath(await productPathForSeat(seatId));
  return { ok: 'Question sent. The reviewer answers on their seat page.' };
}

export async function answerFollowupAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const seatId = str(fd, 'seatId');
  const r = await answerFollowup(user.id, seatId, str(fd, 'answer'));
  if (!r.ok) return { error: r.error };
  revalidatePath(`/seat/${seatId}`);
  return { ok: 'Thanks. Your answer is on the receipt.' };
}

export async function createInviteAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const back = safeNext(str(fd, 'back'));
  if (!(await hitRateLimit(`invite:${user.id}`, 40, 86_400)).allowed) redirect(back);
  const { createInvite } = await import('@/lib/invites.ts');
  await createInvite(user.id, str(fd, 'seatId'));
  revalidatePath(back);
  redirect(back);
}

export async function revokeInviteAction(fd: FormData): Promise<void> {
  const user = await requireUser();
  const back = safeNext(str(fd, 'back'));
  const { revokeInvite } = await import('@/lib/invites.ts');
  await revokeInvite(user.id, str(fd, 'seatId'));
  revalidatePath(back);
  redirect(back);
}
