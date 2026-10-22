'use server';
import { revalidatePath } from 'next/cache';
import type { FormState } from './types.ts';
import { requireUser } from '@/lib/session.ts';
import { updateProfile } from '@/lib/users.ts';
import { changePassword } from '@/lib/auth.ts';
import { markAllRead } from '@/lib/notify.ts';

export async function profileAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/settings');
  const r = await updateProfile(user.id, {
    name: fd.get('name'),
    handle: fd.get('handle'),
    bio: fd.get('bio'),
    skills: fd.getAll('skills'),
    portfolioUrl: fd.get('portfolioUrl'),
    payoutMethod: fd.get('payoutMethod'),
    payoutDetails: fd.get('payoutDetails'),
    notifyEmail: fd.get('notifyEmail') === 'on',
    legalName: fd.get('legalName'),
    country: fd.get('country'),
    matchAlerts: fd.get('matchAlerts') === 'on',
  });
  if (!r.ok) return { error: r.error };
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
