import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getDb } from '@/lib/db.ts';
import { listRecentResearchRuns, listResearchSourceStates } from '@/lib/commerce/researchEngine.ts';
import { ResearchEngineAdmin } from '@/components/admin/ResearchEngineAdmin.tsx';

export const dynamic = 'force-dynamic';

export default async function AdminResearchPage() {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return (
      <div className="wm-container" style={{ padding: '72px 24px', textAlign: 'center', maxWidth: 480 }}>
        <h1 className="wm-serif" style={{ fontSize: '2rem', color: 'var(--wm-navy)', marginBottom: 10 }}>
          Admin access required
        </h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--wm-muted)', marginBottom: 20 }}>
          The Research Engine is an internal system restricted to administrators.
        </p>
        <Link href="/login?next=/admin/research" className="wm-btn wm-btn-primary">
          <span>Log in</span>
        </Link>
      </div>
    );
  }

  const db = await getDb();
  const [sources, runs] = await Promise.all([
    listResearchSourceStates(db),
    listRecentResearchRuns(db, 30),
  ]);

  return <ResearchEngineAdmin initialSources={sources} initialRuns={runs} />;
}
