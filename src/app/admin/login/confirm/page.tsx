// The emailed link lands here. Signing in requires pressing the button (a POST),
// so mail scanners that prefetch links cannot use up the one-time token.
import { MothCompanion } from '@/components/Moth.tsx';

export const dynamic = 'force-dynamic';

export default async function ConfirmPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  const valid = typeof token === 'string' && /^[A-Za-z0-9_-]{30,64}$/.test(token);
  return (
    <div className="mx-auto max-w-md px-5 py-20">
      <MothCompanion size={56} still />
      <h1 className="display mt-6 text-3xl">Finish signing in</h1>
      {valid ? (
        <form action="/api/auth/callback" method="post" className="mt-8">
          <input type="hidden" name="token" value={token} />
          <button className="btn-primary w-full">Sign in to the admin dashboard</button>
          <p className="mt-3 text-sm text-ivory-faint">The link works once and expires 15 minutes after it was sent.</p>
        </form>
      ) : (
        <p className="mt-4 text-ivory-muted">This sign-in link is incomplete. Request a new one from the sign-in page.</p>
      )}
    </div>
  );
}
