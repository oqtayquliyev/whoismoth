'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  ChevronDown,
  ChevronRight,
  Compass,
  Factory,
  Globe,
  Layers,
  LayoutGrid,
  List,
  MapPin,
  Package,
  Search,
  TrendingUp,
} from 'lucide-react';
import type { MarketOpportunity } from '@/lib/commerce/types.ts';
import { formatMoney } from '@/lib/commerce/types.ts';
import { GLOBAL_MARKETS } from '@/lib/commerce/knowledge.ts';
import {
  INDUSTRY_CATALOG,
  NATURAL_SEARCH_CHIPS,
  SUPPLIER_COMPARISON,
} from '@/lib/commerce/catalog.ts';
import {
  GeographicDemandMap,
  MultiLineTrendChart,
  OpportunityRadar,
  PriceDistributionChart,
  ProfitSimulator,
  SeasonalCalendar,
  WORLD_MARKET_NODES,
} from '@/components/charts/DataViz.tsx';
import { Mascot } from '@/components/Mascot.tsx';
import {
  AnimatedTabs,
  ButtonToProgress,
  CursorSpotlight,
  LiquidHeart,
} from '@/components/motion/MotionPrimitives.tsx';

type DiscoverTab = 'discover' | 'industries' | 'products' | 'trends' | 'suppliers' | 'saved';

function basisTagClass(status: string) {
  if (status === 'Verified') return 'wm-tag wm-tag-ok';
  if (status === 'Estimated') return 'wm-tag wm-tag-blue';
  if (status === 'Insufficient data') return 'wm-tag';
  return 'wm-tag wm-tag-warn';
}

export function DiscoverWorkspace({
  initialOpportunities,
  initialQuery = '',
}: {
  initialOpportunities: MarketOpportunity[];
  regions?: { country: string; region: string; city: string }[];
  initialQuery?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<DiscoverTab>('discover');
  const [query, setQuery] = useState(initialQuery);
  const [countryCode, setCountryCode] = useState('WW');
  const [sort, setSort] = useState<'score' | 'margin' | 'competition'>('score');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showMap, setShowMap] = useState(false);
  const [expandedSector, setExpandedSector] = useState<string>(INDUSTRY_CATALOG[0].id);
  const [sectorGroup, setSectorGroup] = useState<string>('All');
  const [sectorQuery, setSectorQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(initialOpportunities[0]?.id || '');
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'profit' | 'suppliers'>('overview');
  const [savedIds, setSavedIds] = useState<string[]>([]);

  useEffect(() => {
    const syncSaved = () => {
      const ids = initialOpportunities
        .filter((o) => {
          try {
            return window.localStorage.getItem(`wm:like:opp:${o.id}`) === '1';
          } catch {
            return false;
          }
        })
        .map((o) => o.id);
      setSavedIds(ids);
    };
    syncSaved();
    const id = window.setInterval(syncSaved, 900);
    return () => window.clearInterval(id);
  }, [initialOpportunities]);

  const activeMarket = GLOBAL_MARKETS.find((m) => m.code === countryCode) || GLOBAL_MARKETS[0];

  const filteredOpps = useMemo(() => {
    let out = [...initialOpportunities];
    if (tab === 'saved') {
      out = out.filter((o) => savedIds.includes(o.id));
    }
    if (countryCode !== 'WW') {
      const match = out.filter((o) => o.country.toUpperCase() === countryCode.toUpperCase());
      if (match.length > 0) out = match;
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      const matched = out.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.city.toLowerCase().includes(q) ||
          o.region.toLowerCase().includes(q) ||
          o.category.toLowerCase().includes(q),
      );
      if (matched.length > 0) out = matched;
    }
    if (sort === 'margin') out.sort((a, b) => b.est_margin_pct - a.est_margin_pct);
    else if (sort === 'competition') out.sort((a, b) => b.metrics_json.scores.competition - a.metrics_json.scores.competition);
    else out.sort((a, b) => b.overall_score - a.overall_score);
    return out;
  }, [initialOpportunities, tab, savedIds, countryCode, query, sort]);

  const selected = filteredOpps.find((o) => o.id === selectedId) || filteredOpps[0];

  const filteredSectors = useMemo(() => {
    return INDUSTRY_CATALOG.filter((s) => {
      if (sectorGroup !== 'All' && s.group !== sectorGroup) return false;
      if (!sectorQuery.trim()) return true;
      const q = sectorQuery.trim().toLowerCase();
      return (
        s.name.toLowerCase().includes(q) ||
        s.subcategories.some(
          (sub) => sub.name.toLowerCase().includes(q) || sub.niches.some((n) => n.toLowerCase().includes(q)),
        )
      );
    });
  }, [sectorGroup, sectorQuery]);

  async function buildFromPrompt(promptText: string, key: string, countryOverride?: string) {
    const code = countryOverride || countryCode;
    const market = GLOBAL_MARKETS.find((m) => m.code === code) || GLOBAL_MARKETS[0];
    setBuildingId(key);
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: promptText,
          entryMode: 'discover',
          country: market.code,
          region: market.region,
          city: market.city,
        }),
      });
      const data = await res.json();
      if (res.ok && data.business?.id) router.push(`/studio/${data.business.id}`);
      else setBuildingId(null);
    } catch {
      setBuildingId(null);
    }
  }

  async function buildFromOpportunity(opp: MarketOpportunity) {
    setBuildingId(opp.id);
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: opp.metrics_json.samplePrompt,
          entryMode: 'discover',
          country: opp.country,
          region: opp.region,
          city: opp.city,
          opportunityId: opp.id,
        }),
      });
      const data = await res.json();
      if (res.ok && data.business?.id) router.push(`/studio/${data.business.id}`);
      else setBuildingId(null);
    } catch {
      setBuildingId(null);
    }
  }

  const radarScores = selected
    ? [
        { label: 'Demand', value: selected.metrics_json.scores.demand },
        { label: 'Comp.', value: selected.metrics_json.scores.competition },
        { label: 'Margin', value: selected.metrics_json.scores.margin },
        { label: 'Shipping', value: selected.metrics_json.scores.shipping },
        { label: 'Repeat', value: selected.metrics_json.scores.repeatPurchase },
        { label: 'Season', value: selected.metrics_json.scores.seasonality },
        { label: 'Supply', value: Math.min(92, Math.max(45, selected.metrics_json.scores.shipping + 6)) },
      ]
    : [];

  return (
    <div className="wm-container" style={{ padding: '28px clamp(16px, 3.5vw, 32px) 76px' }}>
      {/* Sub-navigation (Lucide line icons) */}
      <nav className="wm-discover-subnav" aria-label="Discover sections">
        {(
          [
            ['discover', 'Discover', Compass],
            ['industries', 'Industries (50)', Layers],
            ['products', 'Products', Package],
            ['trends', 'Market Trends', TrendingUp],
            ['suppliers', 'Suppliers', Factory],
            ['saved', `Saved (${savedIds.length})`, Bookmark],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            className="wm-discover-tab"
            data-active={tab === key}
            onClick={() => setTab(key)}
          >
            <Icon size={14} strokeWidth={1.75} />
            <span>{label}</span>
          </button>
        ))}
        <Link href="/dashboard" className="wm-discover-tab" style={{ marginLeft: 'auto' }}>
          <Briefcase size={14} strokeWidth={1.75} />
          <span>My Businesses</span>
        </Link>
      </nav>

      {/* Compact Hero Search Area */}
      <div
        style={{
          background:
            'radial-gradient(ellipse 68% 80% at 88% 12%, rgba(184,255,0,0.18), rgba(7,13,8,0.96) 64%)',
          borderRadius: 18,
          padding: 'clamp(20px, 3vw, 28px)',
          color: '#fff',
          marginBottom: 20,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          gap: 18,
          alignItems: 'center',
        }}
      >
        <div style={{ minWidth: 0 }}>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.5vw, 1.95rem)', fontWeight: 300, letterSpacing: '-0.03em', marginBottom: 4 }}>
            Discover what the world needs next.
          </h1>
          <p style={{ fontSize: '0.84rem', color: 'rgba(255,255,255,0.68)', margin: '0 0 14px', maxWidth: 560 }}>
            Explore markets, 50 industries, and niche opportunities worldwide with transparent confidence labels.
          </p>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <div
              style={{
                flex: '1 1 260px',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                background: '#fff',
                borderRadius: 10,
                padding: '0 12px',
                height: 40,
              }}
            >
              <Search size={15} color="#5b695e" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products, niches, industries, or cities…"
                style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', fontSize: '0.86rem', color: '#0a120b', background: 'transparent' }}
              />
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, background: 'rgba(255,255,255,0.08)', border: '1px solid rgba(255,255,255,0.16)', borderRadius: 10, padding: '0 10px', height: 40 }}>
              <Globe size={14} color="#b8ff00" />
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                aria-label="Geographic market"
                style={{ border: 0, background: 'transparent', color: '#fff', outline: 'none', fontSize: '0.82rem', cursor: 'pointer' }}
              >
                {GLOBAL_MARKETS.map((m) => (
                  <option key={m.code} value={m.code} style={{ color: '#0a120b' }}>
                    {m.country} ({m.currency})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              className="wm-btn wm-btn-sm"
              style={{
                height: 40,
                borderRadius: 10,
                background: showMap ? '#b8ff00' : 'rgba(255,255,255,0.08)',
                borderColor: showMap ? '#b8ff00' : 'rgba(255,255,255,0.16)',
                color: showMap ? '#050805' : '#fff',
              }}
            >
              <MapPin size={14} />
              <span>{showMap ? 'Hide map' : 'World map'}</span>
            </button>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
            {NATURAL_SEARCH_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => {
                  setQuery(chip);
                  setTab('discover');
                }}
                style={{
                  border: '1px solid rgba(255,255,255,0.14)',
                  background: 'rgba(255,255,255,0.04)',
                  color: 'rgba(255,255,255,0.72)',
                  borderRadius: 999,
                  padding: '3px 10px',
                  fontSize: '0.72rem',
                  cursor: 'pointer',
                }}
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        <div className="wm-hero-mascot-left" style={{ display: 'flex' }}>
          <Mascot pose={9} size={94} float />
        </div>
      </div>

      {/* Expandable Interactive World Map Explorer */}
      {showMap && (
        <div style={{ marginBottom: 20 }}>
          <GeographicDemandMap
            selectedCode={countryCode}
            onSelect={(code) => {
              setCountryCode(code);
              const node = WORLD_MARKET_NODES.find((n) => n.code === code);
              if (node) setQuery('');
            }}
          />
        </div>
      )}

      {/* TAB: INDUSTRIES (50-Sector Expandable Taxonomy) */}
      {tab === 'industries' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {['All', 'Home & Lifestyle', 'Tech & Work', 'Mobility & Outdoor', 'Care & Wellness', 'Commerce & Craft'].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setSectorGroup(g)}
                  className="wm-btn wm-btn-sm"
                  style={{
                    borderColor: sectorGroup === g ? 'var(--wm-green-mid)' : 'var(--wm-line)',
                    background: sectorGroup === g ? '#f0fdf4' : '#fff',
                    color: sectorGroup === g ? 'var(--wm-green)' : 'var(--wm-ink-2)',
                  }}
                >
                  {g}
                </button>
              ))}
            </div>
            <input
              className="wm-input"
              style={{ maxWidth: 260 }}
              placeholder="Filter 50 sectors or niches…"
              value={sectorQuery}
              onChange={(e) => setSectorQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 10 }}>
            {filteredSectors.map((sector) => {
              const isOpen = expandedSector === sector.id;
              return (
                <div key={sector.id} className="wm-card" style={{ padding: 14 }}>
                  <button
                    type="button"
                    onClick={() => setExpandedSector(isOpen ? '' : sector.id)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      border: 0,
                      background: 'transparent',
                      padding: 0,
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div>
                      <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>{sector.name}</div>
                      <div className="wm-meta" style={{ fontSize: '0.72rem' }}>
                        {sector.group} · {sector.seasonality}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span className={basisTagClass(sector.basis)} style={{ fontSize: '0.66rem' }}>{sector.basis}</span>
                      {isOpen ? <ChevronDown size={15} color="#5b695e" /> : <ChevronRight size={15} color="#5b695e" />}
                    </div>
                  </button>

                  {isOpen && (
                    <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid #eef2ee', display: 'flex', flexDirection: 'column', gap: 10 }}>
                      {sector.subcategories.map((sub) => (
                        <div key={sub.name}>
                          <div style={{ fontSize: '0.74rem', fontWeight: 500, color: 'var(--wm-green)', marginBottom: 4 }}>
                            {sub.name}
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                            {sub.niches.map((niche) => (
                              <div key={niche} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: '0.78rem' }}>
                                <span style={{ color: 'var(--wm-ink-2)' }}>{niche}</span>
                                <button
                                  type="button"
                                  onClick={() => buildFromPrompt(`${niche} store for ${activeMarket.country}`, niche)}
                                  className="wm-btn wm-btn-sm"
                                  style={{ height: 24, fontSize: '0.68rem', padding: '0 8px' }}
                                  disabled={buildingId === niche}
                                >
                                  {buildingId === niche ? '…' : 'Create'}
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB: MARKET TRENDS */}
      {tab === 'trends' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <GeographicDemandMap selectedCode={countryCode} onSelect={setCountryCode} />
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            <MultiLineTrendChart
              title="Cross-sector momentum index"
              subtitle="Illustrative trend lines — switch weekly, monthly, or yearly"
              series={[
                { name: 'Home organization', color: '#b8ff00', values: [38, 44, 52, 60, 68, 76, 84] },
                { name: 'Pet travel gear', color: '#22c55e', values: [32, 39, 48, 56, 65, 72, 79] },
                { name: 'Standing desk', color: '#4ade80', values: [42, 46, 51, 58, 62, 69, 74] },
              ]}
              labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul']}
              tone="dark"
              sourceNote="Illustrative index · Not live external search volume"
            />
            <div className="wm-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <h2 className="wm-sec-title" style={{ marginBottom: 4 }}>Seasonal demand calendar</h2>
                <div className="wm-meta">Example annual cadence for travel &amp; outdoor categories</div>
              </div>
              <SeasonalCalendar
                weights={[40, 44, 56, 68, 82, 92, 95, 88, 62, 50, 58, 70]}
                note="Estimated seasonality index — verify local holidays for your target market."
              />
              <Link href="/design-library" className="wm-btn wm-btn-sm wm-btn-blue" style={{ alignSelf: 'flex-start' }}>
                <span>Browse Design Library</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* TAB: SUPPLIERS */}
      {tab === 'suppliers' && (
        <div className="wm-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 10 }}>
            <div>
              <h2 className="wm-sec-title">Supplier landscape</h2>
              <div className="wm-meta">Compare sourcing channels before ordering a sample.</div>
            </div>
            <span className="wm-tag wm-tag-warn">Order a sample before publishing</span>
          </div>
          <div className="wm-table-wrap">
            <table className="wm-table">
              <thead>
                <tr>
                  <th>Platform</th>
                  <th>Coverage</th>
                  <th>Fulfilment</th>
                  <th>Typical MOQ</th>
                  <th>Est. delivery</th>
                  <th>Private label</th>
                </tr>
              </thead>
              <tbody>
                {SUPPLIER_COMPARISON.map((s) => (
                  <tr key={s.platform}>
                    <td style={{ fontWeight: 500, color: 'var(--wm-obsidian)' }}>{s.platform}</td>
                    <td>{s.region}</td>
                    <td>{s.model}</td>
                    <td className="wm-mono">{s.moq}</td>
                    <td>{s.delivery}</td>
                    <td>{s.privateLabel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TABS: DISCOVER / PRODUCTS / SAVED */}
      {(tab === 'discover' || tab === 'products' || tab === 'saved') && (
        <>
          {/* Filter Toolbar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <AnimatedTabs
                value={viewMode}
                onChange={setViewMode}
                items={[
                  { key: 'grid', label: 'Grid' },
                  { key: 'list', label: 'List' },
                ]}
              />
              <span className="wm-meta" style={{ fontSize: '0.78rem' }}>
                {viewMode === 'grid' ? <LayoutGrid size={13} style={{ verticalAlign: -2, marginRight: 4 }} /> : <List size={13} style={{ verticalAlign: -2, marginRight: 4 }} />}
                {filteredOpps.length} opportunities · {activeMarket.country}
              </span>
            </div>

            <select
              className="wm-select"
              style={{ maxWidth: 195 }}
              value={sort}
              onChange={(e) => setSort(e.target.value as 'score' | 'margin' | 'competition')}
            >
              <option value="score">Sort: Opportunity score</option>
              <option value="margin">Sort: Est. margin</option>
              <option value="competition">Sort: Lower competition</option>
            </select>
          </div>

          <div className="wm-discover-layout">
            {/* Listings */}
            {filteredOpps.length === 0 ? (
              <div className="wm-card" style={{ textAlign: 'center', padding: 36 }}>
                <Mascot pose={2} size={74} style={{ margin: '0 auto 10px' }} />
                <div style={{ fontWeight: 500, marginBottom: 4 }}>No saved opportunities yet</div>
                <div className="wm-meta">Tap the heart icon on any opportunity to keep it here.</div>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns:
                    viewMode === 'grid' ? 'repeat(auto-fill, minmax(248px, 1fr))' : '1fr',
                  gap: 12,
                }}
              >
                {filteredOpps.map((opp) => {
                  const isSel = selected?.id === opp.id;
                  return (
                    <CursorSpotlight
                      key={opp.id}
                      tone="light"
                      onClick={() => setSelectedId(opp.id)}
                      className="wm-card"
                      style={{
                        cursor: 'pointer',
                        padding: 14,
                        borderColor: isSel ? 'var(--wm-green-mid)' : 'var(--wm-line)',
                        background: isSel ? '#f4fcf6' : '#fff',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                        <div style={{ minWidth: 0 }}>
                          <div className="wm-meta" style={{ fontSize: '0.7rem', marginBottom: 3 }}>
                            {opp.city} · {opp.category}
                          </div>
                          <h2 className="wm-card-title" style={{ fontSize: '0.9rem' }}>{opp.title}</h2>
                        </div>
                        <LiquidHeart storageKey={`opp:${opp.id}`} label={`Save ${opp.title}`} />
                      </div>

                      {/* Compact visual score bars */}
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6, margin: '12px 0' }}>
                        {[
                          { k: 'Score', v: opp.overall_score, col: '#15803d' },
                          { k: 'Demand', v: opp.metrics_json.scores.demand, col: '#22c55e' },
                          { k: 'Margin', v: opp.est_margin_pct, col: '#65a30d' },
                        ].map((m) => (
                          <div key={m.k} style={{ background: 'var(--wm-surface)', borderRadius: 8, padding: '6px 8px' }}>
                            <div style={{ fontSize: '0.64rem', color: 'var(--wm-muted)' }}>{m.k}</div>
                            <div className="wm-mono" style={{ fontSize: '0.92rem', color: m.col, fontWeight: 500 }}>
                              {m.k === 'Margin' ? `~${m.v}%` : m.v}
                            </div>
                          </div>
                        ))}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                          <span className={basisTagClass(opp.data_status)} style={{ fontSize: '0.66rem' }}>
                            {opp.data_status}
                          </span>
                          <span className="wm-mono wm-meta" style={{ fontSize: '0.72rem' }}>
                            {formatMoney(opp.price_min_cents)}–{formatMoney(opp.price_max_cents)}
                          </span>
                        </div>
                        <ButtonToProgress
                          loading={buildingId === opp.id}
                          loadingLabel="Building…"
                          className="wm-btn wm-btn-sm wm-btn-blue"
                          onClick={(e) => {
                            e.stopPropagation();
                            buildFromOpportunity(opp);
                          }}
                          label="Create"
                        />
                      </div>
                    </CursorSpotlight>
                  );
                })}
              </div>
            )}

            {/* Market Intelligence Detail Panel */}
            {selected && (
              <aside className="wm-card" style={{ position: 'sticky', top: 74, padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
                  <div>
                    <div className="wm-meta" style={{ fontSize: '0.72rem' }}>
                      {selected.city}, {selected.country} · {selected.confidence} confidence
                    </div>
                    <h3 className="wm-sec-title" style={{ marginTop: 2 }}>{selected.title}</h3>
                  </div>
                  <div className="wm-mono" style={{ fontSize: '1.3rem', color: 'var(--wm-green)', fontWeight: 500 }}>
                    {selected.overall_score}
                  </div>
                </div>

                {/* Panel Sub-tabs */}
                <div style={{ marginBottom: 14 }}>
                  <AnimatedTabs
                    stretch
                    value={detailTab}
                    onChange={setDetailTab}
                    items={[
                      { key: 'overview', label: 'Charts' },
                      { key: 'profit', label: 'Profit calc' },
                      { key: 'suppliers', label: 'Suppliers' },
                    ]}
                  />
                </div>

                {detailTab === 'overview' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    <OpportunityRadar scores={radarScores} />

                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 500, marginBottom: 6 }}>Price distribution</div>
                      <PriceDistributionChart
                        low={Math.round(selected.price_min_cents / 100)}
                        median={Math.round((selected.price_min_cents + selected.price_max_cents) / 200)}
                        high={Math.round(selected.price_max_cents / 100)}
                        suggested={Math.round((selected.price_min_cents + selected.price_max_cents) / 195)}
                        supplierCost={Math.max(4, Math.round(selected.price_min_cents / 320))}
                      />
                    </div>

                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 500, marginBottom: 6 }}>Seasonal cadence</div>
                      <SeasonalCalendar weights={[42, 46, 58, 68, 76, 86, 88, 82, 66, 58, 64, 72]} />
                    </div>
                  </div>
                )}

                {detailTab === 'profit' && (
                  <ProfitSimulator
                    defaultRetail={Math.max(24, Math.round((selected.price_min_cents + selected.price_max_cents) / 200))}
                    defaultSupplier={Math.max(5, Math.round(selected.price_min_cents / 320))}
                    defaultShipping={6}
                  />
                )}

                {detailTab === 'suppliers' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {SUPPLIER_COMPARISON.slice(0, 4).map((s) => (
                      <div key={s.platform} style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--wm-line)', fontSize: '0.78rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 500 }}>
                          <span>{s.platform}</span>
                          <span className="wm-meta" style={{ fontSize: '0.7rem' }}>{s.moq}</span>
                        </div>
                        <div className="wm-meta" style={{ fontSize: '0.72rem', marginTop: 2 }}>
                          {s.region} · {s.delivery}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ marginTop: 16 }}>
                  <ButtonToProgress
                    loading={buildingId === selected.id}
                    loadingLabel="Building store…"
                    className="wm-btn wm-btn-primary wm-btn-sm"
                    style={{ width: '100%', justifyContent: 'space-between' }}
                    onClick={() => buildFromOpportunity(selected)}
                    label={
                      <>
                        <span>Create store in {selected.city}</span>
                        <span className="wm-btn-arrow">
                          <ArrowRight size={13} />
                        </span>
                      </>
                    }
                  />
                </div>
              </aside>
            )}
          </div>
        </>
      )}
    </div>
  );
}
