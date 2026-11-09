import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
import { HeroStory } from '@/components/HeroStory.tsx';
import { HERO_SCENARIOS } from '@/lib/people.ts';
import { hasPhoto } from '@/lib/photos.ts';
import { listTables } from '@/lib/tables.ts';
import { clientFacts, jobFromTable, type JobView } from '@/lib/jobView.ts';
import { DEMO_PROJECTS } from '@/lib/demoProjects.ts';
import { ProjectBox } from '@/components/ProjectBox.tsx';
import { IArrowUpRight, IBriefcase, ISearch } from '@/components/Icons.tsx';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await currentUser();
  // Three projects: real ones first, topped up with clearly marked examples until there are enough.
  const real = await listTables({ sort: 'top', limit: 3 });
  const facts = await clientFacts(real.map((t) => t.product.owner_id));
  const jobs: JobView[] = [...real.map((t) => jobFromTable(t, facts.get(t.product.owner_id))), ...DEMO_PROJECTS].slice(0, 3);
  const clientHref = user ? '/tables?start=1&as=client' : '/signup?as=client';
  const proHref = user ? '/tables?start=1&as=pro' : '/signup?as=pro';

  return (
    <>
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
            </div>
            <ul className="lp-points">
              <li>
                <b>Roles, not one freelancer</b>
                <span>Designer, developer, tester, writer… each with its own brief.</span>
              </li>
              <li>
                <b>A budget per role</b>
                <span>Fixed or hourly. You see who is working right now.</span>
              </li>
              <li>
                <b>Paid on approval</b>
                <span>Money is held, then released role by role.</span>
              </li>
            </ul>
          </div>
          <div className="lp-art">
            <HeroStory scenarios={HERO_SCENARIOS.map((s) => ({ ...s, photos: s.seats.map((x) => hasPhoto(x.name)) }))} />
          </div>
        </div>
      </section>

      <section className="wrap lp-section" aria-labelledby="pj-title">
        <div className="lp-section-head">
          <h2 id="pj-title" className="lp-h2">
            Projects on the table
          </h2>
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

      <section className="wrap lp-section">
        <div className="lp-seat">
          <div>
            <h2 className="lp-h2">There is a seat for your skills.</h2>
            <p>Find a project that needs your role, take the seat, deliver your part and get paid when it is approved.</p>
          </div>
          <div className="lp-seat-cta">
            <Link href="/tables" className="btn btn-ink btn-lg">
              Find a project and start earning
            </Link>
            <Link href="/submit" className="btn btn-lg">
              Publish your own project
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
