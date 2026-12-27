'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Globe,
  LayoutGrid,
  List,
  Lock,
  MapPin,
  Minus,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { GlobalOpportunity } from '@/lib/commerce/opportunitiesData.ts';
import {
  MARKETPLACE_INDUSTRIES,
  REGIONAL_PROFILES,
} from '@/lib/commerce/opportunitiesData.ts';
import { matchProductMedia } from '@/lib/commerce/mediaMatch.ts';
import { LocationPicker } from '@/components/commerce/LocationPicker.tsx';
import { AnimatedTabs, ButtonToProgress } from '@/components/motion/MotionPrimitives.tsx';

function stateBadgeClass(state: GlobalOpportunity['dataState']) {
  if (state === 'Verified data' || state === 'Observed data') return 'wm-tag wm-tag-ok';
  if (state === 'Estimated') return 'wm-tag wm-tag-blue';
  if (state === 'Insufficient data') return 'wm-tag';
  return 'wm-tag wm-tag-warn';
}

function TrendIndicator({ dir }: { dir: GlobalOpportunity['trendDirection'] }) {
  if (dir === 'Rising') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.7rem', color: '#15803d', fontWeight: 500 }}>
        <TrendingUp size={12} />
        Rising
      </span>
    );
  }
  if (dir === 'Seasonal') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.7rem', color: '#b45309', fontWeight: 500 }}>
        <Compass size={12} />
        Seasonal
      </span>
    );
  }
  if (dir === 'Steady') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.7rem', color: 'var(--wm-muted)' }}>
        <Minus size={12} />
        Steady
      </span>
    );
  }
  return <span style={{ fontSize: '0.7rem', color: 'var(--wm-muted)' }}>Unclear</span>;
}

export function OpportunitiesMarketplace({
  opportunities,
  initialCountry = 'WW',
  initialQuery = '',
  initialIndustry = 'All',
  isSignedIn = false,
}: {
  opportunities: GlobalOpportunity[];
  initialCountry?: string;
  initialQuery?: string;
  initialIndustry?: string;
  isSignedIn?: boolean;
}) {
  const router = useRouter();
  const [country, setCountry] = useState(initialCountry);
  const [industry, setIndustry] = useState(initialIndustry);
  const [query, setQuery] = useState(initialQuery);
  const [confidenceFilter, setConfidenceFilter] = useState('All');
  const [sort, setSort] = useState<'score' | 'margin' | 'price'>('score');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [buildingId, setBuildingId] = useState<string | null>(null);

  const regionProfile = REGIONAL_PROFILES[country] || REGIONAL_PROFILES.WW;

  const filtered = useMemo(() => {
    let out = [...opportunities];
    if (country !== 'WW') {
      out = out.filter((o) => o.countryCode.toUpperCase() === country.toUpperCase());
    }
    if (industry !== 'All') {
      out = out.filter((o) => o.industry.toLowerCase() === industry.toLowerCase());
    }
    if (confidenceFilter !== 'All') {
      out = out.filter((o) => o.dataState === confidenceFilter);
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      out = out.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.shortTitle.toLowerCase().includes(q) ||
          o.industry.toLowerCase().includes(q) ||
          o.city.toLowerCase().includes(q) ||
          o.country.toLowerCase().includes(q) ||
          o.customerSegment.toLowerCase().includes(q),
      );
    }
    if (sort === 'margin') out.sort((a, b) => b.grossMarginPct - a.grossMarginPct);
    else if (sort === 'price') out.sort((a, b) => a.priceMin - b.priceMin);
    else out.sort((a, b) => b.score - a.score);
    return out;
  }, [opportunities, country, industry, confidenceFilter, query, sort]);

  async function createStore(opp: GlobalOpportunity) {
    setBuildingId(opp.id);
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: opp.generationPrompt,
          entryMode: 'discover',
          country: opp.countryCode,
          region: opp.region,
          city: opp.city,
        }),
      });
      const data = await res.json();
      if (res.ok && data.business?.id) {
        router.push(`/studio/${data.business.id}`);
      } else {
        setBuildingId(null);
      }
    } catch {
      setBuildingId(null);
    }
  }

  return (
    <div className="wm-container" style={{ padding: '28px clamp(16px, 3.5vw, 32px) 84px' }}>
      {/* Location-first Opportunity Header */}
      <div
        style={{
          position: 'relative',
          zIndex: 20,
          borderRadius: 22,
          padding: 'clamp(22px, 3.5vw, 34px)',
          marginBottom: 20,
          color: '#fff',
        }}
      >
        <div
          aria-hidden="true"
          className="wm-grain-surface"
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 22,
            background:
              'radial-gradient(ellipse 70% 80% at 88% 10%, rgba(184,255,0,0.18), rgba(22,163,74,0.12) 44%, rgba(5,9,6,0.98) 76%)',
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />

        <div style={{ position: 'relative', zIndex: 2 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 18 }}>
            <div>
              <h1 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.3rem)', fontWeight: 300, letterSpacing: '-0.03em', marginBottom: 6 }}>
                Store Opportunities
              </h1>
              <p style={{ fontSize: '0.88rem', fontWeight: 300, color: 'rgba(255,255,255,0.68)', margin: 0, maxWidth: 540 }}>
                Discover what to sell and where to sell it. Every opportunity opens into a ready-to-customize store in one click.
              </p>
            </div>
            <Link
              href="/discover"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#b8ff00', fontSize: '0.8rem', textDecoration: 'none' }}
            >
              <span>50-industry explorer</span>
              <ArrowUpRight size={14} />
            </Link>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <LocationPicker value={country} onChange={setCountry} tone="dark" />

            <div
              style={{
                flex: '1 1 250px',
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
                placeholder="Search opportunity, niche, city, or customer…"
                style={{ flex: 1, minWidth: 0, border: 0, outline: 'none', fontSize: '0.85rem', color: '#0a120b', background: 'transparent' }}
              />
            </div>

            <select
              className="wm-select"
              style={{ width: 170, height: 40, background: 'rgba(255,255,255,0.08)', color: '#fff', borderColor: 'rgba(255,255,255,0.16)' }}
              value={sort}
              onChange={(e) => setSort(e.target.value as 'score' | 'margin' | 'price')}
              aria-label="Sort opportunities"
            >
              <option value="score" style={{ color: '#0a120b' }}>Sort: Score</option>
              <option value="margin" style={{ color: '#0a120b' }}>Sort: Gross margin</option>
              <option value="price" style={{ color: '#0a120b' }}>Sort: Entry price</option>
            </select>
          </div>

          {/* Regional Intelligence Snapshot */}
          <div
            style={{
              marginTop: 18,
              paddingTop: 14,
              borderTop: '1px solid rgba(255,255,255,0.08)',
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))',
              gap: 12,
              fontSize: '0.76rem',
            }}
          >
            <div>
              <div style={{ color: 'rgba(255,255,255,0.48)', marginBottom: 2 }}>Market</div>
              <div style={{ color: '#fff', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Globe size={12} color="#b8ff00" />
                {regionProfile.name} · {regionProfile.currency}
              </div>
            </div>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.48)', marginBottom: 2 }}>Language</div>
              <div style={{ color: '#fff' }}>{regionProfile.language}</div>
            </div>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.48)', marginBottom: 2 }}>Seasonality</div>
              <div style={{ color: 'rgba(255,255,255,0.88)' }}>{regionProfile.seasonalityNote}</div>
            </div>
            <div>
              <div style={{ color: 'rgba(255,255,255,0.48)', marginBottom: 2 }}>Shipping</div>
              <div style={{ color: 'rgba(255,255,255,0.88)' }}>{regionProfile.shippingNote}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {MARKETPLACE_INDUSTRIES.map((ind) => {
            const active = industry === ind;
            return (
              <button
                key={ind}
                type="button"
                onClick={() => setIndustry(ind)}
                className="wm-btn wm-btn-sm"
                style={{
                  border: 0,
                  background: active ? '#0b190d' : '#f3f6f3',
                  color: active ? '#b8ff00' : 'var(--wm-ink-2)',
                  fontWeight: active ? 500 : 400,
                }}
              >
                {ind}
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <select
            className="wm-select"
            style={{ width: 162, height: 34, fontSize: '0.78rem' }}
            value={confidenceFilter}
            onChange={(e) => setConfidenceFilter(e.target.value)}
            aria-label="Filter by data state"
          >
            <option value="All">All data states</option>
            <option value="Estimated">Estimated</option>
            <option value="AI hypothesis">AI hypothesis</option>
            <option value="Insufficient data">Insufficient data</option>
          </select>

          <AnimatedTabs
            value={viewMode}
            onChange={setViewMode}
            items={[
              { key: 'grid', label: 'Grid' },
              { key: 'list', label: 'List' },
            ]}
          />
          <span className="wm-meta" style={{ fontSize: '0.76rem' }}>
            {viewMode === 'grid' ? <LayoutGrid size={12} style={{ verticalAlign: -2, marginRight: 4 }} /> : <List size={12} style={{ verticalAlign: -2, marginRight: 4 }} />}
            {filtered.length} shown
          </span>
        </div>
      </div>

      {/* Results */}
      {filtered.length === 0 ? (
        <div className="wm-step-item" style={{ textAlign: 'center', padding: 48, alignItems: 'center' }}>
          <Globe size={28} color="#15803d" strokeWidth={1.5} />
          <div style={{ fontSize: '1rem', fontWeight: 500 }}>No matching opportunities in {regionProfile.name}</div>
          <div className="wm-meta">Switch back to Worldwide or clear filters to explore all regional concepts.</div>
          <button
            type="button"
            className="wm-cta-solid wm-cta-solid-sm"
            onClick={() => {
              setCountry('WW');
              setIndustry('All');
              setConfidenceFilter('All');
              setQuery('');
            }}
          >
            Reset filters
          </button>
        </div>
      ) : (
        <div className={viewMode === 'grid' ? 'wm-market-grid' : 'wm-market-list'}>
          {filtered.map((opp) => {
            const media = matchProductMedia(`${opp.title} ${opp.industry} ${opp.subcategory}`);
            return (
              <article
                key={opp.id}
                className="wm-opp-card"
                style={{
                  padding: viewMode === 'grid' ? 16 : '14px 16px',
                  flexDirection: viewMode === 'grid' ? 'column' : 'row',
                  alignItems: viewMode === 'grid' ? 'stretch' : 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                  flexWrap: viewMode === 'list' ? 'wrap' : undefined,
                  cursor: 'default',
                }}
              >
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12, flex: viewMode === 'list' ? '1 1 280px' : undefined, minWidth: 0 }}>
                  <Link
                    href={`/opportunities/${opp.id}`}
                    className="wm-opp-thumb"
                    style={{ width: 58, height: 58, textDecoration: 'none' }}
                    aria-label={opp.shortTitle}
                  >
                    {media ? (
                      <img src={media.url} alt={media.alt} loading="lazy" />
                    ) : (
                      <Sparkles size={16} color="#b8ff00" strokeWidth={1.6} />
                    )}
                  </Link>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.7rem', color: 'var(--wm-muted)' }}>
                        <MapPin size={11} />
                        {opp.city}, {opp.country}
                      </span>
                      <span className="wm-meta" style={{ fontSize: '0.7rem' }}>· {opp.industry}</span>
                    </div>
                    <Link href={`/opportunities/${opp.id}`} style={{ textDecoration: 'none', color: 'var(--wm-obsidian)' }}>
                      <h2 style={{ fontSize: '0.96rem', fontWeight: 500, lineHeight: 1.25 }}>
                        {opp.shortTitle}
                      </h2>
                    </Link>
                    <div className="wm-meta" style={{ fontSize: '0.72rem', marginTop: 3 }}>
                      {opp.customerSegment}
                    </div>
                  </div>
                </div>

                {/* Compact Metrics Strip */}
                <div
                  className="wm-opp-metrics-grid"
                  style={{
                    gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
                    minWidth: viewMode === 'list' ? 280 : undefined,
                  }}
                >
                  <div className="wm-opp-metric">
                    <span style={{ fontSize: '0.62rem', color: 'var(--wm-muted)' }}>Score</span>
                    <span className="wm-mono" style={{ fontSize: '0.9rem', fontWeight: 500, color: '#15803d' }}>
                      {opp.score}
                    </span>
                  </div>
                  <div className="wm-opp-metric">
                    <span style={{ fontSize: '0.62rem', color: 'var(--wm-muted)' }}>Demand</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>
                      {opp.demandLabel === 'Insufficient data' ? 'No data' : opp.demandLabel}
                    </span>
                  </div>
                  <div className="wm-opp-metric">
                    <span style={{ fontSize: '0.62rem', color: 'var(--wm-muted)' }}>Comp.</span>
                    <span style={{ fontSize: '0.72rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>
                      {opp.competitionLabel}
                    </span>
                  </div>
                  <div className="wm-opp-metric">
                    <span style={{ fontSize: '0.62rem', color: 'var(--wm-muted)' }}>Gross est.</span>
                    <span className="wm-mono" style={{ fontSize: '0.84rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>
                      ~{opp.grossMarginPct}%
                    </span>
                  </div>
                </div>

                {/* Footer Row */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    marginTop: viewMode === 'grid' ? 'auto' : 0,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="wm-mono" style={{ fontSize: '0.76rem', color: 'var(--wm-ink-2)' }}>
                      {opp.currencySymbol}{opp.priceMin}–{opp.currencySymbol}{opp.priceMax}
                    </span>
                    <TrendIndicator dir={opp.trendDirection} />
                    <span className={stateBadgeClass(opp.dataState)} style={{ fontSize: '0.62rem' }}>
                      {opp.dataState}
                    </span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Link
                      href={`/opportunities/${opp.id}`}
                      className="wm-btn wm-btn-sm"
                      style={{ border: 0, background: 'rgba(10,18,11,0.06)', fontSize: '0.74rem' }}
                    >
                      Details
                    </Link>
                    <ButtonToProgress
                      loading={buildingId === opp.id}
                      loadingLabel="Building…"
                      onClick={() => createStore(opp)}
                      className="wm-cta-solid wm-cta-solid-sm"
                      label={
                        <>
                          <span>Create Store</span>
                          <ArrowRight size={12} strokeWidth={2} />
                        </>
                      }
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Subtle Freemium Intelligence Banner */}
      {!isSignedIn && (
        <div
          className="wm-cta-banner"
          style={{
            marginTop: 28,
            border: 0,
            padding: '24px 28px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <Lock size={20} color="#b8ff00" strokeWidth={1.75} />
            <div>
              <div style={{ fontSize: '1rem', fontWeight: 500, color: '#fff' }}>
                Unlock full competitor pricing, supplier contacts, and demand history.
              </div>
              <div style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.64)' }}>
                Start with a 3-day free trial automatically—then $1/month for your first 3 months.
              </div>
            </div>
          </div>
          <Link href="/pricing" className="wm-cta-solid wm-cta-lime">
            <span>View plans</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      )}
    </div>
  );
}
