'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  Compass,
  Home,
  Laptop,
  Leaf,
  MapPin,
  PawPrint,
  Sparkles,
} from 'lucide-react';
import { matchProductMedia } from '@/lib/commerce/mediaMatch.ts';
import { GlowingMetricCard, MultiLineTrendChart } from '@/components/charts/DataViz.tsx';
import { MarketExplorerShowcase } from '@/components/charts/MarketExplorerShowcase.tsx';
import { CounterRoll } from '@/components/motion/MotionPrimitives.tsx';

type SectorKey = 'home' | 'pets' | 'desk' | 'travel' | 'garden' | 'wellness';

interface SectorViewData {
  key: SectorKey;
  label: string;
  Icon: typeof Home;
  opportunityScore: number;
  demandScore: number;
  competitionScore: number;
  pricingScore: number;
  confidence: 'Medium' | 'Low';
  dataState: 'Estimated' | 'AI hypothesis';
  scope: string;
  period: string;
  updatedAt: string;
  scoreNote: string;
  demandSeries: { name: string; color: string; values: number[] }[];
  peakCurve: number[];
  niches: {
    id: string;
    title: string;
    location: string;
    priceBand: string;
    marginNote: string;
    href: string;
  }[];
}

const MONTHS_12 = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

const SECTORS: SectorViewData[] = [
  {
    key: 'home',
    label: 'Home & Kitchen',
    Icon: Home,
    opportunityScore: 80,
    demandScore: 84,
    competitionScore: 62,
    pricingScore: 78,
    confidence: 'Medium',
    dataState: 'Estimated',
    scope: 'Europe & North America',
    period: 'Last 12 months (relative scale 0–100)',
    updatedAt: 'Dec 2026',
    scoreNote: 'Combines relative search interest, estimated competition headroom, and parcel shipping fit.',
    demandSeries: [
      { name: 'Magnetic kitchen storage', color: '#b8ff00', values: [64, 62, 66, 68, 65, 63, 62, 64, 72, 74, 78, 70] },
      { name: 'Small-space organizers', color: '#22c55e', values: [70, 64, 60, 58, 60, 58, 62, 76, 72, 62, 60, 66] },
    ],
    peakCurve: [38, 42, 48, 60, 82, 58, 46, 44, 52],
    niches: [
      { id: 'ber-kitchen-storage', title: 'Compact Kitchen Storage', location: 'Berlin, DE', priceBand: '€24–€58', marginNote: '~51% gross est.', href: '/opportunities/ber-kitchen-storage' },
      { id: 'nyc-home-organization', title: 'Small-Space Storage', location: 'New York, US', priceBand: '$28–$78', marginNote: '~55% gross est.', href: '/opportunities/nyc-home-organization' },
      { id: 'dxb-specialty-coffee', title: 'Specialty Coffee Gear', location: 'Dubai, AE', priceBand: 'AED 95–290', marginNote: '~52% gross est.', href: '/opportunities/dxb-specialty-coffee' },
    ],
  },
  {
    key: 'pets',
    label: 'Pet Care',
    Icon: PawPrint,
    opportunityScore: 84,
    demandScore: 86,
    competitionScore: 68,
    pricingScore: 84,
    confidence: 'Medium',
    dataState: 'Estimated',
    scope: 'United Kingdom & Europe',
    period: 'Last 12 months (relative scale 0–100)',
    updatedAt: 'Dec 2026',
    scoreNote: 'Reflects strong repeat-purchase demand and bundleable lightweight items.',
    demandSeries: [
      { name: 'Portable water dispensers', color: '#b8ff00', values: [52, 54, 62, 74, 84, 88, 90, 86, 70, 62, 58, 64] },
      { name: 'Seat & car protectors', color: '#22c55e', values: [44, 48, 52, 60, 68, 72, 74, 70, 62, 56, 54, 60] },
    ],
    peakCurve: [30, 38, 48, 68, 90, 62, 46, 38, 42],
    niches: [
      { id: 'lon-pet-travel', title: 'Pet Travel Gear', location: 'London, GB', priceBand: '£18–£52', marginNote: '~58% gross est.', href: '/opportunities/lon-pet-travel' },
      { id: 'ber-kitchen-storage', title: 'Travel Bowls & Feeding', location: 'Munich, DE', priceBand: '€16–€39', marginNote: '~52% gross est.', href: '/opportunities?industry=Pet%20Care' },
      { id: 'nyc-home-organization', title: 'Apartment Pet Care', location: 'New York, US', priceBand: '$22–$64', marginNote: '~54% gross est.', href: '/opportunities?country=US' },
    ],
  },
  {
    key: 'desk',
    label: 'Desk & Tech',
    Icon: Laptop,
    opportunityScore: 79,
    demandScore: 78,
    competitionScore: 60,
    pricingScore: 82,
    confidence: 'Medium',
    dataState: 'Estimated',
    scope: 'North America & Europe',
    period: 'Last 12 months (relative scale 0–100)',
    updatedAt: 'Dec 2026',
    scoreNote: 'Higher order value offsets moderate competition in cable management.',
    demandSeries: [
      { name: 'Standing desk trays', color: '#b8ff00', values: [72, 68, 64, 60, 58, 56, 58, 64, 78, 76, 82, 74] },
      { name: 'Travel cable pouches', color: '#22c55e', values: [48, 46, 52, 58, 64, 70, 72, 68, 60, 58, 66, 62] },
    ],
    peakCurve: [42, 48, 54, 62, 80, 64, 52, 48, 56],
    niches: [
      { id: 'tor-desk-organization', title: 'Desk Cable Systems', location: 'Toronto, CA', priceBand: 'C$35–C$85', marginNote: '~49% gross est.', href: '/opportunities/tor-desk-organization' },
      { id: 'muc-travel-accessories', title: 'Commuter Tech Pouches', location: 'Munich, DE', priceBand: '€24–€49', marginNote: '~54% gross est.', href: '/opportunities/muc-travel-accessories' },
      { id: 'tyo-compact-living', title: 'Compact Desk Trays', location: 'Tokyo, JP', priceBand: '¥2,400–6,800', marginNote: 'Insufficient data', href: '/opportunities/tyo-compact-living' },
    ],
  },
  {
    key: 'travel',
    label: 'Transit & Travel',
    Icon: Compass,
    opportunityScore: 82,
    demandScore: 84,
    competitionScore: 66,
    pricingScore: 80,
    confidence: 'Medium',
    dataState: 'Estimated',
    scope: 'Germany & Western Europe',
    period: 'Last 12 months (relative scale 0–100)',
    updatedAt: 'Dec 2026',
    scoreNote: 'Peaks in May–Aug; flat-pack packing goods keep parcel costs predictable.',
    demandSeries: [
      { name: 'Compression packing sets', color: '#b8ff00', values: [46, 48, 55, 64, 78, 92, 95, 86, 68, 58, 60, 66] },
      { name: 'Urban cycling pouches', color: '#22c55e', values: [44, 48, 60, 74, 86, 90, 82, 76, 80, 68, 52, 46] },
    ],
    peakCurve: [28, 36, 48, 66, 92, 70, 44, 34, 40],
    niches: [
      { id: 'muc-travel-accessories', title: 'Modular Travel Organizers', location: 'Munich, DE', priceBand: '€29–€65', marginNote: '~54% gross est.', href: '/opportunities/muc-travel-accessories' },
      { id: 'par-cycling-commute', title: 'Urban Cycling Gear', location: 'Paris, FR', priceBand: '€26–€72', marginNote: '~50% gross est.', href: '/opportunities/par-cycling-commute' },
      { id: 'bak-personal-care-travel', title: 'Travel Care Cases', location: 'Baku, AZ', priceBand: '₼28–₼74', marginNote: 'Insufficient data', href: '/opportunities/bak-personal-care-travel' },
    ],
  },
  {
    key: 'garden',
    label: 'Garden & Plant',
    Icon: Leaf,
    opportunityScore: 81,
    demandScore: 80,
    competitionScore: 78,
    pricingScore: 76,
    confidence: 'Medium',
    dataState: 'Estimated',
    scope: 'Netherlands & Northern Europe',
    period: 'Last 12 months (relative scale 0–100)',
    updatedAt: 'Dec 2026',
    scoreNote: 'Strong spring peak (Mar–Jun) with lower brand saturation in small-space accessories.',
    demandSeries: [
      { name: 'Indoor plant tools', color: '#b8ff00', values: [34, 42, 66, 86, 94, 88, 72, 62, 54, 44, 38, 36] },
      { name: 'Self-watering stakes', color: '#22c55e', values: [30, 38, 56, 72, 82, 78, 66, 56, 48, 40, 34, 32] },
    ],
    peakCurve: [22, 34, 58, 86, 92, 68, 44, 32, 28],
    niches: [
      { id: 'ams-indoor-gardening', title: 'Indoor Plant Care', location: 'Amsterdam, NL', priceBand: '€16–€44', marginNote: '~61% gross est.', href: '/opportunities/ams-indoor-gardening' },
      { id: 'ber-kitchen-storage', title: 'Balcony Utility Sets', location: 'Berlin, DE', priceBand: '€20–€54', marginNote: '~50% gross est.', href: '/opportunities?industry=Garden%20%26%20Plant' },
      { id: 'lon-pet-travel', title: 'Compact Potting Kits', location: 'London, GB', priceBand: '£15–£38', marginNote: '~55% gross est.', href: '/opportunities?country=GB' },
    ],
  },
  {
    key: 'wellness',
    label: 'Personal Care',
    Icon: Sparkles,
    opportunityScore: 73,
    demandScore: 66,
    competitionScore: 80,
    pricingScore: 74,
    confidence: 'Low',
    dataState: 'AI hypothesis',
    scope: 'Regional concept preview',
    period: 'No live search feed connected yet',
    updatedAt: 'Dec 2026',
    scoreNote: 'Hypothesis based on packaging weight and gifting fit. Validate locally before ordering.',
    demandSeries: [
      { name: 'Refillable travel kits', color: '#b8ff00', values: [42, 44, 46, 52, 58, 64, 66, 62, 54, 48, 54, 60] },
      { name: 'Sleep accessories', color: '#22c55e', values: [46, 48, 48, 50, 52, 54, 56, 54, 52, 54, 62, 68] },
    ],
    peakCurve: [36, 40, 44, 52, 68, 54, 46, 42, 48],
    niches: [
      { id: 'bak-personal-care-travel', title: 'Travel Care Cases', location: 'Baku, AZ', priceBand: '₼28–₼74', marginNote: 'Insufficient data', href: '/opportunities/bak-personal-care-travel' },
      { id: 'muc-travel-accessories', title: 'Flat Toiletry Systems', location: 'Munich, DE', priceBand: '€22–€48', marginNote: '~52% gross est.', href: '/opportunities/muc-travel-accessories' },
      { id: 'par-cycling-commute', title: 'Compact Grooming Rolls', location: 'Paris, FR', priceBand: '€24–€52', marginNote: '~50% gross est.', href: '/opportunities?country=FR' },
    ],
  },
];

export function LandingDataShowcase() {
  const [sectorKey, setSectorKey] = useState<SectorKey>('home');
  const trackRef = useRef<HTMLDivElement>(null);
  const pillRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number }>({ left: 4, width: 120 });

  const active = SECTORS.find((s) => s.key === sectorKey) || SECTORS[0];

  useLayoutEffect(() => {
    const update = () => {
      const btn = pillRefs.current[sectorKey];
      const track = trackRef.current;
      if (!btn || !track) return;
      const bRect = btn.getBoundingClientRect();
      const tRect = track.getBoundingClientRect();
      setIndicator({ left: bRect.left - tRect.left, width: bRect.width });
    };
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, [sectorKey]);

  useEffect(() => {
    // Re-sync after font load
    const id = window.setTimeout(() => {
      const btn = pillRefs.current[sectorKey];
      const track = trackRef.current;
      if (!btn || !track) return;
      setIndicator({
        left: btn.getBoundingClientRect().left - track.getBoundingClientRect().left,
        width: btn.getBoundingClientRect().width,
      });
    }, 60);
    return () => window.clearTimeout(id);
  }, [sectorKey]);

  return (
    <section className="wm-showcase-strip" aria-label="Market demand and opportunities">
      <div className="wm-container">
        <div className="wm-showcase-head" style={{ marginBottom: 22 }}>
          <div>
            <h2>Explore demand, competition and pricing.</h2>
          </div>
          <Link
            href="/opportunities"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              color: '#b8ff00',
              fontSize: '0.84rem',
              textDecoration: 'none',
              fontWeight: 500,
            }}
          >
            <span>Browse all opportunities</span>
            <ArrowUpRight size={15} />
          </Link>
        </div>

        {/* Coordinated sliding category selector */}
        <div style={{ marginBottom: 22, overflowX: 'auto', paddingBottom: 4 }}>
          <div ref={trackRef} className="wm-cat-track" role="tablist" aria-label="Product categories">
            <span
              aria-hidden="true"
              className="wm-cat-indicator"
              style={{
                width: indicator.width,
                transform: `translateX(${indicator.left}px)`,
              }}
            />
            {SECTORS.map(({ key, label, Icon }) => {
              const isActive = sectorKey === key;
              return (
                <button
                  key={key}
                  ref={(el) => {
                    pillRefs.current[key] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  data-active={isActive}
                  className="wm-cat-pill"
                  onClick={() => setSectorKey(key)}
                >
                  <Icon
                    size={isActive ? 15 : 13}
                    strokeWidth={isActive ? 2.1 : 1.65}
                    style={{
                      opacity: isActive ? 1 : 0.72,
                      transition: 'all 200ms ease',
                    }}
                  />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Three direct visual areas: A. Demand chart | B. Opportunity score | C. Trending niches */}
        <div
          key={sectorKey}
          className="wm-panel-reveal"
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
            gap: 16,
            alignItems: 'stretch',
          }}
        >
          {/* Area A: Market demand */}
          <div style={{ gridColumn: 'span 2', minWidth: 0 }} className="wm-bento-wide">
            <MultiLineTrendChart
              title="Search interest over time"
              subtitle={`${active.scope} · ${active.period}`}
              series={active.demandSeries}
              labels={MONTHS_12}
              tone="dark"
              height={196}
              sourceNote={`${active.dataState} · Normalized relative scale (0–100), not actual sales · Updated ${active.updatedAt}`}
            />
          </div>

          {/* Area B: Opportunity score */}
          <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <GlowingMetricCard
              compact
              label="Opportunity score"
              value={String(active.opportunityScore)}
              subtitle={`${active.dataState} · ${active.confidence} confidence`}
              updatedLabel={`Updated ${active.updatedAt}`}
              showArrow={false}
              series={{
                Weekly: { points: active.peakCurve, peakIndex: 4 },
                Monthly: { points: active.peakCurve, peakIndex: 4 },
                Yearly: { points: active.peakCurve.map((v, i) => (i === 5 ? Math.min(96, v + 8) : v)), peakIndex: 5 },
              }}
            />

            <div className="wm-dark-surface" style={{ padding: '14px 16px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 8 }}>
                {[
                  { k: 'Demand', v: active.demandScore },
                  { k: 'Headroom', v: active.competitionScore },
                  { k: 'Pricing', v: active.pricingScore },
                ].map((m) => (
                  <div key={m.k}>
                    <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.5)' }}>{m.k}</div>
                    <div className="wm-mono" style={{ fontSize: '1.05rem', color: '#fff', fontWeight: 400 }}>
                      <CounterRoll value={m.v} />
                    </div>
                  </div>
                ))}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.52)', lineHeight: 1.4 }}>
                {active.scoreNote}
              </div>
            </div>
          </div>
        </div>

        {/* Area C: Trending niches */}
        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <h3 style={{ fontSize: '0.96rem', fontWeight: 500, color: '#fff', margin: 0 }}>
              Trending niches
            </h3>
            <span style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.48)' }}>
              {active.dataState} · Updated {active.updatedAt}
            </span>
          </div>

          <div
            key={`niches-${sectorKey}`}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 12,
            }}
          >
            {active.niches.map((niche, idx) => {
              const media = matchProductMedia(niche.title);
              return (
                <Link
                  key={`${sectorKey}-${niche.title}`}
                  href={niche.href}
                  className="wm-dark-surface wm-stagger-item"
                  style={{
                    animationDelay: `${idx * 45}ms`,
                    textDecoration: 'none',
                    color: '#fff',
                    padding: '14px 16px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    transition: 'background-color 180ms ease, transform 180ms ease',
                  }}
                >
                  <div
                    style={{
                      width: 48,
                      height: 48,
                      borderRadius: 11,
                      overflow: 'hidden',
                      flexShrink: 0,
                      background: 'rgba(184,255,0,0.08)',
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    {media ? (
                      <img src={media.url} alt={media.alt} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <Sparkles size={16} color="#b8ff00" strokeWidth={1.6} />
                    )}
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: '0.88rem', fontWeight: 500, color: '#fff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {niche.title}
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.72rem', color: 'rgba(255,255,255,0.56)', marginTop: 2 }}>
                      <MapPin size={11} />
                      <span>{niche.location}</span>
                      <span>·</span>
                      <span className="wm-mono">{niche.priceBand}</span>
                    </div>
                    <div style={{ fontSize: '0.68rem', color: '#b8ff00', marginTop: 2 }}>
                      {niche.marginNote}
                    </div>
                  </div>

                  <ArrowRight size={15} color="rgba(255,255,255,0.65)" style={{ flexShrink: 0 }} />
                </Link>
              );
            })}
          </div>
        </div>

        <MarketExplorerShowcase />
      </div>
    </section>
  );
}
