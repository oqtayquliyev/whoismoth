import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getAdminPlatformOverview } from '@/lib/commerce/store.ts';
import { formatMoney } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const user = await currentUser().catch(() => null);
  if (!(await isAdmin(user))) {
    return (
      <div className="wm-container" style={{ padding: '72px 24px', textAlign: 'center', maxWidth: 480 }}>
        <h1 className="wm-serif" style={{ fontSize: '2.1rem', color: 'var(--wm-navy)', marginBottom: 10 }}>
          Admin access required
        </h1>
        <p style={{ fontSize: '0.92rem', color: 'var(--wm-muted)', marginBottom: 22 }}>
          Sign in with an administrator account to inspect platform health and generated stores.
        </p>
        <Link href="/login?next=/admin" className="wm-btn wm-btn-primary">
          <span>Log in</span>
          <span className="wm-btn-arrow">→</span>
        </Link>
      </div>
    );
  }

  const stats = await getAdminPlatformOverview();

  return (
    <div className="wm-container" style={{ padding: '44px clamp(18px, 4vw, 36px) 84px' }}>
      <div style={{ marginBottom: 28 }}>
        <div className="wm-eyebrow">Super-Admin</div>
        <h1 className="wm-serif" style={{ fontSize: '2.4rem', color: 'var(--wm-navy)', margin: 0 }}>
          Platform overview
        </h1>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12, marginBottom: 28 }}>
        {[
          ['Accounts', stats.totalUsers],
          ['Generated stores', stats.totalStores],
          ['Published live', stats.publishedStores],
          ['Orders (incl. Demo)', stats.totalOrders],
          ['Order volume', formatMoney(stats.totalOrderVolumeCents)],
          ['Failed build jobs', stats.failedJobs],
        ].map(([label, val]) => (
          <div key={String(label)} className="wm-card">
            <div style={{ fontSize: '0.76rem', color: 'var(--wm-muted)' }}>{label}</div>
            <div className="wm-mono" style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--wm-navy)', marginTop: 4 }}>
              {val}
            </div>
          </div>
        ))}
      </div>

      <div className="wm-table-wrap">
        <table className="wm-table">
          <thead>
            <tr>
              <th>Brand</th>
              <th>City</th>
              <th>Direction</th>
              <th>Generator</th>
              <th>Status</th>
              <th>Preview</th>
            </tr>
          </thead>
          <tbody>
            {stats.recentStores.length === 0 ? (
              <tr>
                <td colSpan={6} style={{ textAlign: 'center', color: 'var(--wm-muted)', padding: 28 }}>
                  No generated stores yet.
                </td>
              </tr>
            ) : (
              stats.recentStores.map((s) => (
                <tr key={String(s.id)}>
                  <td style={{ fontWeight: 600 }}>{String(s.brand_name)}</td>
                  <td>{String(s.market_city)}</td>
                  <td style={{ textTransform: 'capitalize' }}>{String(s.active_direction)}</td>
                  <td><span className="wm-tag">{String(s.ai_provider)}</span></td>
                  <td><span className={`wm-tag ${s.status === 'published' ? 'wm-tag-ok' : 'wm-tag-warn'}`}>{String(s.status)}</span></td>
                  <td><Link href={`/s/${String(s.slug)}`} target="_blank" style={{ color: 'var(--wm-blue)', fontWeight: 600 }}>Open ↗</Link></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
