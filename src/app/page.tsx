import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
import { HeroStory } from '@/components/HeroStory.tsx';
import { HERO_SCENARIOS } from '@/lib/people.ts';
import { hasPhoto } from '@/lib/photos.ts';
import { listTables } from '@/lib/tables.ts';
import { getDb } from '@/lib/db.ts';
import { verifiedTraceForProducts } from '@/lib/trace/store.ts';
import { clientFacts, jobFromTable, type JobView } from '@/lib/jobView.ts';
import { DEMO_PROJECTS } from '@/lib/demoProjects.ts';
import { ProjectBox } from '@/components/ProjectBox.tsx';
import { IArrowUpRight, IBriefcase, ISearch } from '@/components/Icons.tsx';
import type { Metadata } from 'next';
import { liveFees } from '@/lib/content/fees.ts';
import { ldScript } from '@/lib/content/jsonld.ts';
import { faqJsonLd } from '@/lib/seo.ts';
import { Faq } from '@/components/SeoBits.tsx';

export const metadata: Metadata = {
  title: { absolute: 'WhoIsMoth · Hire a whole team for your project, paid on approval' },
  description:
    'Put every role your project needs on one table. Evaluate real human judgment, pay once, and release money role by role on approval.',
  alternates: { canonical: '/' },
};

export const dynamic = 'force-dynamic';

export default async function Home() {
  const user = await currentUser();
  // Three projects: real ones first, topped up with clearly marked examples until there are enough.
  const real = await listTables({ sort: 'top', limit: 3 });
  const [facts, traceMap] = await Promise.all([
    clientFacts(real.map((t) => t.product.owner_id)),
    real.length ? verifiedTraceForProducts(await getDb(), real.map((t) => t.product.id)) : Promise.resolve(new Map()),
  ]);
  const jobs: JobView[] = [
    ...real.map((t) => jobFromTable(t, facts.get(t.product.owner_id), Date.now(), traceMap.get(t.product.id))),
    ...DEMO_PROJECTS,
  ].slice(0, 3);
  const clientHref = user ? '/submit' : '/signup?as=client&next=%2Fsubmit';
  const proHref = user ? '/tables?start=1&as=pro' : '/signup?as=pro';
  const fees = await liveFees();
  const faq: [string, string][] = [
    ['What is WhoIsMoth?', 'One project table for your entire team. Set a brief and budget per role, pay once, and release funds as each part is approved.'],
    ['How is it different from Upwork or Fiverr?', `Built for multi-role projects, not scattered gigs. Flat ${fees.clientPct}% client fee, pros keep ${100 - fees.proPct}%, and zero paid proposals or subscriptions.`],
    ['How do you verify real human expertise?', 'Every proposal uses project-specific Human Insight Questions and completed work is documented through TRACE—measuring reasoning, craft, and ownership.'],
    ['What if a role goes unfilled?', 'Unfilled roles are refunded automatically. Filled roles stay held until you approve the delivery.'],
  ];

  return (
    <>
      <section className="lp-hero">
        <script type="application/ld+json" dangerouslySetInnerHTML={ldScript(faqJsonLd(faq))} />
        <div className="wrap lp-hero-in">
          <div className="lp-text">
            <h1 className="lp-title">
              Hire the <em>team</em>.<br />
              <span className="lp-title-muted">Verify the craft.</span>
            </h1>
            <p className="lp-lead">
              Every role on one table. Real human judgment in every proposal. Pay once, release on approval.
            </p>
            <div className="lp-paths">
              <Link href={clientHref} className="lp-path lp-path-main">
                <IBriefcase size={19} />
                <span>
                  <b>Publish a project</b>
                  <i>free · every role in one place</i>
                </span>
                <IArrowUpRight size={17} />
              </Link>
              <Link href={proHref} className="lp-path">
                <ISearch size={19} />
                <span>
                  <b>Find a project</b>
                  <i>apply free · keep {100 - fees.proPct}%</i>
                </span>
                <IArrowUpRight size={17} />
              </Link>
            </div>
            <ul className="lp-points">
              <li>
                <b>One table</b>
                <span>Designers, engineers, writers, and strategists aligned on one brief.</span>
              </li>
              <li>
                <b>Human proof</b>
                <span>Project-specific questions replace generic cover letters.</span>
              </li>
              <li>
                <b>Paid on approval</b>
                <span>Held safely and released role by role. Unfilled seats refund.</span>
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
            Open projects
          </h2>
          <Link href="/tables" className="lp-more">
            See all
          </Link>
        </div>
        <div className="pb-grid">
          {jobs.map((j) => (
            <ProjectBox key={j.id} job={j} applyHref={j.example ? proHref : undefined} />
          ))}
        </div>
      </section>

      <section className="wrap lp-section" aria-labelledby="fq-title">
        <h2 id="fq-title" className="lp-h2">
          Questions, <span className="lp-title-muted">answered.</span>
        </h2>
        <Faq items={faq} />
      </section>

      <section className="wrap lp-section">
        <div className="lp-seat">
          <div>
            <h2 className="lp-h2">Ready to work with real judgment?</h2>
            <p>Apply free with your thinking, own your role, and get paid on approval.</p>
          </div>
          <div className="lp-seat-cta">
            <Link href="/tables" className="btn btn-ink btn-lg">
              Find a project
            </Link>
            <Link href="/submit" className="btn btn-lg">
              Publish a project
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
