import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
import { getProfile } from '@/lib/users.ts';
import { proGaps, isPro } from '@/lib/pros.ts';
import { TableBrowser } from '@/components/TableBrowser.tsx';
import { Sidebar } from '@/components/Sidebar.tsx';
import { IntentModal } from '@/components/IntentModal.tsx';
import { specializationTitles } from '@/lib/humanJobs.ts';

export const metadata: Metadata = { title: 'Tables' };
export const dynamic = 'force-dynamic';

/** Every open table. New accounts land here first; a popup asks whether they publish or work. */
export default async function TablesPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const profile = user ? await getProfile(user.id) : null;
  const undecided = Boolean(profile && profile.account_type === '' && !profile.skills.length);
  const pro = profile ? isPro(profile) : false;
  const gaps = profile && pro ? proGaps(profile) : [];
  return (
    <>
      <section className="tables-head">
        <div className="wrap">
          <h1 className="h1" style={{ fontSize: 'clamp(1.9rem, 4.6vw, 2.7rem)' }}>
            Tables
          </h1>
          <p className="lead" style={{ marginTop: 8 }}>
            Every table is one product and the 3 to 5 professionals it needs, with what each seat pays. Take an open seat, or put your own product on the table.
          </p>
          <div className="row row-wrap" style={{ ['--gap' as string]: '10px', marginTop: 16 }}>
            <Link className="btn btn-ember" href="/submit">
              Publish a project
            </Link>
            <Link className="btn" href="/spin">
              Spin for a seat
            </Link>
            <Link className="btn btn-ghost" href="/pros">
              Browse professionals
            </Link>
          </div>
          {pro && gaps.length ? (
            <p className="notice notice-ember small" style={{ marginTop: 16 }}>
              Before your first seat, add your {gaps.join(', ')}. <Link className="link" href="/pro/setup?next=%2Ftables">Finish your profile</Link> (2 minutes).
            </p>
          ) : null}
        </div>
      </section>
      <div className="wrap section grid-main">
        <TableBrowser sp={sp} basePath="/tables" userId={user?.id ?? null} myRoles={profile?.skills ?? []} />
        <Sidebar />
      </div>
      {undecided && profile ? <IntentModal name={profile.name} initialSide={sp.as === 'pro' || sp.as === 'client' ? sp.as : undefined} specs={specializationTitles().map((x) => x.title)} /> : null}
    </>
  );
}
