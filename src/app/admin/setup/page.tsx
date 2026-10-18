import { redirect } from 'next/navigation';
import { authConfigured, env } from '@/lib/env.ts';

export const dynamic = 'force-dynamic';

export default function SetupPage() {
  const e = env();
  if (authConfigured(e)) redirect('/admin');
  return (
    <div className="mx-auto max-w-prose px-5 py-20">
      <h1 className="display text-3xl">Admin sign-in is not set up</h1>
      <p className="mt-4 text-ivory-muted">The dashboard stays closed until verified email sign-in is configured. Nobody can reach admin data in this state.</p>
      <ol className="mt-8 list-decimal space-y-3 pl-5 text-ivory-muted">
        <li>
          Set <code className="text-ivory">ADMIN_EMAILS</code> to the authorized address{e.adminEmails.length ? ' (currently set)' : ' (currently empty)'}.
        </li>
        <li>
          Set <code className="text-ivory">RESEND_API_KEY</code> and <code className="text-ivory">EMAIL_FROM</code> so sign-in links can be emailed{e.email ? ' (currently set)' : ' (currently missing)'}.
        </li>
        <li>For local development only, <code className="text-ivory">AUTH_DEV_PRINT_LINKS=true</code> prints links to the server console instead.</li>
        <li>Restart the server.</li>
      </ol>
      <p className="mt-8 text-sm text-ivory-faint">See “Authentication setup” in the README.</p>
    </div>
  );
}
