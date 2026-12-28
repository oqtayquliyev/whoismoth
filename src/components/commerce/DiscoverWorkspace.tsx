'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  List,
  Lock,
  MapPin,
  Package,
  Radio,
  Search,
  Sparkles,
  TrendingDown,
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
import { matchProductMedia } from '@/lib/commerce/mediaMatch.ts';
import { LocationPicker } from '@/components/commerce/LocationPicker.tsx';
import { CountryFlagCircle } from '@/components/commerce/CountryFlagCircle.tsx';
import {
  CityComparisonMatrix,
  GeographicDemandMap,
  GlowingMetricCard,
  MultiLineTrendChart,
  OpportunityRadar,
  PriceDistributionChart,
  ProfitSimulator,
  ScoreBreakdownPanel,
  SeasonalCalendar,
  WORLD_MARKET_NODES,
} from '@/components/charts/DataViz.tsx';
import type { ScoreDimension } from '@/components/charts/DataViz.tsx';
import { Mascot } from '@/components/Mascot.tsx';
import {
  AnimatedTabs,
  ButtonToProgress,
  LiquidHeart,
} from '@/components/motion/MotionPrimitives.tsx';

type DiscoverTab = 'discover' | 'industries' | 'products' | 'trends' | 'suppliers' | 'saved';
type DetailTab = 'overview' | 'demand' | 'cities' | 'pricing' | 'suppliers' | 'profit';

interface PublicEntitlements {
  tier: string;
  isSignedIn: boolean;
  isTrialing: boolean;
  trialDaysLeft: number;
  maxDiscoverResults: number;
  maxTrendResults: number;
  canViewSupplierLinks: boolean;
  canViewCompetitorReport: boolean;
  canViewFullProfitModel: boolean;
  canBulkExport: boolean;
  canSaveOpportunities: boolean;
  canPublish: boolean;
  canCustomDomain: boolean;
  upgradePrompt: string;
}

interface OppDetailResponse {
  id: string;
  classification: string;
  confidence: string;
  sourceName: string;
  updatedAt: string;
  tabs: {
    demand: { unit: string; range: string; source: string; updatedAt: string; classification: string; series: number[] };
    pricing: {
      low: number;
      median: number;
      high: number;
      supplierCost: number;
      competitorSummary: { locked: boolean; note: string; channels: { channel: string; shareLabel: string; avgPrice: string }[] };
    };
    suppliers: { platform: string; region: string; model: string; moq: string; delivery: string; privateLabel: string; locked: boolean; url: string | null }[];
    profit: {
      locked: boolean;
      retailPrice: number;
      supplierCost: number;
      shippingCost: number;
      adCost: number | null;
      grossMarginPct: number;
      netProfitAmount: number | null;
      netMarginPct: number | null;
      taxPortion: number | null;
      paymentFee: number | null;
      returnsReserve: number | null;
    };
  };
}

interface IntelSourceRow {
  id: string;
  name: string;
  category: string;
  connected: boolean;
  statusLabel: string;
  envVar: string;
  note: string;
}

function basisTagClass(status: string) {
  if (status === 'Verified') return 'wm-tag wm-tag-ok';
  if (status === 'Estimated') return 'wm-tag wm-tag-blue';
  if (status === 'Insufficient data') return 'wm-tag';
  return 'wm-tag wm-tag-warn';
}

function honestTrendLabel(score: number, status: string) {
  if (status === 'Insufficient data') return 'Insufficient';
  if (score >= 76) return 'Est. high';
  if (score >= 58) return 'Stable';
  return 'Moderate';
}

function OpportunityThumb({ title, category }: { title: string; category: string }) {
  const media = matchProductMedia(`${title} ${category}`);
  if (media) {
    return (
      <div className="wm-opp-thumb" title={`${media.source} · ${media.rights}`}>
        <img src={media.url} alt={media.alt} loading="lazy" />
      </div>
    );
  }
  return (
    <div
      className="wm-opp-thumb"
      title="No authorized product photo matched yet — concept placeholder"
      style={{ flexDirection: 'column', gap: 2, color: '#b8ff00' }}
    >
      <Sparkles size={15} strokeWidth={1.6} />
      <span style={{ fontSize: '0.52rem', letterSpacing: '0.03em', color: 'rgba(255,255,255,0.62)', textTransform: 'uppercase' }}>
        Concept
      </span>
    </div>
  );
}

export function DiscoverWorkspace({
  initialOpportunities,
  initialQuery = '',
  isSignedIn = false,
  entitlements,
  autoCreateId = '',
  initialCountry = 'WW',
}: {
  initialOpportunities: MarketOpportunity[];
  regions?: { country: string; region: string; city: string }[];
  initialQuery?: string;
  isSignedIn?: boolean;
  entitlements?: PublicEntitlements;
  autoCreateId?: string;
  initialCountry?: string;
}) {
  const router = useRouter();
  const [tab, setTab] = useState<DiscoverTab>('discover');
  const [query, setQuery] = useState(initialQuery);
  const [countryCode, setCountryCode] = useState(initialCountry || 'WW');
  const [sort, setSort] = useState<'score' | 'margin' | 'competition'>('score');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [showMap, setShowMap] = useState(false);
  const [expandedSector, setExpandedSector] = useState<string>(INDUSTRY_CATALOG[0].id);
  const [sectorGroup, setSectorGroup] = useState<string>('All');
  const [sectorQuery, setSectorQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(autoCreateId || initialOpportunities[0]?.id || '');
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>('overview');
  const [detailData, setDetailData] = useState<OppDetailResponse | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [savedPersisted, setSavedPersisted] = useState(false);
  const [intelSources, setIntelSources] = useState<IntelSourceRow[]>([]);
  const [intelCheckedAt, setIntelCheckedAt] = useState<string>('');
  const autoCreatedRef = useRef(false);

  // Load saved bookmarks from localStorage immediately, then reconcile with DB if signed in
  useEffect(() => {
    const localIds = initialOpportunities
      .filter((o) => {
        try {
          return window.localStorage.getItem(`wm:like:opp:${o.id}`) === '1';
        } catch {
          return false;
        }
      })
      .map((o) => o.id);
    setSavedIds(localIds);

    fetch('/api/commerce/saved')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.persisted && Array.isArray(data.savedIds)) {
          setSavedPersisted(true);
          const merged = Array.from(new Set([...localIds, ...data.savedIds]));
          setSavedIds(merged);
        }
      })
      .catch(() => undefined);
  }, [initialOpportunities]);

  // Fetch honest external data source status when Trends tab opens
  useEffect(() => {
    if (tab !== 'trends' && intelSources.length > 0) return;
    fetch('/api/commerce/intel/sources')
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.sources) {
          setIntelSources(data.sources);
          setIntelCheckedAt(data.checkedAt || '');
        }
      })
      .catch(() => undefined);
  }, [tab, intelSources.length]);

  function handleToggleSave(oppId: string, next: boolean) {
    setSavedIds((prev) => (next ? Array.from(new Set([...prev, oppId])) : prev.filter((id) => id !== oppId)));
    fetch('/api/commerce/saved', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ opportunityId: oppId, saved: next }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.persisted) setSavedPersisted(true);
      })
      .catch(() => undefined);
  }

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

  // Auto-generate exact selected opportunity after returning from signup/login
  useEffect(() => {
    if (!autoCreateId || !isSignedIn || autoCreatedRef.current) return;
    const match = initialOpportunities.find((o) => o.id === autoCreateId);
    if (!match) return;
    autoCreatedRef.current = true;
    void buildFromOpportunity(match, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoCreateId, isSignedIn]);

  // Fetch server-gated 6-tab detail payload for selected opportunity
  useEffect(() => {
    if (!selected?.id) return;
    let cancelled = false;
    fetch(`/api/commerce/opportunities/${encodeURIComponent(selected.id)}/detail`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: OppDetailResponse | null) => {
        if (!cancelled && json) setDetailData(json);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  async function buildFromPrompt(promptText: string, key: string, countryOverride?: string) {
    const code = countryOverride || countryCode;
    const market = GLOBAL_MARKETS.find((m) => m.code === code) || GLOBAL_MARKETS[0];
    if (!isSignedIn) {
      const next = `/discover?q=${encodeURIComponent(promptText)}&country=${encodeURIComponent(market.code)}`;
      router.push(`/signup?next=${encodeURIComponent(next)}`);
      return;
    }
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

  async function buildFromOpportunity(opp: MarketOpportunity, skipAuthRedirect = false) {
    if (!isSignedIn && !skipAuthRedirect) {
      const next = `/discover?autocreate=${encodeURIComponent(opp.id)}&country=${encodeURIComponent(opp.country)}&city=${encodeURIComponent(opp.city)}`;
      router.push(`/signup?next=${encodeURIComponent(next)}`);
      return;
    }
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

  const scoreDimensions: ScoreDimension[] = selected
    ? [
        {
          label: 'Demand signal',
          value: selected.metrics_json.scores.demand,
          note: 'Relative category interest model (distinct from verified order volume).',
          basis: selected.data_status,
        },
        {
          label: 'Competition headroom',
          value: selected.metrics_json.scores.competition,
          note: 'Reflects crowding estimate across major storefront channels.',
          basis: 'Estimated',
          inverted: true,
        },
        {
          label: 'Margin potential',
          value: selected.metrics_json.scores.margin,
          note: 'Before ad spend and customer acquisition variance.',
          basis: 'Estimated',
        },
        {
          label: 'Shipping simplicity',
          value: selected.metrics_json.scores.shipping,
          note: 'Weights package compactness, fragility, and cross-border handling.',
          basis: 'Estimated',
        },
        {
          label: 'Repeat purchase',
          value: selected.metrics_json.scores.repeatPurchase,
          note: 'Replacement cycle or bundle expansion likelihood.',
          basis: 'AI hypothesis',
        },
        {
          label: 'Seasonality balance',
          value: selected.metrics_json.scores.seasonality,
          note: 'Higher score indicates steadier year-round purchase demand.',
          basis: 'Estimated',
        },
      ]
    : [];

  const selectedMedia = selected ? matchProductMedia(`${selected.title} ${selected.category}`) : null;

  return (
    <div className="wm-container" style={{ padding: '28px clamp(16px, 3.5vw, 32px) 76px' }}>
      {/* Sub-navigation */}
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
        <Link href="/trends" className="wm-discover-tab">
          <TrendingUp size={14} strokeWidth={1.75} />
          <span>Full Trends</span>
        </Link>
        <Link href="/dashboard" className="wm-discover-tab" style={{ marginLeft: 'auto' }}>
          <Briefcase size={14} strokeWidth={1.75} />
          <span>My Businesses</span>
        </Link>
      </nav>

      {/* Hero Search Area — outer wrapper stays overflow: visible so LocationPicker popover never clips! */}
      <div
        style={{
          position: 'relative',
          zIndex: 20,
          borderRadius: 20,
          padding: 'clamp(22px, 3vw, 30px)',
          color: '#fff',
          marginBottom: 20,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          gap: 18,
          alignItems: 'center',
          border: '1px solid rgba(184, 255, 0, 0.14)',
        }}
      >
        {/* Dedicated clipped grain + gradient background layer */}
        <div
          aria-hidden="true"
          className="wm-grain-surface"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 20,
            background:
              'radial-gradient(ellipse 70% 84% at 88% 12%, rgba(184,255,0,0.22), rgba(22,163,74,0.12) 42%, rgba(5,9,6,0.98) 76%)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />

        <div style={{ minWidth: 0, position: 'relative', zIndex: 2 }}>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.5vw, 1.95rem)', fontWeight: 300, letterSpacing: '-0.03em', marginBottom: 4 }}>
            Discover what the world needs next.
          </h1>
          <p style={{ fontSize: '0.84rem', fontWeight: 300, color: 'rgba(255,255,255,0.68)', margin: '0 0 14px', maxWidth: 560 }}>
            Explore global markets, 50 industries, and niche opportunities with transparent confidence labels.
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

            <LocationPicker value={countryCode} onChange={setCountryCode} tone="dark" />

            <button
              type="button"
              onClick={() => setShowMap((v) => !v)}
              className="wm-btn wm-btn-sm"
              style={{
                height: 40,
                borderRadius: 10,
                background: showMap ? '#b8ff00' : 'rgba(255,255,255,0.08)',
                borderColor: showMap ? '#b8ff00' : 'rgba(255,255,255,0.18)',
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
                  border: '1px solid rgba(255,255,255,0.15)',
                  background: 'rgba(255,255,255,0.04)',
                  color: 'rgba(255,255,255,0.74)',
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

        <div className="wm-hero-mascot-left" style={{ display: 'flex', position: 'relative', zIndex: 2 }}>
          <Mascot pose={9} size={96} float />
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
                    borderColor: sectorGroup === g ? 'var(--wm-green-bright)' : 'var(--wm-line)',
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
                                  className="wm-btn-luminous wm-btn-luminous-sm"
                                  style={{ height: 24, fontSize: '0.68rem', padding: '0 10px' }}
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          {/* Luminous Glowing Curve Trio (image_e89db17a.png aesthetic) */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            <GlowingMetricCard
              label="Avg. niche score"
              value={String(
                Math.round(
                  initialOpportunities.reduce((sum, o) => sum + o.overall_score, 0) /
                    Math.max(1, initialOpportunities.length),
                ),
              )}
              subtitle="Normalized 0–100 benchmark model"
              updatedLabel="Model snapshot"
              series={{
                Weekly: { points: [38, 44, 42, 58, 86, 54, 40, 36, 44], peakIndex: 4 },
                Monthly: { points: [24, 34, 28, 40, 92, 52, 32, 26, 34], peakIndex: 4 },
                Yearly: { points: [32, 42, 54, 62, 74, 88, 70, 58, 66], peakIndex: 5 },
              }}
            />
            <GlowingMetricCard
              label="Est. gross margin"
              value={`~${Math.round(
                initialOpportunities.reduce((sum, o) => sum + o.est_margin_pct, 0) /
                  Math.max(1, initialOpportunities.length),
              )}%`}
              subtitle="Before ad spend & returns variance"
              updatedLabel="Benchmark estimate"
              defaultRange="Weekly"
              series={{
                Weekly: { points: [28, 36, 44, 64, 88, 60, 42, 34, 38], peakIndex: 4 },
                Monthly: { points: [22, 30, 38, 52, 84, 58, 38, 30, 36], peakIndex: 4 },
                Yearly: { points: [30, 34, 48, 58, 68, 78, 86, 62, 68], peakIndex: 6 },
              }}
            />
            <GlowingMetricCard
              label="Tracked sectors"
              value="50"
              subtitle="Worldwide taxonomy ready for live feeds"
              updatedLabel="Live registry"
              showArrow={false}
              defaultRange="Yearly"
              series={{
                Weekly: { points: [24, 30, 42, 52, 74, 62, 48, 42, 46], peakIndex: 4 },
                Monthly: { points: [20, 28, 36, 48, 76, 86, 64, 48, 54], peakIndex: 5 },
                Yearly: { points: [18, 28, 40, 52, 64, 78, 94, 72, 80], peakIndex: 6 },
              }}
            />
          </div>

          <GeographicDemandMap selectedCode={countryCode} onSelect={setCountryCode} />

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
            <MultiLineTrendChart
              title="Search interest over time"
              subtitle="Global benchmark categories · Relative scale 0–100"
              series={[
                { name: 'Home organization', color: '#b8ff00', values: [38, 44, 52, 60, 68, 76, 84] },
                { name: 'Pet travel gear', color: '#22c55e', values: [32, 39, 48, 56, 65, 72, 79] },
                { name: 'Standing desk', color: '#4ade80', values: [42, 46, 51, 58, 62, 69, 74] },
              ]}
              labels={['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul']}
              tone="dark"
              sourceNote="Estimated · Normalized relative scale (0–100), not actual sales · Updated Dec 2026"
            />
            <div className="wm-card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12, border: 0, background: '#f8faf8' }}>
              <div>
                <h2 className="wm-sec-title" style={{ marginBottom: 4 }}>Seasonal demand calendar</h2>
                <div className="wm-meta">Annual cadence for travel &amp; outdoor categories</div>
              </div>
              <SeasonalCalendar
                weights={[40, 44, 56, 68, 82, 92, 95, 88, 62, 50, 58, 70]}
                note="Estimated seasonality index — verify local holidays for your target market."
              />
              <Link href="/opportunities" className="wm-cta-solid wm-cta-solid-sm" style={{ alignSelf: 'flex-start' }}>
                <span>Browse Opportunities</span>
                <ArrowRight size={13} />
              </Link>
            </div>
          </div>

          {/* Honest External Data Source Freshness Panel */}
          <div className="wm-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <Radio size={15} color="#15803d" />
                <h2 className="wm-sec-title">Research data sources</h2>
              </div>
              <span className="wm-meta" style={{ fontSize: '0.72rem' }}>
                {intelCheckedAt ? `Checked ${new Date(intelCheckedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : 'Checking connections…'}
              </span>
            </div>
            <div className="wm-table-wrap">
              <table className="wm-table" style={{ fontSize: '0.78rem' }}>
                <thead>
                  <tr>
                    <th>Source</th>
                    <th>Type</th>
                    <th>Status</th>
                    <th>Coverage note</th>
                  </tr>
                </thead>
                <tbody>
                  {intelSources.map((s) => (
                    <tr key={s.id}>
                      <td style={{ fontWeight: 500, color: 'var(--wm-obsidian)' }}>{s.name}</td>
                      <td className="wm-meta" style={{ fontSize: '0.74rem' }}>{s.category}</td>
                      <td>
                        <span className={s.connected ? 'wm-tag wm-tag-ok' : 'wm-tag'} style={{ fontSize: '0.68rem' }}>
                          {s.statusLabel}
                        </span>
                      </td>
                      <td className="wm-meta" style={{ fontSize: '0.74rem' }}>{s.note}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
              <div className="wm-meta">Compare sourcing channels and estimated landed-cost factors before ordering a sample.</div>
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
                {savedPersisted ? ' · Synced' : ''}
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
                    viewMode === 'grid' ? 'repeat(auto-fill, minmax(264px, 1fr))' : '1fr',
                  gap: 12,
                }}
              >
                {filteredOpps.map((opp) => {
                  const isSel = selected?.id === opp.id;
                  const media = matchProductMedia(`${opp.title} ${opp.category}`);
                  const estRetail = Math.round((opp.price_min_cents + opp.price_max_cents) / 200);
                  const estCost = Math.max(4, Math.round(opp.price_min_cents / 320));
                  const rising = opp.metrics_json.scores.demand >= 58;
                  return (
                    <div
                      key={opp.id}
                      onClick={() => setSelectedId(opp.id)}
                      className="wm-opp-card"
                      data-selected={isSel}
                    >
                      {/* Top row: Thumbnail + Title + Circular Flag + Location + LiquidHeart */}
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 11 }}>
                        <OpportunityThumb title={opp.title} category={opp.category} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.68rem', color: 'var(--wm-muted)', marginBottom: 3 }}>
                            <CountryFlagCircle code={opp.country} size={15} title={opp.country} />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {opp.city} · {opp.category}
                            </span>
                          </div>
                          <h2 className="wm-card-title" style={{ fontSize: '0.9rem', lineHeight: 1.25 }}>
                            {opp.title}
                          </h2>
                          {tab === 'products' && (
                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.64rem', color: media ? 'var(--wm-green)' : 'var(--wm-muted)', marginTop: 3 }}>
                              <ImageIcon size={10} />
                              <span>{media ? 'Local preview asset' : 'Needs approved photo'}</span>
                            </div>
                          )}
                        </div>
                        <LiquidHeart
                          storageKey={`opp:${opp.id}`}
                          label={`Save ${opp.title}`}
                          controlledLiked={savedIds.includes(opp.id)}
                          onToggle={(next) => handleToggleSave(opp.id, next)}
                        />
                      </div>

                      {/* What / Where / How Much: Est. Retail, Est. Cost, Gross Margin */}
                      <div className="wm-opp-metrics-grid">
                        <div className="wm-opp-metric">
                          <span style={{ fontSize: '0.62rem', color: 'var(--wm-muted)' }}>Est. retail</span>
                          <span className="wm-mono" style={{ fontSize: '0.9rem', color: 'var(--wm-obsidian)', fontWeight: 500 }}>
                            ${estRetail}
                          </span>
                          <span style={{ fontSize: '0.58rem', color: 'var(--wm-muted)' }}>Cost ~${estCost}</span>
                        </div>
                        <div className="wm-opp-metric">
                          <span style={{ fontSize: '0.62rem', color: 'var(--wm-muted)' }}>Gross margin</span>
                          <span className="wm-mono" style={{ fontSize: '0.9rem', color: '#15803d', fontWeight: 500 }}>
                            ~{opp.est_margin_pct}%
                          </span>
                          <span style={{ fontSize: '0.58rem', color: 'var(--wm-muted)' }}>Estimate</span>
                        </div>
                        <div className="wm-opp-metric">
                          <span style={{ fontSize: '0.62rem', color: 'var(--wm-muted)' }}>Trend</span>
                          <span
                            className="wm-mono"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 2,
                              fontSize: '0.82rem',
                              color: rising ? '#15803d' : '#dc2626',
                              fontWeight: 500,
                            }}
                          >
                            {rising ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                            {opp.metrics_json.scores.demand}
                          </span>
                          <span style={{ fontSize: '0.58rem', color: 'var(--wm-muted)' }}>
                            {honestTrendLabel(opp.metrics_json.scores.demand, opp.data_status)}
                          </span>
                        </div>
                      </div>

                      {/* Bottom row: Confidence + Comp + Actions */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', gap: 5, alignItems: 'center', minWidth: 0 }}>
                          <span className={basisTagClass(opp.data_status)} style={{ fontSize: '0.62rem' }}>
                            {opp.data_status}
                          </span>
                          <span className="wm-tag" style={{ fontSize: '0.62rem' }}>
                            {opp.competition_label}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <button
                            type="button"
                            className="wm-btn wm-btn-sm wm-btn-ghost"
                            style={{ height: 26, padding: '0 8px', fontSize: '0.68rem' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedId(opp.id);
                              setDetailTab('overview');
                            }}
                          >
                            Details
                          </button>
                          <ButtonToProgress
                            loading={buildingId === opp.id}
                            loadingLabel="Building…"
                            className="wm-btn-luminous wm-btn-luminous-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              buildFromOpportunity(opp);
                            }}
                            label="Create store"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* 6-Tab Market Intelligence Detail Panel */}
            {selected && (
              <aside className="wm-card" style={{ position: 'sticky', top: 74, padding: 18 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, marginBottom: 12 }}>
                  <OpportunityThumb title={selected.title} category={selected.category} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="wm-meta" style={{ fontSize: '0.7rem', display: 'flex', alignItems: 'center', gap: 5 }}>
                      <CountryFlagCircle code={selected.country} size={14} title={selected.country} />
                      <span>{selected.city}, {selected.country} · {selected.confidence} confidence</span>
                    </div>
                    <h3 className="wm-sec-title" style={{ marginTop: 2 }}>{selected.title}</h3>
                    <div className="wm-meta" style={{ fontSize: '0.66rem', marginTop: 2 }}>
                      {selected.data_status} · {selected.source_name}
                    </div>
                  </div>
                  <div className="wm-mono" style={{ fontSize: '1.3rem', color: 'var(--wm-green)', fontWeight: 500 }}>
                    {selected.overall_score}
                  </div>
                </div>

                {/* 6 Panel Sub-tabs: Overview, Demand, Cities, Pricing, Suppliers, Profit */}
                <div style={{ marginBottom: 14, overflowX: 'auto' }}>
                  <AnimatedTabs
                    stretch
                    value={detailTab}
                    onChange={setDetailTab}
                    items={[
                      { key: 'overview', label: 'Overview' },
                      { key: 'demand', label: 'Demand' },
                      { key: 'cities', label: 'Cities' },
                      { key: 'pricing', label: 'Pricing' },
                      { key: 'suppliers', label: 'Suppliers' },
                      { key: 'profit', label: 'Profit' },
                    ]}
                  />
                </div>

                {detailTab === 'overview' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                    <GlowingMetricCard
                      compact
                      label="Opportunity score"
                      value={String(selected.overall_score)}
                      subtitle={`${selected.city} · ${selected.data_status}`}
                      updatedLabel={`Updated ${selected.source_date}`}
                      showArrow={false}
                      series={{
                        Weekly: { points: [28, 34, 42, 58, selected.overall_score, 54, 38, 32, 36], peakIndex: 4 },
                        Monthly: { points: [20, 28, 24, 38, selected.overall_score + 4, 48, 30, 24, 28], peakIndex: 4 },
                        Yearly: { points: [26, 36, 48, 56, 68, Math.min(96, selected.overall_score + 6), 62, 50, 58], peakIndex: 5 },
                      }}
                    />
                    <OpportunityRadar scores={radarScores} />
                    <ScoreBreakdownPanel
                      dimensions={scoreDimensions}
                      confidence={selected.confidence}
                      overallScore={selected.overall_score}
                    />
                  </div>
                )}

                {detailTab === 'demand' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <MultiLineTrendChart
                      title="Demand interest index (12m)"
                      subtitle={`${detailData?.tabs.demand.unit || 'Relative index (0–100)'} · ${detailData?.tabs.demand.classification || selected.data_status}`}
                      series={[
                        {
                          name: selected.city,
                          color: '#22c55e',
                          values: detailData?.tabs.demand.series.slice(-7) || [42, 48, 54, 62, 68, 72, 76],
                        },
                      ]}
                      labels={['M1', 'M2', 'M3', 'M4', 'M5', 'M6', 'M7']}
                      tone="dark"
                      sourceNote={`${detailData?.sourceName || selected.source_name} · ${selected.confidence} confidence · Updated ${selected.source_date}`}
                    />
                    <div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 500, marginBottom: 6 }}>Seasonal cadence</div>
                      <SeasonalCalendar
                        weights={[42, 46, 58, 68, 76, 86, 88, 82, 66, 58, 64, 72]}
                        note="Estimated seasonality index — verify local holidays."
                      />
                    </div>
                  </div>
                )}

                {detailTab === 'cities' && (
                  <CityComparisonMatrix
                    activeCity={selected.city}
                    category={selected.category}
                    baseScore={selected.overall_score}
                    baseMargin={selected.est_margin_pct}
                  />
                )}

                {detailTab === 'pricing' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <PriceDistributionChart
                      low={Math.round(selected.price_min_cents / 100)}
                      median={Math.round((selected.price_min_cents + selected.price_max_cents) / 200)}
                      high={Math.round(selected.price_max_cents / 100)}
                      suggested={Math.round((selected.price_min_cents + selected.price_max_cents) / 195)}
                      supplierCost={Math.max(4, Math.round(selected.price_min_cents / 320))}
                    />
                    {detailData?.tabs.pricing.competitorSummary.locked ? (
                      <div style={{ padding: 12, borderRadius: 12, background: '#f4fcf6', border: '1px solid #bbf7d0', fontSize: '0.76rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500, color: '#14532d', marginBottom: 4 }}>
                          <Lock size={13} />
                          <span>Competitor report locked</span>
                        </div>
                        <div className="wm-meta" style={{ fontSize: '0.72rem', marginBottom: 8 }}>
                          {detailData.tabs.pricing.competitorSummary.note}
                        </div>
                        <Link href={isSignedIn ? '/pricing' : '/signup?next=/discover'} className="wm-btn wm-btn-sm wm-btn-blue">
                          Unlock with a plan
                        </Link>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        <div className="wm-meta" style={{ fontSize: '0.7rem' }}>
                          {detailData?.tabs.pricing.competitorSummary.note}
                        </div>
                        {(detailData?.tabs.pricing.competitorSummary.channels || []).map((ch) => (
                          <div key={ch.channel} style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 10px', borderRadius: 8, border: '1px solid var(--wm-line)', fontSize: '0.76rem' }}>
                            <span>{ch.channel}</span>
                            <span className="wm-mono">{ch.avgPrice}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'suppliers' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="wm-meta" style={{ fontSize: '0.7rem', marginBottom: 2 }}>
                      Gross margin omits shipping, duties, payment fees, returns, and ads.
                    </div>
                    {(detailData?.tabs.suppliers || SUPPLIER_COMPARISON.slice(0, 4).map((s) => ({ ...s, locked: !entitlements?.canViewSupplierLinks, url: null }))).map((s) => (
                      <div key={s.platform} style={{ padding: '9px 10px', borderRadius: 10, border: '1px solid var(--wm-line)', fontSize: '0.78rem' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 500 }}>
                          <span>{s.platform}</span>
                          <span className="wm-meta" style={{ fontSize: '0.7rem' }}>{s.moq}</span>
                        </div>
                        <div className="wm-meta" style={{ fontSize: '0.72rem', marginTop: 2 }}>
                          {s.region} · {s.delivery}
                        </div>
                        {s.locked && (
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.68rem', color: '#15803d', marginTop: 4 }}>
                            <Lock size={11} /> Supplier links unlock on free trial
                          </div>
                        )}
                      </div>
                    ))}
                    {!entitlements?.canViewSupplierLinks && (
                      <Link href={isSignedIn ? '/pricing' : '/signup?next=/discover'} className="wm-btn wm-btn-sm wm-btn-blue" style={{ alignSelf: 'flex-start', marginTop: 2 }}>
                        Unlock supplier details
                      </Link>
                    )}
                  </div>
                )}

                {detailTab === 'profit' && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {detailData?.tabs.profit.locked ? (
                      <div style={{ padding: 14, borderRadius: 12, background: '#f4fcf6', border: '1px solid #bbf7d0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 500, fontSize: '0.84rem', color: '#14532d', marginBottom: 4 }}>
                          <Lock size={14} /> Full net-profit model locked
                        </div>
                        <div className="wm-meta" style={{ fontSize: '0.74rem', marginBottom: 10 }}>
                          Est. gross margin is ~{selected.est_margin_pct}%. Sign up free to model duties, returns, ad spend, and payment fees.
                        </div>
                        <Link href={isSignedIn ? '/pricing' : '/signup?next=/discover'} className="wm-btn wm-btn-sm wm-btn-blue">
                          Unlock profit calculator
                        </Link>
                      </div>
                    ) : (
                      <ProfitSimulator
                        defaultRetail={Math.max(24, Math.round((selected.price_min_cents + selected.price_max_cents) / 200))}
                        defaultSupplier={Math.max(5, Math.round(selected.price_min_cents / 320))}
                        defaultShipping={6}
                      />
                    )}
                  </div>
                )}

                <div style={{ marginTop: 16 }}>
                  <ButtonToProgress
                    loading={buildingId === selected.id}
                    loadingLabel="Building store…"
                    className="wm-btn-luminous"
                    style={{ width: '100%', justifyContent: 'space-between' }}
                    onClick={() => buildFromOpportunity(selected)}
                    label={
                      <>
                        <span>Create store in {selected.city}</span>
                        <ArrowRight size={14} strokeWidth={2} />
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
