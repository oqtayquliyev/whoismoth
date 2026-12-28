import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getDb } from '@/lib/db.ts';
import { COMPONENT_FAMILY_COUNTS, getManagedComponentLibrary } from '@/lib/commerce/componentLibrary.ts';
import { ComponentEngineAdmin } from '@/components/admin/ComponentEngineAdmin.tsx';

export const dynamic = 'force-dynamic';

export default async function AdminComponentsPage() {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return (
      <div className="wm-container" style={{ padding: '72px 24px', textAlign: 'center', maxWidth: 480 }}>
        <h1 className="wm-serif" style={{ fontSize: '2rem', color: 'var(--wm-navy)', marginBottom: 10 }}>
          Admin access required
        </h1>
        <p style={{ fontSize: '0.9rem', color: 'var(--wm-muted)', marginBottom: 20 }}>
          The Design Component Engine is hidden from public visitors and restricted to administrators.
        </p>
        <Link href="/login?next=/admin/components" className="wm-btn wm-btn-primary">
          <span>Log in</span>
        </Link>
      </div>
    );
  }

  const db = await getDb();
  const items = await getManagedComponentLibrary(db, { family: 'all' });
  const totalCount = Object.values(COMPONENT_FAMILY_COUNTS).reduce((a, b) => a + b, 0);

  return (
    <ComponentEngineAdmin
      initialItems={items}
      counts={COMPONENT_FAMILY_COUNTS}
      totalCount={totalCount}
    />
  );
}
