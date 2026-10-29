'use server';
// Marketplace v2 actions: the client/professional choice after sign-up, the professional profile, budget
// changes and refunds on a table, test payments, pricing settings and the admin test lab.
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import type { FormState } from './types.ts';
import { requireUser, requireAdmin, safeNext, isAdmin, SESSION_COOKIE } from '@/lib/session.ts';
import { chooseAccountType, saveProProfile } from '@/lib/pros.ts';
import { adjustSplit, cancelAndRefund } from '@/lib/settlement.ts';
import { simulatePayment } from '@/lib/payments.ts';
import { getProduct } from '@/lib/tables.ts';
import { env } from '@/lib/env.ts';
import { savePricing } from '@/lib/settings.ts';
import { hitRateLimit } from '@/lib/ratelimit.ts';
import { createSession, getSessionUser, destroySession, SESSION_TTL_MS } from '@/lib/auth.ts';
import { isAdminEmail } from '@/lib/env.ts';
import { labCreateTable, labStep, labRunAll, labReset, isSandboxUser, type LabStep } from '@/lib/lab.ts';
import { isRole } from '@/lib/roles.ts';
import { audit } from '@/lib/audit.ts';

const str = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return typeof v === 'string' ? v : '';
};
const cents = (v: string) => Math.round(Number(v.replace(/[^0-9.]/g, '')) * 100);

// ---------- after sign-up: client or professional ----------

export async function chooseIntentAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/tables');
  const as = str(fd, 'as');
  const r =
    as === 'client'
      ? await chooseAccountType(user.id, { as: 'client', goal: str(fd, 'goal'), company: str(fd, 'company') })
      : await chooseAccountType(user.id, { as: 'pro', roles: fd.getAll('roles'), linkedin: str(fd, 'linkedin') });
  if (!r.ok) return { error: r.error };
  await audit('account.type_chosen', user.id, { as });
  revalidatePath('/', 'layout');
  redirect(as === 'client' ? '/submit' : '/tables?mine=1');
}

// ---------- professional profile (asked before the first seat) ----------

export async function proProfileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/pro/setup');
  const r = await saveProProfile(user.id, {
    headline: fd.get('headline'),
    linkedin: fd.get('linkedin'),
    country: fd.get('country'),
    years: fd.get('years'),
    languages: fd.getAll('languages'),
    rate: fd.get('rate'),
    roles: fd.getAll('roles'),
    bio: fd.get('bio') ?? undefined,
    portfolioUrl: fd.get('portfolioUrl') ?? undefined,
    available: fd.get('available') === 'on',
  });
  if (!r.ok) return { error: r.error };
  revalidatePath('/', 'layout');
  const next = safeNext(fd.get('next'));
  if (next !== '/') redirect(next);
  return { ok: 'Profile saved.' };
}

// ---------- the client's money controls on a table ----------

export async function adjustSplitAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const productId = str(fd, 'productId');
  const seatIds = fd.getAll('seatId').map(String);
  const amounts = fd.getAll('amount').map((v) => cents(String(v)));
  const e = env();
  const r = await adjustSplit(user.id, productId, { budgetCents: cents(str(fd, 'budget')), seats: seatIds.map((seatId, i) => ({ seatId, cents: amounts[i] })) }, e.rewards.minCents, e.rewards.feePercent);
  if (!r.ok) return { error: r.error };
  const p = await getProduct(productId);
  if (p) revalidatePath(`/p/${p.slug}`);
  return { ok: `Saved.${r.dueCents ? ` $${(r.dueCents / 100).toFixed(2)} is now due; pay it whenever the work is done.` : ''}${r.creditedCents ? ` $${(r.creditedCents / 100).toFixed(2)} went back to your platform credit.` : ''}` };
}

export async function cancelTableAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser();
  const productId = str(fd, 'productId');
  if (str(fd, 'confirm') !== 'on') return { error: 'Tick the box to confirm.' };
  const r = await cancelAndRefund(user.id, productId);
  if (!r.ok) return { error: r.error };
  const p = await getProduct(productId);
  if (p) revalidatePath(`/p/${p.slug}`);
  return { ok: r.refundCents ? `Cancelled. $${(r.refundCents / 100).toFixed(2)} is on its way back to your original payment method (an admin confirms the refund).` : 'Cancelled.' };
}

/** Admin only: mark the next payment as paid without Gumroad, on the admin's own or a sandbox table. */
export async function simulatePaymentAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const productId = str(fd, 'productId');
  const r = await simulatePayment(admin.id, productId);
  if (!r.ok) return { error: r.error };
  const p = await getProduct(productId);
  if (p) revalidatePath(`/p/${p.slug}`);
  revalidatePath('/admin/lab');
  return { ok: `Test payment recorded: ${r.kind}, $${(r.amountCents / 100).toFixed(2)}.` };
}

// ---------- admin: pricing ----------

export async function savePricingAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const dollars = fd.getAll('tierDollars').map(String);
  const urls = fd.getAll('tierUrl').map(String);
  const ids = fd.getAll('tierProductId').map(String);
  const r = await savePricing(admin.id, {
    tiers: dollars.map((d, i) => ({ dollars: d, url: urls[i] ?? '', productId: ids[i] ?? '' })),
    customUrl: fd.get('customUrl'),
    customProductId: fd.get('customProductId'),
    depositAboveDollars: fd.get('depositAbove'),
    depositPercent: fd.get('depositPercent'),
    maxSeats: fd.get('maxSeats'),
    adminTestPurchases: fd.get('adminTestPurchases'),
  });
  revalidatePath('/admin/pricing');
  return r.ok ? { ok: 'Pricing saved. New tables and payments use it straight away.' } : { error: r.error };
}

// ---------- admin: test lab ----------

export async function labCreateAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const roles = fd.getAll('roles').map(String).filter(isRole);
  const input = { owner: (str(fd, 'owner') === 'me' ? 'me' : 'sandbox') as 'me' | 'sandbox', budgetCents: cents(str(fd, 'budget')), roles, workOrder: (str(fd, 'workOrder') === 'sequential' ? 'sequential' : 'parallel') as 'parallel' | 'sequential' };
  if (str(fd, 'intent') === 'all') {
    const r = await labRunAll(admin.id, input);
    revalidatePath('/admin/lab');
    return r.ok ? { ok: r.lines.join(' · ') } : { error: r.lines.join(' · ') };
  }
  const r = await labCreateTable(admin.id, input);
  revalidatePath('/admin/lab');
  return r.ok ? { ok: 'Sandbox table created. Drive it step by step below.' } : { error: r.error };
}

export async function labStepAction(_: FormState, fd: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const step = str(fd, 'step') as LabStep;
  const r = await labStep(admin.id, str(fd, 'productId'), step, { raiseCents: cents(str(fd, 'raise') || '50') });
  revalidatePath('/admin/lab');
  return r.ok ? { ok: r.message } : { error: r.message };
}

export async function labResetAction(): Promise<void> {
  const admin = await requireAdmin();
  await labReset(admin.id);
  revalidatePath('/admin/lab');
  redirect('/admin/lab?reset=1');
}

const RETURN_COOKIE = 'wm_lab_return';

/** See the site as a sandbox user. The admin's own session is kept aside and restored with "Back to admin". */
export async function labActAsAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const userId = str(fd, 'userId');
  if (!(await isSandboxUser(userId))) redirect('/admin/lab');
  if (!(await hitRateLimit(`lab-act:${admin.id}`, 60, 3600)).allowed) redirect('/admin/lab');
  const jar = await cookies();
  const mine = jar.get(SESSION_COOKIE)?.value;
  if (!mine) redirect('/login');
  const token = await createSession(userId);
  const secure = process.env.NODE_ENV === 'production';
  jar.set(RETURN_COOKIE, mine, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: SESSION_TTL_MS / 1000 });
  jar.set(SESSION_COOKIE, token, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 12 * 3600 });
  await audit('lab.act_as', admin.id, { userId });
  redirect(safeNext(fd.get('next')));
}

export async function labReturnAction(): Promise<void> {
  const jar = await cookies();
  const saved = jar.get(RETURN_COOKIE)?.value;
  const back = saved ? await getSessionUser(saved) : null;
  if (!back || !isAdminEmail(back.email)) {
    jar.delete(RETURN_COOKIE);
    redirect('/login');
  }
  const current = jar.get(SESSION_COOKIE)?.value;
  const cur = await getSessionUser(current);
  if (cur && (await isSandboxUser(cur.id))) await destroySession(current);
  const secure = process.env.NODE_ENV === 'production';
  jar.set(SESSION_COOKIE, saved!, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: SESSION_TTL_MS / 1000 });
  jar.delete(RETURN_COOKIE);
  redirect('/admin/lab');
}

/** For the banner: is this a sandbox session started from the lab? */
export async function labActingInfo(): Promise<boolean> {
  const jar = await cookies();
  return Boolean(jar.get(RETURN_COOKIE)?.value);
}

export async function isAdminUser(): Promise<boolean> {
  return isAdmin(await requireUser());
}
