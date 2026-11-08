// The two ways in, shown on sign-up and sign-in. The choice travels with the sign-in (in `next`) and opens the
// welcome popup with that side already selected. People can switch later in Settings.
import Link from 'next/link';

export function IntentChoice({ base, as, next }: { base: '/signup' | '/login'; as: '' | 'pro' | 'client'; next: string }) {
  const href = (side: 'pro' | 'client') => `${base}?as=${side}${next && !next.startsWith('/tables?start=1') && next !== '/' ? `&next=${encodeURIComponent(next)}` : ''}`;
  return (
    <div className="ic" role="radiogroup" aria-label="What brings you here?">
      <Link href={href('pro')} role="radio" aria-checked={as === 'pro'} className={`ic-opt${as === 'pro' ? ' on' : ''}`} scroll={false}>
        <b>I’m looking for a project</b>
        <span>Offer your profession and get paid for approved work.</span>
      </Link>
      <Link href={href('client')} role="radio" aria-checked={as === 'client'} className={`ic-opt${as === 'client' ? ' on' : ''}`} scroll={false}>
        <b>I need human professionals</b>
        <span>Put a project on the table and build a team.</span>
      </Link>
      <p className="ic-note">You can switch between the two later in Settings.</p>
    </div>
  );
}

/** Where to go after authenticating when the person picked a side and gave no other destination. */
export function nextForSide(as: string, next: string): string {
  if ((as === 'pro' || as === 'client') && (next === '/' || next.startsWith('/tables?start=1'))) return `/tables?start=1&as=${as}`;
  return next;
}
