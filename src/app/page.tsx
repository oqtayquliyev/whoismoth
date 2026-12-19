import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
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
import { ExploreGraph } from '@/components/human/ExploreGraph.tsx';
import { cachedGraph } from '@/lib/human/cache.ts';
import { budget } from '@/lib/human/store.ts';
import { getGlobalMarketOverview } from '@/lib/human/projectIntelligence.ts';

export const metadata: Metadata = {
  title: { absolute: 'WhoIsMoth · Global Job Market Intelligence & Multi-Role Project Teams' },
  description:
    'Explore the global job market in real time, see where your profession is heading to 2030, or map the exact roles and human capabilities your project needs.',
  alternates: { canonical: '/' },
};

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [user, real, fees, graph, liveStats] = await Promise.all([
    currentUser(),
    listTables({ sort: 'top', limit: 3 }),
    liveFees(),
    budget('home global graph', cachedGraph('market', '', '', 1), 4000),
    budget('home market overview', getGlobalMarketOverview(), 4000),
  ]);

  const [facts, traceMap] = await Promise.all([
    clientFacts(real.map((t) => t.product.owner_id)),
    real.length ? verifiedTraceForProducts(await getDb(), real.map((t) => t.product.id)) : Promise.resolve(new Map()),
  ]);
  const jobs: JobView[] = [
    ...real.map((t) => jobFromTable(t, facts.get(t.product.owner_id), Date.now(), traceMap.get(t.product.id))),
    ...DEMO_PROJECTS,
  ].slice(0, 3);
  const proHref = user ? '/tables?start=1&as=pro' : '/signup?as=pro';

  const faq: [string, string][] = [
    ['What is WhoIsMoth?', 'One project table for your entire team, powered by global profession intelligence. Map the roles your project needs, pay once, and release funds as each part is approved.'],
    ['How is it different from Upwork or Fiverr?', `Built for multi-role projects, not scattered gigs. Flat ${fees.clientPct}% client fee, pros keep ${100 - fees.proPct}%, and zero paid proposals or subscriptions.`],
    ['How do you verify real human expertise?', 'Every proposal uses project-specific Human Insight Questions and completed work is documented through TRACE—measuring reasoning, craft, and ownership.'],
    ['What if a role goes unfilled?', 'Unfilled roles are refunded automatically. Filled roles stay held until you approve the delivery.'],
  ];

  return (
    <>
      <section className="lp-market-hero" aria-label="Global Job Market interactive infographic">
        <script type="application/ld+json" dangerouslySetInnerHTML={ldScript(faqJsonLd(faq))} />
        <div className="wrap lp-market-in">
          <ExploreGraph
            initial={graph ?? null}
            start={{ kind: 'market', id: '' }}
            variant="landing"
            liveStats={liveStats ?? undefined}
          />

          <div className="lp-entry-grid" aria-label="Choose your workspace">
            <Link href="/human-jobs/roles" className="lp-entry-btn lp-entry-employee">
              <span className="lp-entry-ico">
                <ISearch size={22} />
              </span>
              <span className="lp-entry-copy">
                <b>Where is your profession heading?</b>
                <i>Explore 2030 outlook, AI exposure, human capabilities, alternative careers & open projects</i>
              </span>
              <span className="lp-entry-go" aria-hidden="true">
                <IArrowUpRight size={20} />
              </span>
            </Link>

            <Link href="/project-planner" className="lp-entry-btn lp-entry-employer">
              <span className="lp-entry-ico">
                <IBriefcase size={22} />
              </span>
              <span className="lp-entry-copy">
                <b>What kind of project do you need done?</b>
                <i>Generate a visual team blueprint, required roles, human capabilities & interactive project table</i>
              </span>
              <span className="lp-entry-go" aria-hidden="true">
                <IArrowUpRight size={20} />
              </span>
            </Link>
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
            <Link href="/project-planner" className="btn btn-lg">
              Plan a project
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
