'use server';
import { redirect } from 'next/navigation';
import type { FormState } from './types.ts';
import { requireUser, safeNext } from '@/lib/session.ts';
import { completeOnboarding } from '@/lib/onboarding.ts';

/** First question: client or contributor. Clients go straight to putting a product on the table. */
export async function chooseAction(fd: FormData): Promise<void> {
  const user = await requireUser('/welcome');
  const next = safeNext(fd.get('next'));
  if (fd.get('as') === 'client') {
    await completeOnboarding(user.id, []);
    redirect('/submit');
  }
  redirect(`/welcome?as=contributor&next=${encodeURIComponent(next)}`);
}

/** Contributors: save the roles they sit as, then continue (to the spin page unless they were heading somewhere). */
export async function welcomeAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/welcome');
  const skip = fd.get('intent') === 'skip';
  const roles = skip ? [] : fd.getAll('roles');
  if (!skip && roles.length === 0) return { error: 'Pick at least one role, or choose Skip for now.' };
  await completeOnboarding(user.id, roles);
  const next = safeNext(fd.get('next'));
  redirect(next === '/' ? '/spin' : next);
}
