'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowUpRight,
  Compass,
  Home,
  Laptop,
  Leaf,
  PawPrint,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  FanBarChart,
  GlowingMetricCard,
  MultiLineTrendChart,
  SegmentedRingGauge,
} from '@/components/charts/DataViz.tsx';
import { Mascot } from '@/components/Mascot.tsx';
import { CursorSpotlight } from '@/components/motion/MotionPrimitives.tsx';

type SectorKey = 'home' | 'pets' | 'desk' | 'travel' | 'garden' | 'wellness';

const SECTORS: {
  key: SectorKey;
  label: string;
  Icon: typeof Home;
  score: string;
  delta: string;
  summary: string;
  summaryVal: string;
  marginPct: number;
  fillPct: number;
  signalLabel: string;
  curves: { name: string; color: string; values: number[] }[];
  niches: string[];
}[] = [
  {
    key: 'home',
    label: 'Home & Kitchen',
    Icon: Home,
    score: '84 / 100',
    delta: '+6.2%',
    summary: 'ACTIVE SUB-NICHES',
    summaryVal: '312',
    marginPct: 48,
    fillPct: 78,
    signalLabel: 'Steady repeat demand',
    curves: [
      { name: 'Storage systems', color: '#b8ff00', values: [42, 48, 54, 62, 68, 76, 84] },
      { name: 'Coffee tools', color: '#22c55e', values: [36, 40, 46, 51, 58, 63, 71] },
      { name: 'Small-space organizers', color: '#4ade80', values: [28, 35, 39, 48, 55, 60, 68] },
    ],
    niches: ['Spice drawers for compact flats', 'Stackable glass pantry jars', 'Modular sink caddies'],
  },
  {
    key: 'pets',
    label: 'Pet Care',
    Icon: PawPrint,
    score: '81 / 100',
    delta: '+8.4%',
    summary: 'ACTIVE SUB-NICHES',
    summaryVal: '218',
    marginPct: 54,
    fillPct: 82,
    signalLabel: 'High repeat purchase',
    curves: [
      { name: 'Travel dispensers', color: '#b8ff00', values: [34, 41, 52, 61, 69, 77, 86] },
      { name: 'Ergonomic feeding', color: '#22c55e', values: [38, 44, 48, 54, 61, 66, 73] },
      { name: 'Grooming kits', color: '#4ade80', values: [26, 30, 34, 42, 47, 54, 62] },
    ],
    niches: ['Portable water flasks for dogs', 'Slow-feed ceramic bowls', 'Washable car seat barriers'],
  },
  {
    key: 'desk',
    label: 'Desk & Tech',
    Icon: Laptop,
    score: '79 / 100',
    delta: '+5.1%',
    summary: 'ACTIVE SUB-NICHES',
    summaryVal: '264',
    marginPct: 44,
    fillPct: 72,
    signalLabel: 'Low shipping weight',
    curves: [
      { name: 'Standing desk cables', color: '#b8ff00', values: [40, 46, 51, 58, 66, 73, 79] },
      { name: 'Mag-mount shelves', color: '#22c55e', values: [30, 36, 42, 47, 52, 60, 67] },
      { name: 'Travel adapters', color: '#4ade80', values: [45, 42, 48, 52, 57, 61, 65] },
    ],
    niches: ['Under-desk cable trays', 'Foldable aluminum phone stands', 'Silent mechanical keycaps'],
  },
  {
    key: 'travel',
    label: 'Transit & Travel',
    Icon: Compass,
    score: '76 / 100',
    delta: '+4.8%',
    summary: 'ACTIVE SUB-NICHES',
    summaryVal: '190',
    marginPct: 51,
    fillPct: 68,
    signalLabel: 'Seasonal peaks Jun–Aug',
    curves: [
      { name: 'Compression cubes', color: '#b8ff00', values: [44, 49, 55, 68, 79, 86, 78] },
      { name: 'Rail commuter sleeves', color: '#22c55e', values: [32, 36, 40, 46, 52, 58, 64] },
      { name: 'Flat toiletry kits', color: '#4ade80', values: [30, 32, 38, 44, 54, 62, 60] },
    ],
    niches: ['Carry-on compression sets', 'Waterproof transit pouches', 'Compact garment folders'],
  },
  {
    key: 'garden',
    label: 'Garden & Plant',
    Icon: Leaf,
    score: '77 / 100',
    delta: '+7.3%',
    summary: 'ACTIVE SUB-NICHES',
    summaryVal: '162',
    marginPct: 56,
    fillPct: 74,
    signalLabel: 'Spring peak MAR–JUN',
    curves: [
      { name: 'Indoor plant clips', color: '#b8ff00', values: [28, 38, 56, 74, 82, 78, 72] },
      { name: 'Balcony planters', color: '#22c55e', values: [24, 34, 52, 68, 75, 70, 62] },
      { name: 'Soil moisture probes', color: '#4ade80', values: [30, 36, 45, 55, 62, 65, 64] },
    ],
    niches: ['Adjustable climbing vine clips', 'Self-watering ceramic stakes', 'Foldable potting mats'],
  },
  {
    key: 'wellness',
    label: 'Personal Care',
    Icon: Sparkles,
    score: '74 / 100',
    delta: '+3.9%',
    summary: 'ACTIVE SUB-NICHES',
    summaryVal: '205',
    marginPct: 60,
    fillPct: 66,
    signalLabel: 'Strong brandability',
    curves: [
      { name: 'Refillable cases', color: '#b8ff00', values: [34, 38, 44, 49, 55, 61, 68] },
      { name: 'Sleep accessories', color: '#22c55e', values: [38, 42, 46, 51, 56, 62, 69] },
      { name: 'Travel grooming', color: '#4ade80', values: [29, 32, 37, 42, 48, 53, 59] },
    ],
    niches: ['Leakproof silicone travel jars', 'Silk contoured sleep masks', 'Compact nail care rolls'],
  },
];

const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'];

export function LandingDataShowcase() {
  const [sectorKey, setSectorKey] = useState<SectorKey>('home');
  const active = SECTORS.find((s) => s.key === sectorKey) || SECTORS[0];

  return (
    <>
      {/* Band 1: Live Industry Intelligence Bento (Orion + Nocra + Hyper Charts vibe) */}
      <section className="wm-showcase-strip" aria-label="Market intelligence preview">
        <div className="wm-container">
          <div className="wm-showcase-head">
            <div>
              <h2>Spot growing niches before you build.</h2>
            </div>
            <p>
              Compare global demand curves, margin bands, and emerging categories across 50 industries.
            </p>
          </div>

          {/* Interactive Sector Switcher */}
          <div
            style={{
              display: 'flex',
              gap: 8,
              flexWrap: 'wrap',
              marginBottom: 20,
            }}
          >
            {SECTORS.map(({ key, label, Icon }) => {
              const isActive = sectorKey === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSectorKey(key)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '7px 13px',
                    borderRadius: 999,
                    border: `1px solid ${isActive ? 'rgba(184,255,0,0.55)' : 'rgba(255,255,255,0.12)'}`,
                    background: isActive ? 'rgba(184,255,0,0.14)' : 'rgba(255,255,255,0.04)',
                    color: isActive ? '#b8ff00' : 'rgba(255,255,255,0.72)',
                    fontSize: '0.8rem',
                    fontWeight: isActive ? 500 : 400,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 160ms ease',
                  }}
                >
                  <Icon size={14} strokeWidth={1.75} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Bento Grid: Big Orion multi-line chart + Hyper Charts DotMatrixGauge */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: 16,
              alignItems: 'stretch',
            }}
          >
            <div style={{ gridColumn: 'span 2', minWidth: 0 }} className="wm-bento-wide">
              <MultiLineTrendChart
                title={`${active.label} — category pulse`}
                subtitle={`${active.signalLabel} · Illustrative preview across global markets`}
                series={active.curves}
                labels={MONTHS_SHORT}
                tone="dark"
                height={186}
                sourceNote="Illustrative index · Open Discover to inspect individual niches"
              />
            </div>

            <div style={{ minWidth: 0 }}>
              <GlowingMetricCard
                label="Opportunity signal"
                value={active.score.split(' ')[0]}
                subtitle={`${active.label} · Illustrative model`}
                updatedLabel="Model snapshot"
                series={{
                  Weekly: { points: [24, 34, 30, 48, Math.min(96, active.fillPct + 12), 50, 32, 26, 34], peakIndex: 4 },
                  Monthly: { points: [18, 28, 22, 34, Math.min(98, active.fillPct + 14), 46, 28, 22, 30], peakIndex: 4 },
                  Yearly: { points: [28, 38, 48, 56, 70, Math.min(96, active.fillPct + 10), 66, 52, 60], peakIndex: 5 },
                }}
              />
            </div>
          </div>

          {/* Second Bento Row: Nocra Segmented Ring + FanBarChart + Mascot Companion Card */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: 16,
              marginTop: 16,
              alignItems: 'stretch',
            }}
          >
            <SegmentedRingGauge
              label="Est. gross margin"
              pct={active.marginPct}
              caption="Before ads"
              tone="dark"
            />

            <FanBarChart
              title="Sector momentum"
              value={`${active.fillPct}%`}
              subtitle="Across 6 tracked regions"
            />

            <CursorSpotlight
              style={{
                background:
                  'radial-gradient(ellipse 80% 70% at 85% 20%, rgba(184, 255, 0, 0.16), rgba(10, 18, 11, 0.96) 72%)',
                border: '1px solid rgba(184, 255, 0, 0.18)',
                borderRadius: 18,
                padding: '20px 22px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                gap: 14,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div>
                  <div style={{ fontSize: '0.72rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: '#b8ff00', marginBottom: 6 }}>
                    Inside {active.label}
                  </div>
                  <div style={{ fontSize: '0.98rem', fontWeight: 400, color: '#fff', lineHeight: 1.35 }}>
                    Specific niches ready to turn into stores
                  </div>
                </div>
                <Mascot pose={6} size={74} float />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {active.niches.map((niche) => (
                  <div
                    key={niche}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: 8,
                      fontSize: '0.8rem',
                      color: 'rgba(255,255,255,0.78)',
                      padding: '6px 0',
                      borderBottom: '1px solid rgba(255,255,255,0.07)',
                    }}
                  >
                    <TrendingUp size={13} color="#b8ff00" strokeWidth={1.75} style={{ flexShrink: 0 }} />
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{niche}</span>
                  </div>
                ))}
              </div>

              <Link
                href={`/discover?q=${encodeURIComponent(active.label)}`}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.8rem',
                  fontWeight: 500,
                  color: '#b8ff00',
                  textDecoration: 'none',
                }}
              >
                <span>Explore {active.label}</span>
                <ArrowUpRight size={14} />
              </Link>
            </CursorSpotlight>
          </div>
        </div>
      </section>

      {/* Band 2: Dark 3-Column Feature Trio (Pure Graphs & Mascots, ZERO product photos) */}
      <section className="wm-shopify-band" id="how">
        <div className="wm-container">
          <div className="wm-shopify-band-head">
            <h2>Research, design, and run in one place.</h2>
            <p>Every store is shaped from market signals, tailored layouts, and a calm seller workspace.</p>
          </div>

          <div className="wm-shopify-trio">
            <CursorSpotlight className="wm-shopify-card">
              <div className="wm-shopify-card-visual" style={{ flexDirection: 'column', gap: 10 }}>
                <div style={{ width: '100%', display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                  {[
                    { name: 'Editorial', bar: '82%', bg: '#132415' },
                    { name: 'Technical', bar: '64%', bg: '#0c180e' },
                    { name: 'Organic', bar: '74%', bg: '#182b1a' },
                  ].map((s) => (
                    <div
                      key={s.name}
                      style={{
                        borderRadius: 10,
                        background: s.bg,
                        border: '1px solid rgba(184,255,0,0.16)',
                        padding: 10,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8,
                      }}
                    >
                      <div style={{ height: 30, borderRadius: 6, background: 'linear-gradient(135deg, rgba(184,255,0,0.22), rgba(34,197,94,0.08))' }} />
                      <div style={{ height: 4, borderRadius: 99, background: 'rgba(255,255,255,0.1)', overflow: 'hidden' }}>
                        <div style={{ height: '100%', width: s.bar, background: '#b8ff00' }} />
                      </div>
                      <span style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.78)' }}>{s.name}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="wm-shopify-card-body">
                <h3>Distinct store directions</h3>
                <p>Choose from 12+ layout families in the Design Library—never a reused cookie-cutter shell.</p>
              </div>
            </CursorSpotlight>

            <CursorSpotlight className="wm-shopify-card">
              <div className="wm-shopify-card-visual">
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {[
                    { step: '01', label: 'Find a niche & market', state: 'Signal' },
                    { step: '02', label: 'Preview & edit one click', state: 'Live' },
                    { step: '03', label: 'Launch & track orders', state: 'Ready' },
                  ].map((row) => (
                    <div
                      key={row.step}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.04)',
                        border: '1px solid rgba(184,255,0,0.14)',
                        fontSize: '0.82rem',
                      }}
                    >
                      <span style={{ color: 'rgba(255,255,255,0.86)', fontWeight: 400 }}>
                        <span className="wm-mono" style={{ color: '#b8ff00', marginRight: 10 }}>{row.step}</span>
                        {row.label}
                      </span>
                      <span style={{ color: 'rgba(184,255,0,0.72)', fontSize: '0.72rem' }}>{row.state}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="wm-shopify-card-body">
                <h3>Simple from day one</h3>
                <p>Products, pricing, orders, and every page section stay one click away.</p>
              </div>
            </CursorSpotlight>

            <CursorSpotlight className="wm-shopify-card">
              <div className="wm-shopify-card-visual" style={{ justifyContent: 'space-around' }}>
                <Mascot pose={2} size={86} float />
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {['USD · EUR · GBP', '15+ global hubs', '50 broad sectors'].map((txt) => (
                    <div
                      key={txt}
                      className="wm-mono"
                      style={{
                        fontSize: '0.76rem',
                        color: 'rgba(255,255,255,0.82)',
                        padding: '5px 10px',
                        borderRadius: 8,
                        background: 'rgba(34,197,94,0.1)',
                        border: '1px solid rgba(184,255,0,0.16)',
                      }}
                    >
                      {txt}
                    </div>
                  ))}
                </div>
              </div>
              <div className="wm-shopify-card-body">
                <h3>Built for any country</h3>
                <p>Adapt language, currency, shipping assumptions, and local storefront tone automatically.</p>
              </div>
            </CursorSpotlight>
          </div>
        </div>
      </section>
    </>
  );
}
