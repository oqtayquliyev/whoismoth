import Link from 'next/link';
import { currentUser, isAdmin } from '@/lib/session.ts';
import { getAdminPlatformOverview } from '@/lib/commerce/store.ts';
import { formatMoney } from '@/lib/commerce/types.ts';
import { GLOBAL_OPPORTUNITIES } from '@/lib/commerce/opportunitiesData.ts';
import { getExternalIntelSources, ensureIntelTables } from '@/lib/commerce/intelSchema.ts';
import { INDUSTRY_CATALOG } from '@/lib/commerce/catalog.ts';
import { getAllSourceAdapters } from '@/lib/commerce/sourceAdapters.ts';
import { BRAND_TAXONOMY } from '@/lib/commerce/brandEngine.ts';
import { getDb } from '@/lib/db.ts';
import { getDatabaseInventoryCounts } from '@/lib/commerce/globalTaxonomy.ts';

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
  const sources = getExternalIntelSources();
  const adapters = getAllSourceAdapters();
  const liveAdaptersConnected = adapters.filter((a) => a.accessType !== 'manual_import' && a.connected).length;
  let fetcherStats = { savedListings: 0, cachedQueries: 0, importsTotal: 0, restrictedImages: 0, brandKits: 0 };
  let dbInventory: Awaited<ReturnType<typeof getDatabaseInventoryCounts>> | null = null;
  try {
    const db = await getDb();
    await ensureIntelTables(db);
    const [listings, cache, imports, restricted, kits, inv] = await Promise.all([
      db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_source_listings'),
      db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_source_cache'),
      db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_import_history'),
      db.get<{ c: number }>("SELECT COUNT(*) AS c FROM wm_import_history WHERE permission_status = 'Restricted - preview only'"),
      db.get<{ c: number }>('SELECT COUNT(*) AS c FROM wm_brand_kits'),
      getDatabaseInventoryCounts(db),
    ]);
    fetcherStats = {
      savedListings: Number(listings?.c ?? 0),
      cachedQueries: Number(cache?.c ?? 0),
      importsTotal: Number(imports?.c ?? 0),
      restrictedImages: Number(restricted?.c ?? 0),
      brandKits: Number(kits?.c ?? 0),
    };
    dbInventory = inv;
  } catch {
    // Non-fatal fallback
  }
  const countByState = (state: string) => GLOBAL_OPPORTUNITIES.filter((o) => o.dataState === state).length;

  return (
    <div className="wm-container" style={{ padding: '44px clamp(18px, 4vw, 36px) 84px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 24 }}>
        <div>
          <div className="wm-eyebrow">Super-Admin</div>
          <h1 className="wm-serif" style={{ fontSize: '2.4rem', color: 'var(--wm-navy)', margin: 0 }}>
            Platform overview
          </h1>
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <Link href="/admin/research" className="wm-btn wm-btn-luminous wm-btn-sm">
            <span>Research Engine (36)</span>
          </Link>
          <Link href="/admin/components" className="wm-btn wm-btn-primary wm-btn-sm">
            <span>Design Component Engine (400)</span>
          </Link>
          <Link href="/fetcher" className="wm-btn wm-btn-ghost wm-btn-sm">
            <span>Manual Source Tool</span>
          </Link>
        </div>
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

      {/* Global Database & Research Inventory (actual DB counts vs planned targets) */}
      {dbInventory && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--wm-navy)', margin: 0 }}>
              Global database inventory (actual DB counts)
            </h2>
            <span className="wm-meta" style={{ fontSize: '0.72rem' }}>
              Last updated: {dbInventory.actual.lastUpdated === 'Not yet updated' ? 'Not yet updated' : dbInventory.actual.lastUpdated.slice(0, 10)} · Target: {dbInventory.targets.productCatalogTarget}
            </span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 22 }}>
            {[
              ['Countries indexed', dbInventory.actual.countriesIndexed],
              ['Cities indexed', dbInventory.actual.citiesIndexed],
              ['Industries', dbInventory.actual.industries],
              ['Taxonomy nodes (DB)', dbInventory.actual.taxonomyNodes],
              ['Catalog products (DB)', dbInventory.actual.catalogProducts],
              ['Observations (DB)', dbInventory.actual.observations],
              ['Saved by users', dbInventory.actual.savedByUsers],
              ['Supplier listings', dbInventory.actual.supplierListings],
              ['Research runs', dbInventory.actual.researchRuns],
              ['Connected sources', sources.filter((s) => s.connected).length],
            ].map(([lbl, num]) => (
              <div key={String(lbl)} className="wm-step-item" style={{ padding: '14px 16px', gap: 4 }}>
                <div style={{ fontSize: '0.72rem', color: 'var(--wm-muted)' }}>{lbl}</div>
                <div className="wm-mono" style={{ fontSize: '1.35rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>
                  {num}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Opportunity Marketplace Data Health */}
      <h2 style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--wm-navy)', marginBottom: 12 }}>
        Marketplace data health
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 22 }}>
        {[
          ['Industries', INDUSTRY_CATALOG.length],
          ['Opportunities', GLOBAL_OPPORTUNITIES.length],
          ['Verified / Observed', countByState('Verified data') + countByState('Observed data')],
          ['Estimated', countByState('Estimated')],
          ['AI hypothesis', countByState('AI hypothesis')],
          ['Insufficient data', countByState('Insufficient data')],
        ].map(([lbl, num]) => (
          <div key={String(lbl)} className="wm-step-item" style={{ padding: '14px 16px', gap: 4 }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--wm-muted)' }}>{lbl}</div>
            <div className="wm-mono" style={{ fontSize: '1.35rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>
              {num}
            </div>
          </div>
        ))}
      </div>

      <div className="wm-table-wrap" style={{ marginBottom: 32 }}>
        <table className="wm-table">
          <thead>
            <tr>
              <th>Data source</th>
              <th>Type</th>
              <th>Status</th>
              <th>Coverage note</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((src) => (
              <tr key={src.id}>
                <td style={{ fontWeight: 500 }}>{src.name}</td>
                <td>{src.category}</td>
                <td>
                  <span className={`wm-tag ${src.connected ? 'wm-tag-ok' : ''}`}>
                    {src.statusLabel}
                  </span>
                </td>
                <td className="wm-meta">{src.note}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Product Source Fetcher & Brand Engine */}
      <h2 style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--wm-navy)', marginBottom: 12 }}>
        Product source fetcher &amp; brand engine
      </h2>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 22 }}>
        {[
          ['Brand directions', BRAND_TAXONOMY.length],
          ['Brand kits generated', fetcherStats.brandKits],
          ['Source adapters', adapters.length],
          ['Live APIs connected', liveAdaptersConnected],
          ['Saved manual listings', fetcherStats.savedListings],
          ['Cached API queries', fetcherStats.cachedQueries],
          ['Total imports', fetcherStats.importsTotal],
          ['Restricted images', fetcherStats.restrictedImages],
        ].map(([lbl, num]) => (
          <div key={String(lbl)} className="wm-step-item" style={{ padding: '14px 16px', gap: 4 }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--wm-muted)' }}>{lbl}</div>
            <div className="wm-mono" style={{ fontSize: '1.35rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>
              {num}
            </div>
          </div>
        ))}
      </div>

      <div className="wm-table-wrap" style={{ marginBottom: 32 }}>
        <table className="wm-table">
          <thead>
            <tr>
              <th>Source</th>
              <th>Group</th>
              <th>Region</th>
              <th>Access</th>
              <th>Status</th>
              <th>Env var</th>
              <th>Image reuse policy</th>
            </tr>
          </thead>
          <tbody>
            {adapters.map((a) => (
              <tr key={a.id}>
                <td style={{ fontWeight: 500 }}>{a.name}</td>
                <td>{a.group}</td>
                <td>{a.regionFocus}</td>
                <td>{a.accessType.replace(/_/g, ' ')}</td>
                <td>
                  <span
                    className={`wm-tag ${
                      a.statusLabel === 'Configured' || a.statusLabel === 'Active'
                        ? 'wm-tag-ok'
                        : a.statusLabel === 'Manual import'
                          ? 'wm-tag-warn'
                          : ''
                    }`}
                  >
                    {a.statusLabel}
                  </span>
                </td>
                <td className="wm-mono" style={{ fontSize: '0.74rem' }}>{a.envVar}</td>
                <td className="wm-meta">{a.imageReusePolicy}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--wm-navy)', marginBottom: 12 }}>
        Recent generated stores
      </h2>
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
                  <td><Link href={`/shop/${String(s.slug)}`} target="_blank" style={{ color: 'var(--wm-blue)', fontWeight: 600 }}>Open ↗</Link></td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
