import Link from 'next/link';
import { hasPhoto } from '@/lib/photos.ts';
import { currentUser } from '@/lib/session.ts';
import { isRole } from '@/lib/roles.ts';
import { HERO_SCENARIOS } from '@/lib/people.ts';
import { Sidebar } from '@/components/Sidebar.tsx';
import { HeroStory } from '@/components/HeroStory.tsx';
import { TableBrowser } from '@/components/TableBrowser.tsx';
import { IconCity } from '@/components/ui.tsx';
import { getProfile } from '@/lib/users.ts';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const profile = user ? await getProfile(user.id) : null;
  const searching = Boolean(sp.q || sp.cat || isRole(sp.role) || sp.min || sp.ends || sp.mine);

  return (
    <>
      {!searching ? (
        <section className="hero">
          <div className="wrap hero-in">
            <div>
              <h1 className="h1">Put your product on the table.</h1>
              <p className="hero-sub">Set your budget. 3 to 5 specialists, worldwide, work it in order.</p>
              <p className="lead" style={{ marginTop: 14 }}>
                Add your product and build a small team: someone to plan, write, design, build and test it, and a real user to finish. The bottle points at who
                starts, and every person is paid the share you set once you approve their take.
              </p>
              <div className="hero-cta">
                <Link href="/submit" className="btn btn-ember btn-lg">
                  Put a product on the table
                </Link>
                <Link href="/tables" className="btn btn-lg">
                  + Sit at a table
                </Link>
                <Link href="/city" className="btn btn-lg btn-city">
                  <IconCity size={20} /> Open in 3D city
                </Link>
              </div>
              <p className="small muted" style={{ marginTop: 10 }}>
                Two ways in: publish a project from $25, or offer yourself as a professional at someone else’s table.{' '}
                <Link className="link" href="/pros">
                  Browse professionals
                </Link>
              </p>
            </div>
            <HeroStory scenarios={HERO_SCENARIOS.map((s) => ({ ...s, photos: s.seats.map((x) => hasPhoto(x.name)) }))} />
          </div>
        </section>
      ) : null}

      <div className="wrap section grid-main">
        <TableBrowser sp={sp} basePath="/" userId={user?.id ?? null} myRoles={profile?.skills ?? []} />
        <Sidebar />
      </div>
    </>
  );
}
