import { redirect } from 'next/navigation';
import { authConfigured, env } from '@/lib/env.ts';
import { getSessionUser, isAllowlisted } from '@/lib/auth/core.ts';
import { sessionToken } from '@/lib/http.ts';
import { LoginForm } from '@/components/LoginForm.tsx';
import { MothCompanion } from '@/components/Moth.tsx';

export const dynamic = 'force-dynamic';

const ERRORS: Record<string, string> = {
  expired: 'That sign-in link has expired or was already used. Request a new one.',
  forbidden: 'You are signed in, but this account is not authorized for the admin dashboard.',
  origin: 'The sign-in request was refused. Open the link in the same browser and try again.',
  rate: 'Too many sign-in attempts. Try again later.',
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  if (!authConfigured(env())) redirect('/admin/setup');
  const { error } = await searchParams;
  const signedIn = await getSessionUser(await sessionToken());
  if (signedIn && isAllowlisted(signedIn.email, env().adminEmails)) redirect('/admin');
  return (
    <div className="mx-auto max-w-md px-5 py-20">
      <MothCompanion size={56} still />
      <h1 className="display mt-6 text-3xl">Admin sign-in</h1>
      <p className="mt-3 text-ivory-muted">Enter your email and we will send a one-time sign-in link. There is no password.</p>
      {error && ERRORS[error] && (
        <p role="alert" className="mt-6 border-l-2 border-alert pl-4 text-sm text-alert">{ERRORS[error]}</p>
      )}
      {signedIn && error === 'forbidden' ? (
        <form action="/api/auth/logout" method="post" className="mt-6">
          <button className="btn-quiet">Sign out of {signedIn.email}</button>
        </form>
      ) : (
        <div className="mt-8"><LoginForm /></div>
      )}
    </div>
  );
}
