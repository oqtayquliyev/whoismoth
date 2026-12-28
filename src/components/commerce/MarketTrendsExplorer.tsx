'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Lock,
  Search,
  SlidersHorizontal,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import { CountryFlagCircle } from './CountryFlagCircle.tsx';
import { ButtonToProgress } from '@/components/motion/MotionPrimitives.tsx';

interface TrendItem {
  id: string;
  title: string;
  industryId: string;
  industry: string;
  sector: string;
  category: string;
  targetCustomer: string;
  countryCode: string;
  countryName: string;
  city: string;
  currencySymbol: string;
  estRetailPrice: number;
  estSupplierCost: number;
  grossMarginPct: number;
  netProfitAmount: number | null;
  netMarginPct: number | null;
  demandGrowthPct: number;
  demandLabel: string;
  competitionLabel: string;
  supplierCountry: string;
  supplierAvailability: string;
  seasonality: string;
  yearRound: boolean;
  dropshipping: boolean;
  privateLabel: boolean;
  opportunityScore: number;
  confidence: string;
  classification: string;
  sourceName: string;
  updatedAt: string;
  trendSeries12m: number[];
  supplierChannelPreview: string;
  supplierUrlLocked: boolean;
}

interface TrendsResponse {
  items: TrendItem[];
  totalMatching: number;
  lockedCount: number;
  entitlements: {
    tier: string;
    isSignedIn: boolean;
    canViewSupplierLinks: boolean;
    canViewFullProfitModel: boolean;
    upgradePrompt: string;
  };
  facets: {
    countries: { iso2: string; name: string; cities: string[] }[];
    industries: { id: string; name: string; group: string }[];
    supplierCountries: string[];
  };
  dataNote: string;
}

function Sparkline({ values, positive }: { values: number[]; positive: boolean }) {
  const w = 88;
  const h = 26;
  const max = Math.max(...values, 1);
  const min = Math.min(...values, 0);
  const span = Math.max(1, max - min);
  const pts = values
    .map((v, i) => `${((i / Math.max(1, values.length - 1)) * w).toFixed(1)},${(h - 3 - ((v - min) / span) * (h - 6)).toFixed(1)}`)
    .join(' ');
  const stroke = positive ? '#16a34a' : '#dc2626';
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <polyline fill="none" stroke={stroke} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" points={pts} />
    </svg>
  );
}

function classBadge(cls: string) {
  if (cls === 'Verified' || cls === 'Observed') return 'wm-tag wm-tag-ok';
  if (cls === 'Estimated') return 'wm-tag wm-tag-blue';
  if (cls === 'Insufficient data') return 'wm-tag';
  return 'wm-tag wm-tag-warn';
}

export function MarketTrendsExplorer({ isSignedIn }: { isSignedIn: boolean }) {
  const router = useRouter();
  const [data, setData] = useState<TrendsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState(true);

  const [q, setQ] = useState('');
  const [country, setCountry] = useState('WW');
  const [city, setCity] = useState('');
  const [industry, setIndustry] = useState('all');
  const [category, setCategory] = useState('');
  const [competition, setCompetition] = useState('all');
  const [supplierCountry, setSupplierCountry] = useState('all');
  const [seasonality, setSeasonality] = useState('all');
  const [minGrowth, setMinGrowth] = useState('-100');
  const [minMargin, setMinMargin] = useState('0');
  const [yearRound, setYearRound] = useState(false);
  const [dropshipping, setDropshipping] = useState(false);
  const [privateLabel, setPrivateLabel] = useState(false);
  const [sort, setSort] = useState('score');

  useEffect(() => {
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (country !== 'WW') params.set('country', country);
    if (city.trim()) params.set('city', city.trim());
    if (industry !== 'all') params.set('industry', industry);
    if (category.trim()) params.set('category', category.trim());
    if (competition !== 'all') params.set('competition', competition);
    if (supplierCountry !== 'all') params.set('supplierCountry', supplierCountry);
    if (seasonality !== 'all') params.set('seasonality', seasonality);
    if (minGrowth !== '-100') params.set('minGrowth', minGrowth);
    if (minMargin !== '0') params.set('minMargin', minMargin);
    if (yearRound) params.set('yearRound', '1');
    if (dropshipping) params.set('dropshipping', '1');
    if (privateLabel) params.set('privateLabel', '1');
    params.set('sort', sort);

    let cancelled = false;
    setLoading(true);
    fetch(`/api/commerce/trends?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json: TrendsResponse | null) => {
        if (!cancelled && json) setData(json);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [q, country, city, industry, category, competition, supplierCountry, seasonality, minGrowth, minMargin, yearRound, dropshipping, privateLabel, sort]);

  async function handleCreateStore(item: TrendItem) {
    if (!isSignedIn) {
      const nextUrl = `/discover?q=${encodeURIComponent(item.title)}&country=${encodeURIComponent(item.countryCode)}`;
      router.push(`/signup?next=${encodeURIComponent(nextUrl)}`);
      return;
    }
    setBuildingId(item.id);
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${item.title} store for ${item.targetCustomer} in ${item.city}, ${item.countryName}`,
          entryMode: 'discover',
          country: item.countryCode,
          region: item.countryName,
          city: item.city,
        }),
      });
      const json = await res.json();
      if (res.ok && json.business?.id) router.push(`/studio/${json.business.id}`);
      else setBuildingId(null);
    } catch {
      setBuildingId(null);
    }
  }

  function resetFilters() {
    setQ('');
    setCountry('WW');
    setCity('');
    setIndustry('all');
    setCategory('');
    setCompetition('all');
    setSupplierCountry('all');
    setSeasonality('all');
    setMinGrowth('-100');
    setMinMargin('0');
    setYearRound(false);
    setDropshipping(false);
    setPrivateLabel(false);
    setSort('score');
  }

  return (
    <div className="wm-container" style={{ padding: '28px clamp(16px, 3.5vw, 32px) 84px' }}>
      {/* Header */}
      <div
        className="wm-grain-surface"
        style={{
          borderRadius: 20,
          padding: 'clamp(22px, 3.5vw, 32px)',
          marginBottom: 18,
          color: '#fff',
          background:
            'radial-gradient(ellipse 70% 85% at 88% 18%, rgba(34,197,94,0.34), rgba(13,92,45,0.28) 44%, #061b0e 78%)',
          border: '1px solid rgba(74, 222, 128, 0.2)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 14, flexWrap: 'wrap', marginBottom: 16 }}>
          <div>
            <h1 style={{ fontSize: 'clamp(1.55rem, 2.8vw, 2.15rem)', fontWeight: 300, letterSpacing: '-0.03em', margin: 0 }}>
              Market Trends Explorer
            </h1>
            <p style={{ fontSize: '0.84rem', fontWeight: 300, color: 'rgba(255,255,255,0.72)', margin: '6px 0 0' }}>
              Compare niche demand, gross margin vs. net profit, competition, and sourcing across regions.
            </p>
          </div>
          <Link href="/discover" style={{ color: '#b8ff00', fontSize: '0.8rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <span>Discover view</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: '1 1 260px', display: 'flex', alignItems: 'center', gap: 8, background: '#fff', borderRadius: 10, padding: '0 12px', height: 40 }}>
            <Search size={15} color="#5b695e" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search niche, product, city, or customer…"
              style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', fontSize: '0.85rem', color: '#0a120b', background: 'transparent' }}
            />
          </div>

          <select
            className="wm-select"
            style={{ width: 210, height: 40, background: 'rgba(255,255,255,0.1)', color: '#fff', borderColor: 'rgba(255,255,255,0.22)' }}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort trends"
          >
            <option value="score" style={{ color: '#0a120b' }}>Sort: Opportunity score</option>
            <option value="growth" style={{ color: '#0a120b' }}>Sort: Fastest growing</option>
            <option value="margin" style={{ color: '#0a120b' }}>Sort: Highest est. margin</option>
            <option value="competition" style={{ color: '#0a120b' }}>Sort: Lowest competition</option>
            <option value="supply" style={{ color: '#0a120b' }}>Sort: Best supplier availability</option>
            <option value="newest" style={{ color: '#0a120b' }}>Sort: Newest discoveries</option>
          </select>

          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            className="wm-btn wm-btn-sm"
            style={{
              height: 40,
              borderRadius: 10,
              background: showFilters ? '#b8ff00' : 'rgba(255,255,255,0.1)',
              color: showFilters ? '#052010' : '#fff',
              borderColor: showFilters ? '#b8ff00' : 'rgba(255,255,255,0.22)',
            }}
          >
            <SlidersHorizontal size={14} />
            <span>Filters</span>
          </button>
        </div>
      </div>

      {/* 12-Filter Panel */}
      {showFilters && (
        <div className="wm-card" style={{ marginBottom: 16, padding: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 10 }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              Country
              <select className="wm-select" value={country} onChange={(e) => setCountry(e.target.value)}>
                {(data?.facets.countries || [{ iso2: 'WW', name: 'Worldwide' }]).map((c) => (
                  <option key={c.iso2} value={c.iso2}>{c.name}</option>
                ))}
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              City
              <input className="wm-input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="e.g. Munich" />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              Industry
              <select className="wm-select" value={industry} onChange={(e) => setIndustry(e.target.value)}>
                <option value="all">All industries (50)</option>
                {(data?.facets.industries || []).map((ind) => (
                  <option key={ind.id} value={ind.id}>{ind.name}</option>
                ))}
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              Category
              <input className="wm-input" value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Lighting" />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              Demand growth
              <select className="wm-select" value={minGrowth} onChange={(e) => setMinGrowth(e.target.value)}>
                <option value="-100">Any growth</option>
                <option value="0">0% or rising</option>
                <option value="10">+10% or higher</option>
                <option value="20">+20% or higher</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              Competition
              <select className="wm-select" value={competition} onChange={(e) => setCompetition(e.target.value)}>
                <option value="all">Any competition</option>
                <option value="low">Low</option>
                <option value="moderate">Moderate</option>
                <option value="high">High</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              Est. gross margin
              <select className="wm-select" value={minMargin} onChange={(e) => setMinMargin(e.target.value)}>
                <option value="0">Any margin</option>
                <option value="55">55%+</option>
                <option value="65">65%+</option>
                <option value="72">72%+</option>
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              Supplier country
              <select className="wm-select" value={supplierCountry} onChange={(e) => setSupplierCountry(e.target.value)}>
                <option value="all">Any hub</option>
                {(data?.facets.supplierCountries || []).map((sc) => (
                  <option key={sc} value={sc}>{sc}</option>
                ))}
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: '0.72rem', color: 'var(--wm-muted)' }}>
              Seasonality
              <select className="wm-select" value={seasonality} onChange={(e) => setSeasonality(e.target.value)}>
                <option value="all">All seasons</option>
                <option value="year-round">Year-round</option>
                <option value="mar">Spring peak</option>
                <option value="may">Summer peak</option>
                <option value="nov">Q4 / Holiday</option>
              </select>
            </label>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10, marginTop: 12, paddingTop: 12, borderTop: '1px solid #eef2ee' }}>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', fontSize: '0.78rem', color: 'var(--wm-ink-2)' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={yearRound} onChange={(e) => setYearRound(e.target.checked)} />
                Year-round demand
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={dropshipping} onChange={(e) => setDropshipping(e.target.checked)} />
                Dropshipping friendly
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                <input type="checkbox" checked={privateLabel} onChange={(e) => setPrivateLabel(e.target.checked)} />
                Private label
              </label>
            </div>
            <button type="button" onClick={resetFilters} className="wm-btn wm-btn-sm wm-btn-ghost">
              Reset filters
            </button>
          </div>
        </div>
      )}

      {/* Results Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
        <div className="wm-meta" style={{ fontSize: '0.8rem' }}>
          {loading
            ? 'Loading trends…'
            : `${data?.items.length ?? 0} of ${data?.totalMatching ?? 0} matching opportunities`}
          {data?.dataNote ? ` · Estimated benchmark model` : ''}
        </div>
        <span className="wm-tag" style={{ fontSize: '0.68rem' }}>
          Access: {data?.entitlements.tier === 'anon' ? 'Public preview' : data?.entitlements.tier}
        </span>
      </div>

      {/* Trends Table */}
      <div className="wm-card" style={{ padding: 0, overflow: 'hidden' }}>
        <div className="wm-table-wrap">
          <table className="wm-table" style={{ fontSize: '0.8rem' }}>
            <thead>
              <tr>
                <th>Product niche</th>
                <th>Market</th>
                <th>Est. price / cost</th>
                <th>Gross / Net</th>
                <th>Trend (12m)</th>
                <th>Comp.</th>
                <th>State</th>
                <th style={{ textAlign: 'right' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {(data?.items || []).map((item) => {
                const rising = item.demandGrowthPct >= 0;
                return (
                  <tr key={item.id}>
                    <td style={{ minWidth: 210 }}>
                      <div style={{ fontWeight: 500, color: 'var(--wm-obsidian)' }}>{item.title}</div>
                      <div className="wm-meta" style={{ fontSize: '0.7rem' }}>
                        {item.industry} · {item.category}
                      </div>
                    </td>
                    <td style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                        <CountryFlagCircle code={item.countryCode} size={18} title={item.countryName} />
                        <div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--wm-obsidian)' }}>{item.city}</div>
                          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>{item.countryCode}</div>
                        </div>
                      </div>
                    </td>
                    <td className="wm-mono" style={{ whiteSpace: 'nowrap' }}>
                      <div>{item.currencySymbol}{item.estRetailPrice}</div>
                      <div className="wm-meta" style={{ fontSize: '0.68rem' }}>Cost {item.currencySymbol}{item.estSupplierCost}</div>
                    </td>
                    <td className="wm-mono" style={{ whiteSpace: 'nowrap' }}>
                      <div style={{ color: '#15803d', fontWeight: 500 }}>~{item.grossMarginPct}% gross</div>
                      {item.netMarginPct !== null ? (
                        <div className="wm-meta" style={{ fontSize: '0.68rem' }}>~{item.netMarginPct}% net</div>
                      ) : (
                        <div className="wm-meta" style={{ fontSize: '0.66rem', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                          <Lock size={10} /> Net locked
                        </div>
                      )}
                    </td>
                    <td>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                        <Sparkline values={item.trendSeries12m} positive={rising} />
                        <span
                          className="wm-mono"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 2,
                            fontSize: '0.74rem',
                            color: rising ? '#15803d' : '#dc2626',
                            fontWeight: 500,
                          }}
                        >
                          {rising ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
                          {rising ? '+' : ''}
                          {item.demandGrowthPct}%
                        </span>
                      </div>
                    </td>
                    <td>
                      <span className="wm-tag" style={{ fontSize: '0.68rem' }}>{item.competitionLabel}</span>
                    </td>
                    <td>
                      <span className={classBadge(item.classification)} style={{ fontSize: '0.66rem' }}>
                        {item.classification}
                      </span>
                    </td>
                    <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                      <ButtonToProgress
                        loading={buildingId === item.id}
                        loadingLabel="…"
                        className="wm-btn-luminous wm-btn-luminous-sm"
                        style={{ height: 28, padding: '0 12px', fontSize: '0.72rem' }}
                        onClick={() => handleCreateStore(item)}
                        label="Create store"
                      />
                    </td>
                  </tr>
                );
              })}
              {!loading && (data?.items.length ?? 0) === 0 && (
                <tr>
                  <td colSpan={8} style={{ textAlign: 'center', padding: 34, color: 'var(--wm-muted)' }}>
                    No opportunities match those filters. Try widening margin or location filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Tasteful Locked Upgrade Card (no unreadable blurred walls) */}
      {(data?.lockedCount ?? 0) > 0 && (
        <div
          className="wm-card"
          style={{
            marginTop: 16,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 14,
            flexWrap: 'wrap',
            background: '#f4fcf6',
            borderColor: '#bbf7d0',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: '#dcfce7', color: '#15803d', display: 'grid', placeItems: 'center' }}>
              <Lock size={16} />
            </div>
            <div>
              <div style={{ fontWeight: 500, fontSize: '0.9rem', color: 'var(--wm-obsidian)' }}>
                {data?.lockedCount} more opportunities available in this search
              </div>
              <div className="wm-meta" style={{ fontSize: '0.78rem' }}>
                {data?.entitlements.upgradePrompt}
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <Link href={isSignedIn ? '/pricing' : '/signup?next=/trends'} className="wm-btn-luminous wm-btn-luminous-sm">
              {isSignedIn ? 'View plans' : 'Start 3-day free trial'}
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
