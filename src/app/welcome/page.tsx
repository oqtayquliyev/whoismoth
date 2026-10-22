import type { Metadata } from 'next';
import { requireUser, safeNext } from '@/lib/session.ts';
import { getProfile } from '@/lib/users.ts';
import { MAIN_ROLES } from '@/lib/roles.ts';
import { welcomeAction, chooseAction } from '@/app/actions/onboarding.ts';
import { RolePicker } from '@/components/RolePicker.tsx';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { BriefcaseIcon, RoleIcon } from '@/components/RoleIcon.tsx';

export const metadata: Metadata = { title: 'Welcome', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function Welcome({ searchParams }: { searchParams: Promise<{ next?: string; as?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const user = await requireUser('/welcome');
  const invited = next.startsWith('/i/');
  // Someone arriving from an invite link is a contributor by definition.
  const contributor = sp.as === 'contributor' || invited;

  if (!contributor) {
    return (
      <div className="wrap wrap-narrow section">
        <h1 className="h1" style={{ fontSize: 'clamp(1.9rem, 5vw, 2.6rem)' }}>
          How will you use WhoIsMoth?
        </h1>
        <p className="lead" style={{ marginTop: 10 }}>
          Pick one. You can do the other any time later.
        </p>
        <form action={chooseAction} className="choice-grid" style={{ marginTop: 24 }}>
          <input type="hidden" name="next" value={next} />
          <button className="choice" type="submit" name="as" value="client">
            <span className="choice-ic"><BriefcaseIcon /></span>
            <b>I am a client</b>
            <span>I want to optimize or build my product, and get honest takes from people with the right skills.</span>
            <i>Next: roles you need, budget, product</i>
          </button>
          <button className="choice" type="submit" name="as" value="contributor">
            <span className="choice-ic"><RoleIcon role="designer" size={28} /></span>
            <b>I am a contributor</b>
            <span>I want to sit at tables with my skills (design, development, security, strategy and more) and get paid for approved takes.</span>
            <i>Next: pick your roles</i>
          </button>
        </form>
      </div>
    );
  }

  const profile = await getProfile(user.id);
  return (
    <div className="wrap wrap-narrow section">
      <h1 className="h1" style={{ fontSize: 'clamp(1.9rem, 5vw, 2.6rem)' }}>
        What roles do you contribute as?
      </h1>
      <p className="lead" style={{ marginTop: 10 }}>
        We use them to suggest tables that need you, and creators see them on your profile. You can change this any time.
      </p>
      {invited ? <p className="notice small" style={{ marginTop: 14 }}>After this you continue to the table you were invited to.</p> : null}
      <ActionForm action={welcomeAction} className="stack">
        <input type="hidden" name="next" value={next} />
        <div style={{ marginTop: 22 }}>
          <RolePicker main={MAIN_ROLES} initial={profile?.skills ?? []} />
        </div>
        <div className="row row-wrap" style={{ marginTop: 24, ['--gap' as string]: '12px' }}>
          <SubmitButton className="btn btn-ember btn-lg" pendingText="Saving…" name="intent" value="save">
            Continue
          </SubmitButton>
          <SubmitButton className="btn btn-ghost" name="intent" value="skip">
            Skip for now
          </SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
