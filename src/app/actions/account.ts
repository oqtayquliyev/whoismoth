'use server';
import { revalidatePath } from 'next/cache';
import type { FormState } from './types.ts';
import { requireUser } from '@/lib/session.ts';
import { updateProfile } from '@/lib/users.ts';
import { changePassword } from '@/lib/auth.ts';
import { markAllRead } from '@/lib/notify.ts';
import { cleanSpecializations } from '@/lib/pros.ts';
import { ROLES, lensFor, type RoleKey } from '@/lib/roles.ts';
import { getDb } from '@/lib/db.ts';

export async function profileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/settings');
  // Roles are picked as titles (Role Market or typed); each maps to the core role it works as for matching.
  const specsRaw = fd.get('specializations');
  const specs = typeof specsRaw === 'string' ? cleanSpecializations(specsRaw) : null;
  if (typeof specsRaw === 'string' && specs === null) return { error: 'Roles are up to 70 characters each, without links.' };
  const skills = specs ? [...new Set(specs.map((t) => (Object.keys(ROLES) as RoleKey[]).find((k) => ROLES[k].name.toLowerCase() === t.toLowerCase()) ?? lensFor(t)))] : fd.getAll('skills');
  const r = await updateProfile(user.id, {
    name: fd.get('name'),
    handle: fd.get('handle'),
    bio: fd.get('bio'),
    skills,
    portfolioUrl: fd.get('portfolioUrl'),
    payoutMethod: fd.get('payoutMethod'),
    payoutDetails: fd.get('payoutDetails'),
    notifyEmail: fd.get('notifyEmail') === 'on',
    legalName: fd.get('legalName'),
    country: fd.get('country'),
    matchAlerts: fd.get('matchAlerts') === 'on',
  });
  if (!r.ok) return { error: r.error };
  if (specs) await (await getDb()).run('UPDATE users SET specializations = ? WHERE id = ?', [specs.join('\n'), user.id]);
  revalidatePath('/', 'layout');
  return { ok: 'Saved.' };
}

export async function passwordAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/settings');
  const r = await changePassword(user.id, fd.get('current'), fd.get('next'));
  return r.ok ? { ok: 'Password updated.' } : { error: r.error };
}

export async function markReadAction(): Promise<void> {
  const user = await requireUser('/inbox');
  await markAllRead(user.id);
  revalidatePath('/', 'layout');
}

export async function setModeAction(fd: FormData): Promise<void> {
  const { cookies } = await import('next/headers');
  const { redirect } = await import('next/navigation');
  const { safeNext } = await import('@/lib/session.ts');
  const mode = fd.get('mode') === 'contributor' ? 'contributor' : 'creator';
  (await cookies()).set('wm_mode', mode, { path: '/', maxAge: 31_536_000, sameSite: 'lax', httpOnly: true, secure: process.env.NODE_ENV === 'production' });
  const back = safeNext(fd.get('back'));
  // Land somewhere that matches the mode when switching from the dashboard.
  redirect(back.startsWith('/dashboard') ? (mode === 'contributor' ? '/dashboard?tab=seats' : '/dashboard') : back);
}
