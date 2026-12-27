'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Globe,
  Lock,
  MapPin,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import type { GlobalOpportunity } from '@/lib/commerce/opportunitiesData.ts';
import { matchProductMedia } from '@/lib/commerce/mediaMatch.ts';
import {
  MultiLineTrendChart,
  PriceDistributionChart,
  ProfitSimulator,
} from '@/components/charts/DataViz.tsx';
import { ButtonToProgress } from '@/components/motion/MotionPrimitives.tsx';

const MONTHS_12 = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function OpportunityDetailView({
  opportunity: opp,
  isSignedIn = false,
}: {
  opportunity: GlobalOpportunity;
  isSignedIn?: boolean;
}) {
  const router = useRouter();
  const [building, setBuilding] = useState(false);
  const media = matchProductMedia(`${opp.title} ${opp.industry} ${opp.subcategory}`);

  async function generateBusiness() {
    setBuilding(true);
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
      if (res.ok && data.business?.id) router.push(`/studio/${data.business.id}`);
      else setBuilding(false);
    } catch {
      setBuilding(false);
    }
  }

  const isInsufficient = opp.dataState === 'Insufficient data';

  return (
    <div className="wm-container" style={{ padding: '26px clamp(16px, 3.5vw, 32px) 84px', maxWidth: 1080 }}>
      <Link
        href="/opportunities"
        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', color: 'var(--wm-muted)', textDecoration: 'none', marginBottom: 18 }}
      >
        <ArrowLeft size={14} />
        <span>All opportunities</span>
      </Link>

      {/* Top Summary Banner */}
      <div
        className="wm-grain-surface"
        style={{
          borderRadius: 22,
          padding: 'clamp(22px, 3.2vw, 34px)',
          color: '#fff',
          background:
            'radial-gradient(ellipse 72% 84% at 90% 10%, rgba(184,255,0,0.18), rgba(22,163,74,0.12) 44%, rgba(5,9,6,0.98) 76%)',
          marginBottom: 24,
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1fr) auto',
          gap: 20,
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start', flexWrap: 'wrap', minWidth: 0 }}>
          <div
            style={{
              width: 72,
              height: 72,
              borderRadius: 16,
              overflow: 'hidden',
              background: 'rgba(184,255,0,0.1)',
              display: 'grid',
              placeItems: 'center',
              flexShrink: 0,
            }}
          >
            {media ? (
              <img src={media.url} alt={media.alt} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            ) : (
              <Sparkles size={22} color="#b8ff00" strokeWidth={1.6} />
            )}
          </div>

          <div style={{ minWidth: 0, flex: '1 1 280px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', fontSize: '0.76rem', color: 'rgba(255,255,255,0.68)', marginBottom: 6 }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <MapPin size={12} color="#b8ff00" />
                {opp.city}, {opp.country}
              </span>
              <span>· {opp.industry}</span>
              <span>· {opp.dataState}</span>
              <span>· Updated {opp.updatedAt}</span>
            </div>
            <h1 style={{ fontSize: 'clamp(1.45rem, 2.8vw, 2.15rem)', fontWeight: 300, letterSpacing: '-0.03em', marginBottom: 6 }}>
              {opp.title}
            </h1>
            <p style={{ fontSize: '0.86rem', fontWeight: 300, color: 'rgba(255,255,255,0.72)', margin: 0, maxWidth: 620, lineHeight: 1.5 }}>
              {opp.rationale}
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10 }}>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.52)' }}>Opportunity score</div>
            <div className="wm-mono" style={{ fontSize: '2.1rem', fontWeight: 300, color: '#b8ff00', lineHeight: 1 }}>
              {opp.score}
            </div>
          </div>
          <ButtonToProgress
            loading={building}
            loadingLabel="Building store…"
            onClick={generateBusiness}
            className="wm-cta-solid wm-cta-lime"
            label={
              <>
                <span>Generate This Business</span>
                <ArrowRight size={14} strokeWidth={2} />
              </>
            }
          />
        </div>
      </div>

      {/* Main 2-column Intelligence Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(310px, 1fr))', gap: 18, alignItems: 'start' }}>
        {/* Left: Demand, Competition, Products, Suppliers */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
          {/* Demand Intelligence */}
          <section>
            {isInsufficient ? (
              <div className="wm-step-item">
                <div style={{ fontWeight: 500, fontSize: '0.96rem' }}>Search interest over time</div>
                <div className="wm-meta">
                  Insufficient data for {opp.city}, {opp.country}. No local search-interest API feed is connected yet, so no trend curve is displayed.
                </div>
              </div>
            ) : !isSignedIn ? (
              <div className="wm-locked-box">
                <div className="wm-locked-blur" />
                <div className="wm-locked-content">
                  <Lock size={18} color="#15803d" />
                  <div style={{ fontSize: '0.92rem', fontWeight: 500 }}>Historical demand chart</div>
                  <div className="wm-meta" style={{ maxWidth: 320 }}>
                    Free preview shows score ({opp.score}) and trend ({opp.trendDirection}). Sign in to unlock full 12-month charts.
                  </div>
                  <Link href="/signup" className="wm-cta-solid wm-cta-solid-sm" style={{ marginTop: 4 }}>
                    Unlock full intelligence
                  </Link>
                </div>
              </div>
            ) : (
              <MultiLineTrendChart
                title="Search interest over time"
                subtitle={`${opp.city}, ${opp.country} · Relative scale 0–100 (last 12 months)`}
                series={[{ name: opp.shortTitle, color: '#b8ff00', values: opp.searchInterestSeries }]}
                labels={MONTHS_12}
                tone="dark"
                height={180}
                sourceNote={`${opp.dataState} · Normalized relative interest, not actual sales · ${opp.sourceName} (${opp.updatedAt})`}
              />
            )}
          </section>

          {/* Competition & Price Distribution */}
          <section className="wm-step-item" style={{ background: '#f8faf8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 500 }}>Competitor price comparison</h2>
              <span className="wm-meta" style={{ fontSize: '0.72rem' }}>
                {opp.competitorPricePoints.listingsObserved} · {opp.competitorPricePoints.date}
              </span>
            </div>
            <PriceDistributionChart
              low={opp.competitorPricePoints.low}
              median={opp.competitorPricePoints.median}
              high={opp.competitorPricePoints.high}
              suggested={opp.costBreakdown.retailPrice}
              supplierCost={opp.costBreakdown.productCost}
              currency={opp.currencySymbol}
            />
          </section>

          {/* Suggested Product Catalogue */}
          <section className="wm-step-item" style={{ background: '#f8faf8' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 500 }}>Suggested product catalogue</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {opp.suggestedProducts.map((p) => (
                <div
                  key={p.title}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    padding: '10px 12px',
                    borderRadius: 10,
                    background: '#fff',
                    fontSize: '0.84rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 500, color: 'var(--wm-obsidian)' }}>{p.title}</div>
                    <div className="wm-meta" style={{ fontSize: '0.7rem' }}>{p.role}</div>
                  </div>
                  <div className="wm-mono" style={{ fontWeight: 500, color: 'var(--wm-green)' }}>
                    {opp.currencySymbol}{p.estRetail}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* Supplier Options */}
          <section className="wm-step-item" style={{ background: '#f8faf8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 500 }}>Supplier channels</h2>
              <span className="wm-meta" style={{ fontSize: '0.7rem' }}>Order a sample first</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {opp.supplierChannels.map((s) => (
                <div
                  key={s.name}
                  style={{
                    padding: '11px 12px',
                    borderRadius: 10,
                    background: '#fff',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 10,
                    flexWrap: 'wrap',
                    fontSize: '0.82rem',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 500 }}>{s.name}</div>
                    <div className="wm-meta" style={{ fontSize: '0.72rem' }}>{s.region} · {s.delivery}</div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, fontSize: '0.7rem', color: 'var(--wm-ink-2)' }}>
                    <span className="wm-mono">MOQ: {s.moq}</span>
                    {s.dropship && <span className="wm-tag wm-tag-ok" style={{ fontSize: '0.62rem' }}>Dropship</span>}
                    {s.privateLabel && <span className="wm-tag wm-tag-blue" style={{ fontSize: '0.62rem' }}>Private label</span>}
                  </div>
                </div>
              ))}
            </div>
            {!isSignedIn && (
              <div className="wm-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.72rem', marginTop: 4 }}>
                <Lock size={12} />
                <span>Direct wholesale contacts &amp; live quotes unlock with an account.</span>
              </div>
            )}
          </section>
        </div>

        {/* Right: Score Breakdown + Margin Simulator + Regional Fit */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
          {/* Transparent Score Breakdown */}
          <section className="wm-step-item" style={{ background: '#f8faf8' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1rem', fontWeight: 500 }}>Score breakdown</h2>
              <span className="wm-meta" style={{ fontSize: '0.72rem' }}>{opp.confidence} confidence</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {opp.scoreComponents.map((c) => (
                <div key={c.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', marginBottom: 4 }}>
                    <span style={{ fontWeight: 500 }}>{c.label}</span>
                    <span className="wm-mono" style={{ color: 'var(--wm-green)' }}>{c.score} · {c.state}</span>
                  </div>
                  <div style={{ height: 5, borderRadius: 99, background: '#e5ebe5', overflow: 'hidden' }}>
                    <div style={{ height: '100%', width: `${c.score}%`, background: '#15803d' }} />
                  </div>
                  <div className="wm-meta" style={{ fontSize: '0.68rem', marginTop: 2 }}>{c.note}</div>
                </div>
              ))}
            </div>
          </section>

          {/* Transparent Gross Margin Simulator */}
          <section className="wm-step-item" style={{ background: '#f8faf8' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 500 }}>Estimated gross margin</h2>
            <div className="wm-meta" style={{ fontSize: '0.72rem', marginTop: -6 }}>
              {opp.costBreakdown.includesTaxNote}
            </div>
            <ProfitSimulator
              defaultRetail={opp.costBreakdown.retailPrice}
              defaultSupplier={Math.round(opp.costBreakdown.productCost)}
              defaultShipping={Math.round(opp.costBreakdown.shippingCost)}
              currency={opp.currencySymbol}
            />
          </section>

          {/* Business Model Fit */}
          <section className="wm-step-item" style={{ background: '#f8faf8', fontSize: '0.82rem' }}>
            <h2 style={{ fontSize: '1rem', fontWeight: 500 }}>Market profile</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'auto 1fr', gap: '8px 14px' }}>
              <span className="wm-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Globe size={12} /> Target
              </span>
              <span>{opp.customerSegment}</span>

              <span className="wm-meta" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <TrendingUp size={12} /> Season
              </span>
              <span>{opp.seasonality}</span>

              <span className="wm-meta">Shipping</span>
              <span>{opp.shippingSuitability}</span>

              <span className="wm-meta">Language</span>
              <span>{opp.language}</span>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
