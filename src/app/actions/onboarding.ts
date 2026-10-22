'use server';
import { redirect } from 'next/navigation';
import type { FormState } from './types.ts';
import { requireUser, safeNext } from '@/lib/session.ts';
import { completeOnboarding } from '@/lib/onboarding.ts';

export async function welcomeAction(_: FormState, fd: FormData): Promise<FormState> {
  const user = await requireUser('/welcome');
  const skip = fd.get('intent') === 'skip';
  const roles = skip ? [] : fd.getAll('roles');
  if (!skip && roles.length === 0) return { error: 'Pick at least one role, or choose Skip for now.' };
  await completeOnboarding(user.id, roles);
  redirect(safeNext(fd.get('next')));
}
