import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
import { isRole, money } from '@/lib/roles.ts';
import { TableBrowser } from '@/components/TableBrowser.tsx';
import { HeroStory } from '@/components/HeroStory.tsx';
import { HERO_SCENARIOS } from '@/lib/people.ts';
import { hasPhoto } from '@/lib/photos.ts';
import { CompanyLogo } from '@/components/CompanyLogo.tsx';
import { TrustStrip } from '@/components/TrustStrip.tsx';
import { getProfile } from '@/lib/users.ts';
import { promotedVacancies } from '@/lib/workspace.ts';

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const profile = user ? await getProfile(user.id) : null;
  const searching = Boolean(sp.q || sp.cat || isRole(sp.role) || sp.min || sp.ends || sp.mine);
  const vacancies = searching ? [] : await promotedVacancies(8);

  return (
    <>
      {!searching ? (
        <section className="hero lh">
          <div className="wrap hero-in">
            <div className="lh-text">
              <p className="hiw-kicker">Projects, roles and the people on them</p>
              <h1 className="lh-title">A team of real people around your project.</h1>
              <p className="lead lh-lead">
                Put your project on the table and add the roles it needs, from 3 to any number. Professionals from around the world take a seat, you see who is working right now, and you pay only for
                approved work, fixed or by the hour.
              </p>
              <div className="hero-cta lh-cta">
                <Link href={user ? '/tables?start=1&as=client' : '/signup?as=client'} className="btn btn-ember btn-lg">
                  Join as Client
                </Link>
                <Link href={user ? '/tables?start=1&as=pro' : '/signup?as=pro'} className="btn btn-lg">
                  Join as Professional
                </Link>
              </div>
              <TrustStrip compact />
            </div>
            <HeroStory boxes scenarios={HERO_SCENARIOS.map((s) => ({ ...s, photos: s.seats.map((x) => hasPhoto(x.name)) }))} />
          </div>
        </section>
      ) : null}

      {vacancies.length ? (
        <section className="wrap section" aria-labelledby="vac-title" style={{ paddingBottom: 0 }}>
          <h2 id="vac-title" className="list-title" style={{ marginBottom: 10 }}>
            Open roles clients are promoting
          </h2>
          <div className="vac-grid">
            {vacancies.map((v) => (
              <Link key={v.seatId} href={`/p/${v.slug}#table`} className="vac">
                <CompanyLogo logoId={v.logoId} name={v.company || v.product} size={30} />
                <span className="vac-t">
                  <b>{v.role}</b>
                  <span>
                    {v.company ? `${v.company} · ` : ''}
                    {v.product}
                  </span>
                </span>
                <span className="vac-pay">{v.hourlyCents ? `${money(v.hourlyCents)}/h` : money(v.cents)}</span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <div className="wrap section">
        <TableBrowser sp={sp} basePath="/" userId={user?.id ?? null} myRoles={profile?.skills ?? []} heading={searching ? undefined : 'Projects on the table'} />
      </div>
    </>
  );
}
