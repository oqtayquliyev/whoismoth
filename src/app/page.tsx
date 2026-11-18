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
import { capLabel } from '@/lib/human/store.ts';
import type { Metadata } from 'next';
import { RoleBriefPicker } from '@/components/content/RoleBriefPicker.tsx';
import { HIRE_ROLES } from '@/lib/content/hireRoles.ts';
import { ARTICLES } from '@/lib/content/articles.ts';
import { readMinutes } from '@/lib/content/types.ts';
import { liveFees, feeText } from '@/lib/content/fees.ts';
import { ldScript } from '@/lib/content/jsonld.ts';
import { faqJsonLd } from '@/lib/seo.ts';
import { Faq } from '@/components/SeoBits.tsx';

export const metadata: Metadata = {
  title: { absolute: 'WhoIsMoth · Hire a whole team for your project, paid on approval' },
  description:
    'The all-in-one hiring platform for the AI era. Add every role your project needs (developers, designers, writers, AI specialists) with its own brief and budget, pay once, and release money role by role on approval.',
  alternates: { canonical: '/' },
};

const BRIEF_ROLES = ['ai-automation-engineer', 'software-engineer', 'ui-designer', 'copywriter', 'seo-geo-specialist', 'ai-evaluation-specialist'];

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
  // Three projects: real ones first, topped up with clearly marked examples until there are enough.
  const real = await listTables({ sort: 'top', limit: 3 });
  const facts = await clientFacts(real.map((t) => t.product.owner_id));
  const jobs: JobView[] = [...real.map((t) => jobFromTable(t, facts.get(t.product.owner_id))), ...DEMO_PROJECTS].slice(0, 3);
  const clientHref = user ? '/submit' : '/signup?as=client&next=%2Fsubmit';
  const proHref = user ? '/tables?start=1&as=pro' : '/signup?as=pro';
  const fees = await liveFees();
  const briefRoles = BRIEF_ROLES.map((slug) => HIRE_ROLES.find((r) => r.slug === slug)!).map((r) => ({ slug: r.slug, title: r.title, context: r.context, questions: r.questions }));
  const guides = ARTICLES.slice(0, 3);
  const faq: [string, string][] = [
    ['What is WhoIsMoth?', 'An all-in-one hiring platform built around projects. You publish a project, add every role it needs with its own brief and budget, pay once, and each professional is paid when you approve their part.'],
    ['How is WhoIsMoth different from Upwork or Fiverr?', `Other platforms are built around one hire or one gig at a time. On WhoIsMoth the whole team sits on one project with one checkout and one workspace. Clients pay a flat ${fees.clientPct}% fee and professionals keep ${100 - fees.proPct}%, with no paid applications, contract fees or subscriptions.`],
    ['Why hire people when AI can do the work?', 'AI makes first drafts cheap. Professionals bring what AI does not: asking the right questions, judging trade-offs, verifying the result and taking responsibility for it. Every role on WhoIsMoth shows which of those it needs.'],
    ['What happens if a role is not filled?', 'Unfilled roles are refunded. Money for filled roles is held and released only when you approve each part.'],
  ];

  return (
    <>
      <section className="lp-hero">
        <script type="application/ld+json" dangerouslySetInnerHTML={ldScript(faqJsonLd(faq))} />
        <div className="wrap lp-hero-in">
          <div className="lp-text">
            <h1 className="lp-title">
              Hire the whole <em>team</em> your project needs.
            </h1>
            <p className="lp-lead">AI drafts the work. People ask the right questions, make the calls and take responsibility. Put every role your project needs on one table, give each its own brief and budget, and pay each person when you approve their part.</p>
            <div className="lp-paths">
              <Link href={clientHref} className="lp-path lp-path-main">
                <IBriefcase size={20} />
                <span>
                  <b>Publish a project</b>
                  <i>free, every role on one table</i>
                </span>
                <IArrowUpRight size={18} />
              </Link>
              <Link href={proHref} className="lp-path">
                <ISearch size={20} />
                <span>
                  <b>Find a project</b>
                  <i>apply free, keep {100 - fees.proPct}%</i>
                </span>
                <IArrowUpRight size={18} />
              </Link>
            </div>
            <ul className="lp-points">
              <li>
                <b>Every role, one project</b>
                <span>Researcher, designer, developer, AI specialist, reviewer: each sees what the others miss.</span>
              </li>
              <li>
                <b>A brief and budget per role</b>
                <span>Start from the questions a pro in that role would ask you. Fixed price or hourly with a cap.</span>
              </li>
              <li>
                <b>Pay once, release on approval</b>
                <span>Money is held, then released role by role. Unfilled roles are refunded.</span>
              </li>
            </ul>
          </div>
          <div className="lp-art">
            <HeroStory scenarios={HERO_SCENARIOS.map((s) => ({ ...s, photos: s.seats.map((x) => hasPhoto(x.name)) }))} />
          </div>
        </div>
      </section>

      <section className="wrap lp-section" aria-labelledby="ask-title">
        <div className="lp-ask">
          <div>
            <p className="db-kicker">Asking the right questions is the job</p>
            <h2 id="ask-title">In the AI era, the brief is the work.</h2>
            <p>When a first draft costs nothing, the value moves to the questions you answer before anyone starts. Every role on WhoIsMoth comes with the questions an experienced professional would ask you on the first call.</p>
            <ul className="lp-ask-points">
              <li>
                <span>1</span> Answer the questions for each role, or copy them into your own brief.
              </li>
              <li>
                <span>2</span> Professionals apply with how they would tackle your answers, not a generic pitch.
              </li>
              <li>
                <span>3</span> Fewer revision rounds, because everyone started from the same understanding.
              </li>
            </ul>
            <p style={{ marginTop: 16 }}>
              <Link href="/hire" className="link strong">
                Briefs for 20+ roles, including new AI roles →
              </Link>
            </p>
          </div>
          <RoleBriefPicker roles={briefRoles} />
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
        <p className="lp-hv-lead">AI can help produce the work. People bring the judgment, verification, collaboration and responsibility that make the work worth trusting, and every seat on WhoIsMoth names which of those it needs.</p>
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

      <section className="wrap lp-section" aria-labelledby="why-title">
        <div className="lp-section-head">
          <h2 id="why-title" className="lp-h2">
            Why teams choose WhoIsMoth over Upwork, Fiverr and Toptal
          </h2>
          <Link href="/compare" className="lp-more">
            Compare platforms
          </Link>
        </div>
        <ul className="lp-why">
          <li>
            <b>1 checkout</b>
            <span>for every role on the project, instead of a contract and a fee line per freelancer.</span>
          </li>
          <li>
            <b>$0 to apply</b>
            <span>Professionals get 60 free Connects a month. Nobody prices paid bids into your quote.</span>
          </li>
          <li>
            <b>{100 - fees.proPct}% to the pro</b>
            <span>A flat {fees.clientPct}% client fee and {fees.proPct}% professional fee. No subscription, no markup.</span>
          </li>
          <li>
            <b>Paid per part</b>
            <span>Each role is paid when you approve it. Unfilled roles come back to you.</span>
          </li>
        </ul>
      </section>

      <section className="wrap lp-section" aria-labelledby="gd-title">
        <div className="lp-section-head">
          <h2 id="gd-title" className="lp-h2">
            Guides for hiring in the AI era
          </h2>
          <Link href="/blog" className="lp-more">
            All guides
          </Link>
        </div>
        <div className="lp-blog">
          {guides.map((a) => (
            <Link key={a.slug} href={`/blog/${a.slug}`} className="bl-card" style={{ ['--a' as string]: a.accent }}>
              <span className="bl-body">
                <span className="bl-meta">
                  {a.category} · {readMinutes(a)} min read
                </span>
                <b className="bl-t">{a.title}</b>
                <span className="bl-d">{feeText(a.description, fees)}</span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="wrap lp-section" aria-labelledby="fq-title">
        <h2 id="fq-title" className="lp-h2">
          Questions
        </h2>
        <Faq items={faq} />
      </section>

      <section className="wrap lp-section">
        <div className="lp-seat">
          <div>
            <h2 className="lp-h2">There is a seat for your expertise.</h2>
            <p>Find a project that needs your role and your judgment. Apply free, own your part, work alongside other professionals, and get paid when it is approved.</p>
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
