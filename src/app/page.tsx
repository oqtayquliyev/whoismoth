import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
import { isRole, money } from '@/lib/roles.ts';
import { TableBrowser } from '@/components/TableBrowser.tsx';
import { HeroStory } from '@/components/HeroStory.tsx';
import { HERO_SCENARIOS } from '@/lib/people.ts';
import { hasPhoto } from '@/lib/photos.ts';
<<<<<<< HEAD
import { listTables } from '@/lib/tables.ts';
import { clientFacts, jobFromTable, type JobView } from '@/lib/jobView.ts';
import { DEMO_PROJECTS } from '@/lib/demoProjects.ts';
import { ProjectBox } from '@/components/ProjectBox.tsx';
import { IArrowUpRight, IBriefcase, ISearch } from '@/components/Icons.tsx';
=======
import { CompanyLogo } from '@/components/CompanyLogo.tsx';
import { TrustStrip } from '@/components/TrustStrip.tsx';
import { getProfile } from '@/lib/users.ts';
import { promotedVacancies } from '@/lib/workspace.ts';
>>>>>>> parent of 5981b62 (redesign layout)

export const dynamic = 'force-dynamic';

export default async function Home({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const user = await currentUser();
  const profile = user ? await getProfile(user.id) : null;
  const searching = Boolean(sp.q || sp.cat || isRole(sp.role) || sp.min || sp.ends || sp.mine);
  const vacancies = searching ? [] : await promotedVacancies(8);

  return (
    <>
<<<<<<< HEAD
      <section className="lp-hero">
        <div className="wrap lp-hero-in">
          <div className="lp-text">
            <h1 className="lp-title">
              Build the <em>team</em> your project needs.
            </h1>
            <p className="lp-lead">Publish a project, add every role it needs and set a budget for each. Professionals take a seat and are paid when you approve their part.</p>
            <div className="lp-paths">
              <Link href={clientHref} className="lp-path lp-path-main">
                <IBriefcase size={20} />
                <span>
                  <b>Publish a project</b>
                  <i>and build your team</i>
                </span>
                <IArrowUpRight size={18} />
              </Link>
              <Link href={proHref} className="lp-path">
                <ISearch size={20} />
                <span>
                  <b>Find a project</b>
                  <i>and start earning</i>
                </span>
                <IArrowUpRight size={18} />
              </Link>
=======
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
>>>>>>> parent of 5981b62 (redesign layout)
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
<<<<<<< HEAD
          <Link href="/tables" className="lp-more">
            See all projects
          </Link>
        </div>
        <div className="pb-grid">
          {jobs.map((j) => (
            <ProjectBox key={j.id} job={j} applyHref={j.example ? proHref : undefined} />
          ))}
        </div>
      </section>
=======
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
>>>>>>> parent of 5981b62 (redesign layout)

      <div className="wrap section">
        <TableBrowser sp={sp} basePath="/" userId={user?.id ?? null} myRoles={profile?.skills ?? []} heading={searching ? undefined : 'Projects on the table'} />
      </div>
    </>
  );
}
