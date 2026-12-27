'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  ImagePermissionStatus,
  NormalizedSourceListing,
  SourceAdapterInfo,
} from '@/lib/commerce/sourceAdapters.ts';
import { formatMoney } from '@/lib/commerce/types.ts';

export interface FetcherStoreSummary {
  id: string;
  brand_name: string;
  slug: string;
  market_country: string;
  currency: string;
}

interface ProductFetcherWorkspaceProps {
  initialListings: NormalizedSourceListing[];
  initialAdapters: SourceAdapterInfo[];
  initialHonestNotice: string;
  connectedLiveCount: number;
  businesses: FetcherStoreSummary[];
  initialBusinessId: string;
  initialQuery: string;
  initialDuplicatesCollapsed: number;
}

const CATEGORIES = ['All', 'Bags', 'Tech', 'Packing', 'Wallets', 'Hydration', 'Travel accessories', 'General'];
const DESTINATIONS = ['DE', 'US', 'GB', 'FR', 'NL', 'ES', 'IT', 'TR', 'CA', 'AU'];
const SUPPLIER_COUNTRIES = [
  { code: 'ALL', label: 'Any country' },
  { code: 'DE', label: 'Germany (DE)' },
  { code: 'NL', label: 'Netherlands (NL)' },
  { code: 'TR', label: 'Turkey (TR)' },
  { code: 'IT', label: 'Italy (IT)' },
  { code: 'CN', label: 'China (CN)' },
  { code: 'IN', label: 'India (IN)' },
  { code: 'US', label: 'United States (US)' },
  { code: 'GB', label: 'United Kingdom (GB)' },
];

const PERMISSION_OPTIONS: ImagePermissionStatus[] = [
  'Restricted - preview only',
  'User uploaded',
  'Supplier approved',
  'Authorized preview',
  'AI concept',
];

function permissionBadgeStyle(status: ImagePermissionStatus): {
  bg: string;
  color: string;
  border: string;
} {
  switch (status) {
    case 'Supplier approved':
    case 'User uploaded':
      return { bg: 'rgba(21,128,61,0.12)', color: '#166534', border: 'rgba(21,128,61,0.28)' };
    case 'Authorized preview':
      return { bg: 'rgba(5,150,105,0.10)', color: '#065f46', border: 'rgba(5,150,105,0.24)' };
    case 'AI concept':
      return { bg: 'rgba(71,85,105,0.12)', color: '#334155', border: 'rgba(71,85,105,0.24)' };
    case 'Restricted - preview only':
    default:
      return { bg: 'rgba(180,83,9,0.12)', color: '#92400e', border: 'rgba(180,83,9,0.28)' };
  }
}

function adapterStatusLabel(a: SourceAdapterInfo): string {
  if (a.accessType === 'manual_import') return 'Manual import';
  return a.connected ? 'Configured' : 'Not connected';
}

export function ProductFetcherWorkspace({
  initialListings,
  initialAdapters,
  initialHonestNotice,
  connectedLiveCount,
  businesses,
  initialBusinessId,
  initialQuery,
  initialDuplicatesCollapsed,
}: ProductFetcherWorkspaceProps) {
  const [mode, setMode] = useState<'search' | 'manual'>('search');
  const [listings, setListings] = useState<NormalizedSourceListing[]>(initialListings);
  const [adapters, setAdapters] = useState<SourceAdapterInfo[]>(initialAdapters);
  const [honestNotice, setHonestNotice] = useState(initialHonestNotice);
  const [liveCount, setLiveCount] = useState(connectedLiveCount);
  const [duplicatesCollapsed, setDuplicatesCollapsed] = useState(initialDuplicatesCollapsed);
  const [cacheHit, setCacheHit] = useState(false);

  const [targetBusinessId, setTargetBusinessId] = useState(
    initialBusinessId || businesses[0]?.id || '',
  );
  const [selectedId, setSelectedId] = useState<string>(initialListings[0]?.id || '');
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Search filters
  const [query, setQuery] = useState(initialQuery);
  const [sourceId, setSourceId] = useState('all');
  const [supplierCountry, setSupplierCountry] = useState('ALL');
  const [category, setCategory] = useState('All');
  const [destinationCountry, setDestinationCountry] = useState(
    businesses.find((b) => b.id === (initialBusinessId || businesses[0]?.id))?.market_country || 'DE',
  );
  const [maxPriceEur, setMaxPriceEur] = useState('');
  const [maxMoq, setMaxMoq] = useState('');
  const [dropshipOnly, setDropshipOnly] = useState(false);
  const [privateLabelOnly, setPrivateLabelOnly] = useState(false);

  // Manual listing form
  const [mTitle, setMTitle] = useState('');
  const [mListingUrl, setMListingUrl] = useState('');
  const [mImageUrl, setMImageUrl] = useState('');
  const [mSourceId, setMSourceId] = useState('manufacturer_direct');
  const [mSupplierName, setMSupplierName] = useState('');
  const [mSupplierCountry, setMSupplierCountry] = useState('DE');
  const [mCategory, setMCategory] = useState('Travel accessories');
  const [mDescription, setMDescription] = useState('');
  const [mUnitPriceEur, setMUnitPriceEur] = useState('12.50');
  const [mShippingEur, setMShippingEur] = useState('4.50');
  const [mMoq, setMMoq] = useState('10');
  const [mDaysMin, setMDaysMin] = useState('5');
  const [mDaysMax, setMDaysMax] = useState('12');
  const [mDropship, setMDropship] = useState(false);
  const [mPrivateLabel, setMPrivateLabel] = useState(false);
  const [mCostBasis, setMCostBasis] = useState<'estimated' | 'quoted'>('estimated');
  const [mPerm, setMPerm] = useState<ImagePermissionStatus>('Restricted - preview only');

  // Interactive margin slider state
  const [customRetailEurById, setCustomRetailEurById] = useState<Record<string, number>>({});

  // UI states
  const [searching, setSearching] = useState(false);
  const [savingManual, setSavingManual] = useState(false);
  const [importingId, setImportingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ kind: 'ok' | 'warn' | 'err'; text: string } | null>(null);

  const selected = useMemo(
    () => listings.find((l) => l.id === selectedId) || listings[0] || null,
    [listings, selectedId],
  );

  const comparedItems = useMemo(
    () => compareIds.map((id) => listings.find((l) => l.id === id)).filter((x): x is NormalizedSourceListing => Boolean(x)),
    [compareIds, listings],
  );

  const activeBusiness = useMemo(
    () => businesses.find((b) => b.id === targetBusinessId) || null,
    [businesses, targetBusinessId],
  );

  function showToast(kind: 'ok' | 'warn' | 'err', text: string) {
    setToast({ kind, text });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  }

  async function runSearch(overrides?: Partial<{
    query: string;
    sourceId: string;
    supplierCountry: string;
    category: string;
    destinationCountry: string;
    maxPriceEur: string;
    maxMoq: string;
    dropshipOnly: boolean;
    privateLabelOnly: boolean;
  }>) {
    setSearching(true);
    try {
      const qVal = overrides?.query ?? query;
      const srcVal = overrides?.sourceId ?? sourceId;
      const ctryVal = overrides?.supplierCountry ?? supplierCountry;
      const catVal = overrides?.category ?? category;
      const destVal = overrides?.destinationCountry ?? destinationCountry;
      const mpVal = overrides?.maxPriceEur ?? maxPriceEur;
      const mqVal = overrides?.maxMoq ?? maxMoq;
      const dsVal = overrides?.dropshipOnly ?? dropshipOnly;
      const plVal = overrides?.privateLabelOnly ?? privateLabelOnly;

      const res = await fetch('/api/commerce/fetcher/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: qVal,
          sourceId: srcVal,
          supplierCountry: ctryVal,
          category: catVal,
          destinationCountry: destVal,
          maxPriceCents: mpVal ? Math.round(Number(mpVal) * 100) : undefined,
          maxMoq: mqVal ? Number(mqVal) : undefined,
          dropshipOnly: dsVal,
          privateLabelOnly: plVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'Could not search sources.');
        return;
      }
      const nextItems = (data.items || []) as NormalizedSourceListing[];
      setListings(nextItems);
      if (Array.isArray(data.adapters)) setAdapters(data.adapters);
      if (typeof data.honestNotice === 'string') setHonestNotice(data.honestNotice);
      if (typeof data.connectedLiveCount === 'number') setLiveCount(data.connectedLiveCount);
      setDuplicatesCollapsed(Number(data.duplicatesCollapsed || 0));
      setCacheHit(Boolean(data.cacheHit));
      setSelectedId((prev) => (nextItems.some((i) => i.id === prev) ? prev : nextItems[0]?.id || ''));
    } catch {
      showToast('err', 'Network error while searching sources.');
    } finally {
      setSearching(false);
    }
  }

  async function handleSaveManual(e: React.FormEvent) {
    e.preventDefault();
    if (!mTitle.trim()) {
      showToast('err', 'Enter a product title first.');
      return;
    }
    setSavingManual(true);
    try {
      const res = await fetch('/api/commerce/fetcher/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: mTitle,
          listingUrl: mListingUrl,
          imageUrl: mImageUrl,
          sourceId: mSourceId,
          supplierName: mSupplierName || 'Direct Supplier',
          supplierCountry: mSupplierCountry,
          destinationCountry,
          category: mCategory,
          description: mDescription,
          unitPriceEur: Number(mUnitPriceEur || 0),
          shippingEur: Number(mShippingEur || 0),
          moq: Number(mMoq || 1),
          deliveryDaysMin: Number(mDaysMin || 5),
          deliveryDaysMax: Number(mDaysMax || 12),
          dropshipSupported: mDropship,
          privateLabelSupported: mPrivateLabel,
          costBasis: mCostBasis,
          permissionStatus: mPerm,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'Could not save listing.');
        return;
      }
      showToast('ok', `Saved "${mTitle.trim()}" with ${mPerm} image rights.`);
      setMTitle('');
      setMListingUrl('');
      setMImageUrl('');
      setMDescription('');
      setMode('search');
      await runSearch({ query: '' });
      if (data.id) setSelectedId(data.id);
    } catch {
      showToast('err', 'Network error while saving supplier listing.');
    } finally {
      setSavingManual(false);
    }
  }

  async function handleImport(listing: NormalizedSourceListing) {
    if (!targetBusinessId) {
      showToast('warn', 'Create a store first so we know where to import this product.');
      return;
    }
    setImportingId(listing.id);
    try {
      const res = await fetch('/api/commerce/fetcher/import', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: targetBusinessId,
          listingId: listing.id,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast('err', data.error || 'Import failed.');
        return;
      }
      const importedOne = data.imported?.[0];
      if (!importedOne) {
        showToast('err', data.errors?.[0] || 'Could not import this listing.');
        return;
      }
      if (importedOne.warning) {
        showToast('warn', `Imported "${importedOne.title}" to ${data.businessName}. ${importedOne.warning}`);
      } else {
        showToast('ok', `Imported "${importedOne.title}" to ${data.businessName}.`);
      }
    } catch {
      showToast('err', 'Network error during import.');
    } finally {
      setImportingId(null);
    }
  }

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) {
        showToast('warn', 'Compare up to 3 listings side by side.');
        return prev;
      }
      return [...prev, id];
    });
  }

  function resetFilters() {
    setQuery('');
    setSourceId('all');
    setSupplierCountry('ALL');
    setCategory('All');
    setMaxPriceEur('');
    setMaxMoq('');
    setDropshipOnly(false);
    setPrivateLabelOnly(false);
    void runSearch({
      query: '',
      sourceId: 'all',
      supplierCountry: 'ALL',
      category: 'All',
      maxPriceEur: '',
      maxMoq: '',
      dropshipOnly: false,
      privateLabelOnly: false,
    });
  }

  const interactiveMetrics = useMemo(() => {
    if (!selected) return null;
    const defaultRetailEur = Number((selected.landedCost.suggestedRetailCents / 100).toFixed(2));
    const retailEur = customRetailEurById[selected.id] ?? defaultRetailEur;
    const retailCents = Math.round(retailEur * 100);
    const landedCents = selected.landedCost.totalLandedCents;
    const estPaymentFeeCents = Math.round(retailCents * 0.029) + 25;
    const netProfitCents = retailCents - landedCents - estPaymentFeeCents;
    const marginPct = retailCents > 0 ? Math.round((netProfitCents / retailCents) * 100) : 0;
    return { retailEur, retailCents, estPaymentFeeCents, netProfitCents, marginPct };
  }, [selected, customRetailEurById]);

  const manualReadyCount = useMemo(
    () => adapters.filter((a) => a.accessType === 'manual_import').length,
    [adapters],
  );

  return (
    <div style={{ background: '#f5f7f5', minHeight: 'calc(100vh - 68px)', paddingBottom: 64 }}>
      {/* Obsidian Forest Top Banner with subtle grain */}
      <section
        style={{
          background:
            'radial-gradient(900px 360px at 82% -20%, rgba(184,255,0,0.16), transparent 60%), radial-gradient(700px 320px at 10% 10%, rgba(34,197,94,0.18), transparent 65%), #050805',
          color: '#f2f7f2',
          padding: '28px clamp(18px, 4vw, 36px) 24px',
          borderBottom: '1px solid rgba(184,255,0,0.12)',
        }}
      >
        <div style={{ maxWidth: 1440, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
            <div>
              <div
                style={{
                  fontSize: '0.7rem',
                  letterSpacing: '0.12em',
                  textTransform: 'uppercase',
                  color: '#b8ff00',
                  marginBottom: 6,
                }}
              >
                Product Source Fetcher
              </div>
              <h1
                style={{
                  fontSize: 'clamp(1.65rem, 2.8vw, 2.25rem)',
                  fontWeight: 300,
                  letterSpacing: '-0.02em',
                  margin: 0,
                  color: '#ffffff',
                }}
              >
                Compare real suppliers, landed cost, and image rights
              </h1>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              {businesses.length > 0 ? (
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.78rem', color: 'rgba(242,247,242,0.78)' }}>
                  <span>Import to:</span>
                  <select
                    value={targetBusinessId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setTargetBusinessId(nextId);
                      const biz = businesses.find((b) => b.id === nextId);
                      if (biz?.market_country) setDestinationCountry(biz.market_country);
                    }}
                    className="wm-select"
                    style={{
                      width: 'auto',
                      minWidth: 170,
                      padding: '8px 12px',
                      fontSize: '0.82rem',
                      background: 'rgba(255,255,255,0.08)',
                      color: '#ffffff',
                      border: '1px solid rgba(255,255,255,0.18)',
                    }}
                  >
                    {businesses.map((b) => (
                      <option key={b.id} value={b.id} style={{ color: '#050805' }}>
                        {b.brand_name} ({b.market_country || 'DE'})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <Link href="/discover" className="wm-btn wm-btn-ghost wm-btn-sm" style={{ color: '#fff', borderColor: 'rgba(255,255,255,0.22)' }}>
                  Create a store first
                </Link>
              )}

              <div
                role="tablist"
                aria-label="Fetcher mode"
                style={{
                  display: 'inline-flex',
                  background: 'rgba(255,255,255,0.07)',
                  padding: 3,
                  borderRadius: 999,
                  border: '1px solid rgba(255,255,255,0.12)',
                }}
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'search'}
                  onClick={() => setMode('search')}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    padding: '7px 14px',
                    borderRadius: 999,
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    background: mode === 'search' ? '#b8ff00' : 'transparent',
                    color: mode === 'search' ? '#050805' : 'rgba(255,255,255,0.82)',
                    transition: 'all 0.16s ease',
                  }}
                >
                  Search & browse
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === 'manual'}
                  onClick={() => setMode('manual')}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    padding: '7px 14px',
                    borderRadius: 999,
                    fontSize: '0.8rem',
                    fontWeight: 500,
                    background: mode === 'manual' ? '#b8ff00' : 'transparent',
                    color: mode === 'manual' ? '#050805' : 'rgba(255,255,255,0.82)',
                    transition: 'all 0.16s ease',
                  }}
                >
                  + Add supplier URL
                </button>
              </div>
            </div>
          </div>

          {/* Honest connection status bar */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: 12,
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.05)',
              border: '1px solid rgba(255,255,255,0.1)',
              fontSize: '0.8rem',
              color: 'rgba(242,247,242,0.86)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  padding: '3px 9px',
                  borderRadius: 999,
                  background: liveCount > 0 ? 'rgba(34,197,94,0.22)' : 'rgba(184,255,0,0.14)',
                  color: liveCount > 0 ? '#86efac' : '#d9ff70',
                  fontSize: '0.73rem',
                  fontWeight: 500,
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: 999, background: 'currentColor' }} />
                {liveCount} of {adapters.length} live APIs connected · {manualReadyCount} manual ready
              </span>
              <span>{honestNotice}</span>
            </div>
            {activeBusiness && (
              <Link
                href={`/studio/${activeBusiness.id}`}
                style={{ color: '#b8ff00', textDecoration: 'none', fontSize: '0.78rem', whiteSpace: 'nowrap' }}
              >
                Open {activeBusiness.brand_name} Studio →
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Toast */}
      {toast && (
        <div
          role="status"
          style={{
            position: 'fixed',
            bottom: 24,
            right: 24,
            zIndex: 80,
            maxWidth: 420,
            padding: '12px 16px',
            borderRadius: 12,
            fontSize: '0.84rem',
            boxShadow: '0 16px 40px rgba(5,8,5,0.24)',
            background: toast.kind === 'err' ? '#7f1d1d' : toast.kind === 'warn' ? '#78350f' : '#052e16',
            color: '#f8fafc',
            border: '1px solid rgba(255,255,255,0.14)',
          }}
        >
          {toast.text}
        </div>
      )}

      {/* Main 3-column workspace */}
      <div
        style={{
          maxWidth: 1440,
          margin: '0 auto',
          padding: '22px clamp(16px, 3vw, 32px) 0',
          display: 'grid',
          gridTemplateColumns: 'minmax(270px, 300px) minmax(0, 1fr) minmax(300px, 350px)',
          gap: 18,
          alignItems: 'start',
        }}
        className="wm-fetcher-grid"
      >
        {/* LEFT COLUMN: Filters OR Manual URL form */}
        <aside className="wm-card" style={{ padding: 18, position: 'sticky', top: 82 }}>
          {mode === 'search' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch();
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 13 }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 style={{ fontSize: '0.92rem', fontWeight: 500, margin: 0, color: '#050805' }}>
                  Source filters
                </h2>
                <button
                  type="button"
                  onClick={resetFilters}
                  style={{ border: 0, background: 'none', color: '#15803d', fontSize: '0.75rem', cursor: 'pointer', padding: 0 }}
                >
                  Reset
                </button>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.76rem', color: '#475569' }}>
                <span>Search keyword</span>
                <input
                  className="wm-input"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="e.g. backpack, tech pouch, bottle"
                />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.76rem', color: '#475569' }}>
                <span>Source platform ({adapters.length})</span>
                <select className="wm-select" value={sourceId} onChange={(e) => setSourceId(e.target.value)}>
                  <option value="all">All sources (blended)</option>
                  {adapters.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} — {adapterStatusLabel(a)}
                    </option>
                  ))}
                </select>
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.76rem', color: '#475569' }}>
                  <span>Supplier region</span>
                  <select className="wm-select" value={supplierCountry} onChange={(e) => setSupplierCountry(e.target.value)}>
                    {SUPPLIER_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>{c.label}</option>
                    ))}
                  </select>
                </label>

                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.76rem', color: '#475569' }}>
                  <span>Ship to</span>
                  <select className="wm-select" value={destinationCountry} onChange={(e) => setDestinationCountry(e.target.value)}>
                    {DESTINATIONS.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.76rem', color: '#475569' }}>
                <span>Category</span>
                <select className="wm-select" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.76rem', color: '#475569' }}>
                  <span>Max unit (€)</span>
                  <input
                    className="wm-input"
                    type="number"
                    min="0"
                    step="1"
                    value={maxPriceEur}
                    onChange={(e) => setMaxPriceEur(e.target.value)}
                    placeholder="No limit"
                  />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.76rem', color: '#475569' }}>
                  <span>Max MOQ</span>
                  <input
                    className="wm-input"
                    type="number"
                    min="1"
                    step="1"
                    value={maxMoq}
                    onChange={(e) => setMaxMoq(e.target.value)}
                    placeholder="Any"
                  />
                </label>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, paddingTop: 2 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: '#1e293b', cursor: 'pointer' }}>
                  <input type="checkbox" checked={dropshipOnly} onChange={(e) => setDropshipOnly(e.target.checked)} />
                  <span>Dropship only</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.8rem', color: '#1e293b', cursor: 'pointer' }}>
                  <input type="checkbox" checked={privateLabelOnly} onChange={(e) => setPrivateLabelOnly(e.target.checked)} />
                  <span>Private label capable</span>
                </label>
              </div>

              <button type="submit" className="wm-btn wm-btn-luminous" disabled={searching} style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
                {searching ? 'Searching…' : 'Search sources'}
              </button>

              <div style={{ borderTop: '1px solid #e6ece6', paddingTop: 12, marginTop: 4 }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 500, color: '#475569', marginBottom: 8 }}>
                  Adapter directory ({adapters.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 220, overflowY: 'auto', paddingRight: 4 }}>
                  {adapters.map((a) => {
                    const isReady = a.connected || a.accessType === 'manual_import';
                    return (
                      <div key={a.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.73rem', gap: 6 }}>
                        <span style={{ color: '#1e293b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {a.name}
                        </span>
                        <span
                          style={{
                            flexShrink: 0,
                            fontSize: '0.66rem',
                            padding: '2px 7px',
                            borderRadius: 999,
                            background: a.accessType === 'manual_import'
                              ? 'rgba(5,150,105,0.1)'
                              : isReady
                                ? 'rgba(21,128,61,0.14)'
                                : '#f1f5f1',
                            color: a.accessType === 'manual_import'
                              ? '#065f46'
                              : isReady
                                ? '#166534'
                                : '#64748b',
                          }}
                        >
                          {adapterStatusLabel(a)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </form>
          ) : (
            <form onSubmit={handleSaveManual} style={{ display: 'flex', flexDirection: 'column', gap: 11 }}>
              <div>
                <h2 style={{ fontSize: '0.92rem', fontWeight: 500, margin: 0, color: '#050805' }}>
                  Add supplier URL
                </h2>
                <p style={{ fontSize: '0.74rem', color: '#64748b', margin: '4px 0 0' }}>
                  Save any verified product link with cost basis and image permission status.
                </p>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                <span>Product title *</span>
                <input className="wm-input" required value={mTitle} onChange={(e) => setMTitle(e.target.value)} placeholder="Waxed Canvas Weekender" />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                <span>Supplier listing URL (https://)</span>
                <input className="wm-input" type="url" value={mListingUrl} onChange={(e) => setMListingUrl(e.target.value)} placeholder="https://supplier.example.com/item" />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                <span>Image URL (optional)</span>
                <input className="wm-input" type="url" value={mImageUrl} onChange={(e) => setMImageUrl(e.target.value)} placeholder="https://… or leave blank" />
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                <span>Source platform</span>
                <select className="wm-select" value={mSourceId} onChange={(e) => setMSourceId(e.target.value)}>
                  {adapters.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </label>

              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 0.8fr', gap: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>Supplier name</span>
                  <input className="wm-input" value={mSupplierName} onChange={(e) => setMSupplierName(e.target.value)} placeholder="Bursa Atelier" />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>Country</span>
                  <input className="wm-input" maxLength={4} value={mSupplierCountry} onChange={(e) => setMSupplierCountry(e.target.value.toUpperCase())} placeholder="TR" />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>Unit price (€)</span>
                  <input className="wm-input" type="number" min="0" step="0.01" value={mUnitPriceEur} onChange={(e) => setMUnitPriceEur(e.target.value)} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>Shipping (€)</span>
                  <input className="wm-input" type="number" min="0" step="0.01" value={mShippingEur} onChange={(e) => setMShippingEur(e.target.value)} />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>MOQ</span>
                  <input className="wm-input" type="number" min="1" value={mMoq} onChange={(e) => setMMoq(e.target.value)} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>Min days</span>
                  <input className="wm-input" type="number" min="1" value={mDaysMin} onChange={(e) => setMDaysMin(e.target.value)} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>Max days</span>
                  <input className="wm-input" type="number" min="1" value={mDaysMax} onChange={(e) => setMDaysMax(e.target.value)} />
                </label>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>Category</span>
                  <select className="wm-select" value={mCategory} onChange={(e) => setMCategory(e.target.value)}>
                    {CATEGORIES.filter((c) => c !== 'All').map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                  <span>Cost basis</span>
                  <select className="wm-select" value={mCostBasis} onChange={(e) => setMCostBasis(e.target.value as 'estimated' | 'quoted')}>
                    <option value="estimated">Estimated</option>
                    <option value="quoted">Supplier quote</option>
                  </select>
                </label>
              </div>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                <span>Image permission status</span>
                <select className="wm-select" value={mPerm} onChange={(e) => setMPerm(e.target.value as ImagePermissionStatus)}>
                  {PERMISSION_OPTIONS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </label>

              <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.74rem', color: '#475569' }}>
                <span>Notes / description</span>
                <input className="wm-input" value={mDescription} onChange={(e) => setMDescription(e.target.value)} placeholder="Materials, dimensions, certifications…" />
              </label>

              <div style={{ display: 'flex', gap: 14, fontSize: '0.78rem', color: '#1e293b' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={mDropship} onChange={(e) => setMDropship(e.target.checked)} />
                  <span>Dropship</span>
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input type="checkbox" checked={mPrivateLabel} onChange={(e) => setMPrivateLabel(e.target.checked)} />
                  <span>Private label</span>
                </label>
              </div>

              <button type="submit" className="wm-btn wm-btn-luminous" disabled={savingManual} style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}>
                {savingManual ? 'Saving…' : 'Save supplier listing'}
              </button>
            </form>
          )}
        </aside>

        {/* CENTER COLUMN: Listings Grid + Side-by-Side Comparison */}
        <main style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <div style={{ fontSize: '0.84rem', color: '#334155' }}>
              <strong style={{ fontWeight: 600, color: '#050805' }}>{listings.length}</strong>{' '}
              listing{listings.length === 1 ? '' : 's'}
              {duplicatesCollapsed > 0 && (
                <span style={{ color: '#64748b' }}> · {duplicatesCollapsed} duplicate{duplicatesCollapsed === 1 ? '' : 's'} merged</span>
              )}
              {cacheHit && <span style={{ color: '#15803d' }}> · Cached live result</span>}
            </div>
            {compareIds.length > 0 && (
              <button
                type="button"
                onClick={() => setCompareIds([])}
                style={{ border: 0, background: 'none', color: '#15803d', fontSize: '0.78rem', cursor: 'pointer', padding: 0 }}
              >
                Clear compare ({compareIds.length}/3)
              </button>
            )}
          </div>

          {/* Side-by-side comparison table when 2+ selected */}
          {comparedItems.length >= 2 && (
            <section className="wm-card" style={{ padding: 16, border: '1px solid rgba(21,128,61,0.22)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <h2 style={{ fontSize: '0.9rem', fontWeight: 500, margin: 0, color: '#050805' }}>
                  Side-by-side comparison ({comparedItems.length})
                </h2>
                <span style={{ fontSize: '0.72rem', color: '#64748b' }}>Landed cost includes estimated duties & tax to {destinationCountry}</span>
              </div>
              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>Metric</th>
                      {comparedItems.map((it) => (
                        <th key={it.id} style={{ maxWidth: 180 }}>{it.title}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>Source</td>
                      {comparedItems.map((it) => <td key={it.id}>{it.sourceName} ({it.supplierCountry})</td>)}
                    </tr>
                    <tr>
                      <td>Unit price</td>
                      {comparedItems.map((it) => <td key={it.id} className="wm-mono">{formatMoney(it.unitPriceCents)}</td>)}
                    </tr>
                    <tr>
                      <td>Shipping</td>
                      {comparedItems.map((it) => <td key={it.id} className="wm-mono">{formatMoney(it.shippingCents)}</td>)}
                    </tr>
                    <tr>
                      <td>Duties + tax</td>
                      {comparedItems.map((it) => (
                        <td key={it.id} className="wm-mono">
                          {formatMoney(it.landedCost.dutiesCents + it.landedCost.taxCents)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td><strong>Total landed</strong></td>
                      {comparedItems.map((it) => (
                        <td key={it.id} className="wm-mono" style={{ fontWeight: 600, color: '#050805' }}>
                          {formatMoney(it.landedCost.totalLandedCents)}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Est. margin</td>
                      {comparedItems.map((it) => (
                        <td key={it.id} className="wm-mono" style={{ color: it.landedCost.estimatedMarginPct >= 20 ? '#15803d' : '#92400e' }}>
                          {it.landedCost.estimatedMarginPct}%
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>MOQ / Lead time</td>
                      {comparedItems.map((it) => (
                        <td key={it.id}>
                          {it.moq} · {it.deliveryDaysMin}–{it.deliveryDaysMax}d
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td>Image rights</td>
                      {comparedItems.map((it) => {
                        const badge = permissionBadgeStyle(it.imageRights.permissionStatus);
                        return (
                          <td key={it.id}>
                            <span style={{ fontSize: '0.68rem', padding: '2px 7px', borderRadius: 999, background: badge.bg, color: badge.color, border: `1px solid ${badge.border}` }}>
                              {it.imageRights.permissionStatus}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Listings */}
          {listings.length === 0 ? (
            <div className="wm-card" style={{ padding: '44px 24px', textAlign: 'center' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 500, color: '#050805', margin: '0 0 6px' }}>
                No matching listings found
              </h3>
              <p style={{ fontSize: '0.84rem', color: '#64748b', margin: '0 0 16px' }}>
                Try clearing a filter, or save a real supplier product link directly.
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
                <button type="button" className="wm-btn wm-btn-ghost wm-btn-sm" onClick={resetFilters}>
                  Reset filters
                </button>
                <button type="button" className="wm-btn wm-btn-luminous wm-btn-sm" onClick={() => setMode('manual')}>
                  + Add supplier URL
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(248px, 1fr))', gap: 14 }}>
              {listings.map((item) => {
                const isSelected = selected?.id === item.id;
                const isCompared = compareIds.includes(item.id);
                const perm = permissionBadgeStyle(item.imageRights.permissionStatus);
                return (
                  <article
                    key={item.id}
                    onClick={() => setSelectedId(item.id)}
                    className="wm-card"
                    style={{
                      padding: 0,
                      overflow: 'hidden',
                      cursor: 'pointer',
                      border: isSelected ? '1.5px solid #15803d' : '1px solid #e4eae4',
                      boxShadow: isSelected ? '0 10px 26px rgba(21,128,61,0.12)' : '0 2px 10px rgba(5,8,5,0.03)',
                      transition: 'border-color 0.15s ease, box-shadow 0.15s ease',
                      display: 'flex',
                      flexDirection: 'column',
                    }}
                  >
                    <div style={{ position: 'relative', aspectRatio: '4 / 3', background: '#edf2ed', overflow: 'hidden' }}>
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        referrerPolicy="no-referrer"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                      <span
                        style={{
                          position: 'absolute',
                          top: 8,
                          left: 8,
                          fontSize: '0.66rem',
                          fontWeight: 500,
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: 'rgba(255,255,255,0.92)',
                          color: perm.color,
                          border: `1px solid ${perm.border}`,
                        }}
                      >
                        {item.imageRights.permissionStatus}
                      </span>
                      <label
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          position: 'absolute',
                          top: 8,
                          right: 8,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          fontSize: '0.66rem',
                          padding: '3px 8px',
                          borderRadius: 999,
                          background: isCompared ? '#050805' : 'rgba(255,255,255,0.92)',
                          color: isCompared ? '#b8ff00' : '#0f172a',
                          cursor: 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={isCompared}
                          onChange={() => toggleCompare(item.id)}
                          style={{ margin: 0, width: 12, height: 12 }}
                        />
                        <span>Compare</span>
                      </label>
                    </div>

                    <div style={{ padding: 13, display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
                      <div>
                        <div style={{ fontSize: '0.68rem', color: '#15803d', fontWeight: 500, marginBottom: 2 }}>
                          {item.sourceName} · {item.supplierCountry}
                          {item.isDemo ? ' · Sample' : ''}
                        </div>
                        <h3 style={{ fontSize: '0.9rem', fontWeight: 500, color: '#050805', margin: 0, lineHeight: 1.3 }}>
                          {item.title}
                        </h3>
                        <div style={{ fontSize: '0.73rem', color: '#64748b', marginTop: 2 }}>
                          {item.supplierName}
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, background: '#f6f9f6', padding: '8px 9px', borderRadius: 8 }}>
                        <div>
                          <div style={{ fontSize: '0.64rem', color: '#64748b' }}>Unit</div>
                          <div className="wm-mono" style={{ fontSize: '0.84rem', fontWeight: 600, color: '#050805' }}>
                            {formatMoney(item.unitPriceCents)}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '0.64rem', color: '#64748b' }}>Landed ({item.landedCost.basis})</div>
                          <div className="wm-mono" style={{ fontSize: '0.84rem', fontWeight: 600, color: '#15803d' }}>
                            {formatMoney(item.landedCost.totalLandedCents)}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.71rem', color: '#475569' }}>
                        <span>MOQ {item.moq}</span>
                        <span>{item.deliveryDaysMin}–{item.deliveryDaysMax} days</span>
                        <span>{item.landedCost.estimatedMarginPct}% margin</span>
                      </div>

                      <button
                        type="button"
                        className="wm-btn wm-btn-primary wm-btn-sm"
                        disabled={importingId === item.id || !targetBusinessId}
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleImport(item);
                        }}
                        style={{ marginTop: 'auto', width: '100%', justifyContent: 'center' }}
                      >
                        {importingId === item.id ? 'Importing…' : `Import to ${activeBusiness?.brand_name || 'store'}`}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </main>

        {/* RIGHT COLUMN: Selected Listing Details, Rights, Margin Calculator */}
        <aside className="wm-card" style={{ padding: 18, position: 'sticky', top: 82 }}>
          {!selected ? (
            <div style={{ padding: '32px 12px', textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
              Select any listing to inspect image rights, landed cost breakdown, and supplier details.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ aspectRatio: '16 / 10', borderRadius: 10, overflow: 'hidden', background: '#edf2ed' }}>
                <img
                  src={selected.imageUrl}
                  alt={selected.title}
                  referrerPolicy="no-referrer"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>

              <div>
                <div style={{ fontSize: '0.7rem', color: '#15803d', fontWeight: 500 }}>
                  {selected.sourceName} · {selected.category}
                </div>
                <h2 style={{ fontSize: '1.05rem', fontWeight: 500, color: '#050805', margin: '2px 0 4px' }}>
                  {selected.title}
                </h2>
                <p style={{ fontSize: '0.78rem', color: '#475569', margin: 0, lineHeight: 1.45 }}>
                  {selected.description || 'No description provided for this listing.'}
                </p>
              </div>

              {/* Image rights warning / status */}
              {(() => {
                const badge = permissionBadgeStyle(selected.imageRights.permissionStatus);
                return (
                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      background: selected.imageRights.publishAllowed ? 'rgba(21,128,61,0.08)' : 'rgba(217,119,6,0.1)',
                      border: `1px solid ${selected.imageRights.publishAllowed ? 'rgba(21,128,61,0.22)' : 'rgba(217,119,6,0.32)'}`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 600, color: selected.imageRights.publishAllowed ? '#166534' : '#92400e' }}>
                        Image rights
                      </span>
                      <span style={{ fontSize: '0.67rem', padding: '2px 7px', borderRadius: 999, background: '#fff', color: badge.color, border: `1px solid ${badge.border}` }}>
                        {selected.imageRights.permissionStatus}
                      </span>
                    </div>
                    <p style={{ fontSize: '0.73rem', color: '#334155', margin: 0, lineHeight: 1.4 }}>
                      {selected.imageRights.attributionNote}
                      {!selected.imageRights.publishAllowed && ' This photo will import as draft-only and cannot be auto-published live.'}
                    </p>
                  </div>
                );
              })()}

              {/* Landed cost breakdown + interactive retail price */}
              <div style={{ background: '#f6f9f6', borderRadius: 10, padding: 12, display: 'flex', flexDirection: 'column', gap: 7 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#050805' }}>Landed cost ({destinationCountry})</span>
                  <span style={{ fontSize: '0.66rem', color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {selected.landedCost.basis}
                  </span>
                </div>
                <div style={{ fontSize: '0.76rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Unit price</span><span className="wm-mono">{formatMoney(selected.landedCost.unitPriceCents)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Shipping</span><span className="wm-mono">{formatMoney(selected.landedCost.shippingCents)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Est. duties</span><span className="wm-mono">{formatMoney(selected.landedCost.dutiesCents)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Est. VAT / tax</span><span className="wm-mono">{formatMoney(selected.landedCost.taxCents)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Handling</span><span className="wm-mono">{formatMoney(selected.landedCost.handlingCents)}</span></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #dbe4db', paddingTop: 5, marginTop: 2, fontWeight: 600, color: '#050805' }}>
                    <span>Total landed</span>
                    <span className="wm-mono">{formatMoney(selected.landedCost.totalLandedCents)}</span>
                  </div>
                </div>

                {interactiveMetrics && (
                  <div style={{ borderTop: '1px solid #dbe4db', paddingTop: 8, marginTop: 2, display: 'flex', flexDirection: 'column', gap: 6 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.74rem' }}>
                      <label htmlFor="retail-slider" style={{ color: '#334155' }}>Target retail (€)</label>
                      <input
                        id="retail-input"
                        type="number"
                        min="1"
                        step="1"
                        value={interactiveMetrics.retailEur}
                        onChange={(e) => {
                          const v = Math.max(1, Number(e.target.value || 1));
                          setCustomRetailEurById((prev) => ({ ...prev, [selected.id]: v }));
                        }}
                        className="wm-input"
                        style={{ width: 78, padding: '4px 7px', fontSize: '0.78rem', textAlign: 'right' }}
                      />
                    </div>
                    <input
                      id="retail-slider"
                      type="range"
                      min={Math.max(5, Math.floor(selected.landedCost.totalLandedCents / 100))}
                      max={Math.max(150, Math.ceil((selected.landedCost.suggestedRetailCents / 100) * 2.2))}
                      value={interactiveMetrics.retailEur}
                      onChange={(e) => setCustomRetailEurById((prev) => ({ ...prev, [selected.id]: Number(e.target.value) }))}
                      style={{ accentColor: '#15803d', width: '100%' }}
                    />
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem' }}>
                      <span style={{ color: '#475569' }}>Est. profit (after ~2.9% fee)</span>
                      <span className="wm-mono" style={{ fontWeight: 600, color: interactiveMetrics.netProfitCents >= 0 ? '#15803d' : '#b91c1c' }}>
                        {formatMoney(interactiveMetrics.netProfitCents)} ({interactiveMetrics.marginPct}%)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Supplier info & specs */}
              <div style={{ fontSize: '0.76rem', color: '#334155', display: 'flex', flexDirection: 'column', gap: 5 }}>
                <div style={{ fontWeight: 600, color: '#050805' }}>Supplier & specs</div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Supplier</span><span>{selected.supplierName}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Origin</span><span>{selected.supplierCountry}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>MOQ</span><span>{selected.moq} units</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Lead time</span><span>{selected.deliveryDaysMin}–{selected.deliveryDaysMax} days</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Dropship</span><span>{selected.dropshipSupported ? 'Yes' : 'No'}</span></div>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}><span>Private label</span><span>{selected.privateLabelSupported ? 'Yes' : 'No'}</span></div>
                {Object.entries(selected.specs || {}).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                    <span style={{ color: '#64748b' }}>{k}</span>
                    <span style={{ textAlign: 'right' }}>{v}</span>
                  </div>
                ))}
                {selected.listingUrl && (
                  <a
                    href={selected.listingUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: '#15803d', fontWeight: 500, marginTop: 4, display: 'inline-block', textDecoration: 'none' }}
                  >
                    Open supplier listing ↗
                  </a>
                )}
              </div>

              <button
                type="button"
                className="wm-btn wm-btn-luminous"
                disabled={importingId === selected.id || !targetBusinessId}
                onClick={() => void handleImport(selected)}
                style={{ width: '100%', justifyContent: 'center' }}
              >
                {importingId === selected.id
                  ? 'Importing…'
                  : activeBusiness
                    ? `Import to ${activeBusiness.brand_name}`
                    : 'Create a store to import'}
              </button>
            </div>
          )}
        </aside>
      </div>

      <style>{`
        @media (max-width: 1120px) {
          .wm-fetcher-grid {
            grid-template-columns: 1fr !important;
          }
          .wm-fetcher-grid aside {
            position: static !important;
          }
        }
      `}</style>
    </div>
  );
}
