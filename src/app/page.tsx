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
import { SkillChips } from '@/components/human/SkillChips.tsx';
import { capLabel, hxIndex } from '@/lib/human/store.ts';

// What different professionals contribute to one project. Wording adapts to the profession; capabilities link to their pages.
const CONTRIBUTIONS = [
  { role: 'Researcher', text: 'Identifies weak assumptions, evaluates evidence, and brings context to important decisions.', caps: ['challenging-assumptions', 'evaluating-source-credibility'] },
  { role: 'Designer', text: 'Understands user needs, challenges visual assumptions, and turns complex requirements into clear experiences.', caps: ['understanding-unmet-user-needs', 'aesthetic-judgment'] },
  { role: 'Developer', text: 'Evaluates architecture, security, integration and how the system behaves in the real world.', caps: ['making-architecture-tradeoffs', 'taking-responsibility-for-system-reliability'] },
  { role: 'Project manager', text: 'Coordinates people, resolves conflicts, manages uncertainty, and takes responsibility for delivery.', caps: ['coordinating-multidisciplinary-teams', 'conflict-resolution'] },
];

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await currentUser();
  await hxIndex();
  // Three projects: real ones first, topped up with clearly marked examples until there are enough.
  const real = await listTables({ sort: 'top', limit: 3 });
  const facts = await clientFacts(real.map((t) => t.product.owner_id));
  const jobs: JobView[] = [...real.map((t) => jobFromTable(t, facts.get(t.product.owner_id))), ...DEMO_PROJECTS].slice(0, 3);
  const clientHref = user ? '/submit' : '/signup?as=client&next=%2Fsubmit';
  const proHref = user ? '/tables?start=1&as=pro' : '/signup?as=pro';

  return (
    <>
      <section className="lp-hero">
        <div className="wrap lp-hero-in">
          <div className="lp-text">
            <h1 className="lp-title">
              Build the <em>team</em> your project deserves.
            </h1>
            <p className="lp-lead">Bring different professionals together. Every person contributes their expertise, challenges assumptions, and helps make the final result better.</p>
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
                <b>Different expertise, one project</b>
                <span>A researcher, a designer, a developer, a reviewer: each sees what the others miss.</span>
              </li>
              <li>
                <b>Each person owns their part</b>
                <span>Every role has its own brief, budget and the human skills it needs.</span>
              </li>
              <li>
                <b>You approve every contribution</b>
                <span>Money is held, then released role by role when the work is right.</span>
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

      <section className="wrap lp-section" aria-labelledby="hv-title">
        <div className="lp-section-head">
          <h2 id="hv-title" className="lp-h2">
            One project. Different expertise. Better decisions.
          </h2>
          <Link href="/human-jobs" className="lp-more">
            Explore human capabilities
          </Link>
        </div>
        <p className="lp-hv-lead">AI can help produce the work. People bring the judgment, experience, collaboration and responsibility that make the work worth trusting.</p>
        <ul className="lp-hv">
          {CONTRIBUTIONS.map((c) => (
            <li key={c.role}>
              <b>{c.role}</b>
              <p>{c.text}</p>
              <SkillChips skills={c.caps.map((id) => ({ id, name: capLabel(id) }))} size="xs" />
            </li>
          ))}
        </ul>
      </section>

      <section className="wrap lp-section">
        <div className="lp-seat">
          <div>
            <h2 className="lp-h2">There is a seat for your expertise.</h2>
            <p>Find a project that needs your role and your judgment. Own your part, work alongside other professionals, and get paid when it is approved.</p>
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
