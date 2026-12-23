import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { currentUser } from '@/lib/session.ts';
import { getAssessmentBySlug, listAssessmentAttempts } from '@/lib/human/assessments.ts';
import { hxIndex } from '@/lib/human/store.ts';
import { AssessmentRunner } from '@/components/human/AssessmentRunner.tsx';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const a = await getAssessmentBySlug(slug);
  if (!a) return { title: 'Assessment not found' };
  return {
    title: `${a.title} · Capability Assessment`,
    description: a.summary,
    alternates: { canonical: `/assessments/${a.slug}` },
  };
}

export default async function AssessmentDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [assessment, user, idx] = await Promise.all([getAssessmentBySlug(slug), currentUser(), hxIndex()]);
  if (!assessment) notFound();

  const initialHistory = user
    ? await listAssessmentAttempts({ userId: user.id, assessmentSlug: assessment.slug, limit: 10 })
    : [];

  const linkedCapabilities = assessment.capabilityIds
    .map((id) => {
      const found = idx.caps.get(id);
      return found ? { id: found.id, name: found.name } : null;
    })
    .filter((x): x is { id: string; name: string } => Boolean(x));

  // Fallback to family capabilities if exact slug aliases differ
  const fallbackCaps =
    linkedCapabilities.length >= 2
      ? linkedCapabilities
      : idx.list
          .filter((c) => c.family_id === assessment.familyId)
          .slice(0, 4)
          .map((c) => ({ id: c.id, name: c.name }));

  return (
    <main className="asmt-page">
      <div className="asmt-crumb">
        <Link href="/assessments">← All capability assessments</Link>
      </div>
      <header className="asmt-detail-head">
        <p className="hx-eyebrow">
          {assessment.methodology} · {assessment.validationStatus === 'validated' ? 'Validated instrument' : 'Experimental exercise'}
        </p>
        <h1>{assessment.title}</h1>
        <p className="asmt-page-sub">{assessment.summary}</p>
      </header>

      <AssessmentRunner
        assessment={assessment}
        initialHistory={initialHistory}
        linkedCapabilities={fallbackCaps}
      />
    </main>
  );
}
