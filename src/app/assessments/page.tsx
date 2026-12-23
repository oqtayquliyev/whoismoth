import type { Metadata } from 'next';
import Link from 'next/link';
import { currentUser } from '@/lib/session.ts';
import { listAssessmentAttempts, listAssessments } from '@/lib/human/assessments.ts';
import { AssessmentsCatalog } from '@/components/human/AssessmentsCatalog.tsx';

export const metadata: Metadata = {
  title: 'Capability Assessments & Behavioral Lab',
  description:
    'Measure and develop human capabilities through situational judgment tests, cognitive flexibility tasks, trust games, and realistic consequence simulations.',
  alternates: { canonical: '/assessments' },
};

export const dynamic = 'force-dynamic';

export default async function AssessmentsPage() {
  const [user, assessments] = await Promise.all([currentUser(), listAssessments()]);
  const attempts = user ? await listAssessmentAttempts({ userId: user.id, limit: 30 }) : [];

  return (
    <main className="asmt-page">
      <header className="asmt-page-head">
        <div>
          <p className="hx-eyebrow">Human Capability Measurement Lab</p>
          <h1>Measure what actually holds up under pressure.</h1>
          <p className="asmt-page-sub">
            Interactive situational judgment tests, cognitive flexibility tasks, trust games, and crisis simulations.
            No personality labels—only observable behavioral choices, calibrated feedback, and concrete development drills.
          </p>
        </div>
        <div className="asmt-page-links">
          <Link href="/human-jobs/capabilities" className="btn btn-sm">
            Explore capability index
          </Link>
          <Link href="/project-planner" className="btn btn-sm btn-orange">
            Map team capabilities →
          </Link>
        </div>
      </header>

      <div className="asmt-evidence-bar">
        <div>
          <strong>Self-reported</strong>
          <span>Useful for reflection, prone to bias. Never used alone for scoring here.</span>
        </div>
        <div>
          <strong>Observed performance</strong>
          <span>Measured live through structured trade-offs, rule shifts, and consequence simulations.</span>
        </div>
        <div>
          <strong>Externally validated</strong>
          <span>Verified inside real projects via TRACE human contribution evidence &amp; peer review.</span>
        </div>
      </div>

      <AssessmentsCatalog assessments={assessments} initialAttempts={attempts} />
    </main>
  );
}
