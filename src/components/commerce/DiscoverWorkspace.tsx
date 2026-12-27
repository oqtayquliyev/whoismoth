'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MarketOpportunity } from '@/lib/commerce/types.ts';
import { formatMoney } from '@/lib/commerce/types.ts';
import { GLOBAL_CATEGORIES, GLOBAL_MARKETS } from '@/lib/commerce/knowledge.ts';
import {
  ButtonToProgress,
  CursorSpotlight,
  LiquidHeart,
  MagneticButton,
  SearchExpansion,
} from '@/components/motion/MotionPrimitives.tsx';

function statusTagClass(status: string) {
  if (status === 'Verified') return 'wm-tag wm-tag-ok';
  if (status === 'Estimated') return 'wm-tag wm-tag-blue';
  return 'wm-tag wm-tag-warn';
}

export function DiscoverWorkspace({
  initialOpportunities,
}: {
  initialOpportunities: MarketOpportunity[];
  regions?: { country: string; region: string; city: string }[];
}) {
  const router = useRouter();
  const [sort, setSort] = useState('score');
  const [query, setQuery] = useState('');
  const [customCountry, setCustomCountry] = useState('WW');
  const [customCategory, setCustomCategory] = useState(GLOBAL_CATEGORIES[0]);
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(initialOpportunities[0]?.id || '');

  const filtered = useMemo(() => {
    let out = [...initialOpportunities];
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      out = out.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.city.toLowerCase().includes(q) ||
          o.region.toLowerCase().includes(q) ||
          o.category.toLowerCase().includes(q),
      );
    }
    if (sort === 'margin') out.sort((a, b) => b.est_margin_pct - a.est_margin_pct);
    else if (sort === 'competition') out.sort((a, b) => b.metrics_json.scores.competition - a.metrics_json.scores.competition);
    else out.sort((a, b) => b.overall_score - a.overall_score);
    return out;
  }, [initialOpportunities, sort, query]);

  const selected = filtered.find((o) => o.id === selectedId) || filtered[0];

  async function buildCustom() {
    const market = GLOBAL_MARKETS.find((m) => m.code === customCountry) || GLOBAL_MARKETS[0];
    setBuildingId('custom');
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${customCategory} store for ${market.country}`,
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

  return (
    <div className="wm-container" style={{ padding: '36px clamp(16px, 3.5vw, 32px) 76px' }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 16, flexWrap: 'wrap', marginBottom: 22 }}>
        <div>
          <h1 className="wm-page-title">Explore markets</h1>
          <div className="wm-meta" style={{ marginTop: 4 }}>Build for any country and category, or pick a researched niche below.</div>
        </div>
      </div>

      {/* Worldwide Quick Launcher */}
      <div
        className="wm-card"
        style={{
          marginBottom: 22,
          background: 'var(--wm-surface)',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 10,
          alignItems: 'end',
        }}
      >
        <label style={{ display: 'block' }}>
          <span className="wm-label">Country or region</span>
          <select className="wm-select" value={customCountry} onChange={(e) => setCustomCountry(e.target.value)}>
            {GLOBAL_MARKETS.map((m) => (
              <option key={m.code} value={m.code}>{m.flag} {m.country}</option>
            ))}
          </select>
        </label>
        <label style={{ display: 'block' }}>
          <span className="wm-label">Category</span>
          <select className="wm-select" value={customCategory} onChange={(e) => setCustomCategory(e.target.value)}>
            {GLOBAL_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </label>
        <ButtonToProgress
          loading={buildingId === 'custom'}
          loadingLabel="Creating…"
          onClick={buildCustom}
          className="wm-btn wm-btn-primary"
          style={{ justifyContent: 'space-between', height: 38 }}
          label={
            <>
              <span>Create custom store</span>
              <span className="wm-btn-arrow">→</span>
            </>
          }
        />
      </div>

      {/* Filter Row */}
      <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap', marginBottom: 16 }}>
        <SearchExpansion value={query} onChange={setQuery} placeholder="Search city or niche…" expandedWidth={260} />
        <select className="wm-select" style={{ maxWidth: 190 }} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="score">Sort: Overall score</option>
          <option value="margin">Sort: Est. margin</option>
          <option value="competition">Sort: Lower competition</option>
        </select>
      </div>

      {/* Master-Detail Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 18, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
          {filtered.length === 0 ? (
            <div className="wm-card wm-meta" style={{ textAlign: 'center' }}>No matching niches.</div>
          ) : (
            filtered.map((opp) => {
              const isSelected = selected?.id === opp.id;
              return (
                <CursorSpotlight
                  key={opp.id}
                  tone="light"
                  onClick={() => setSelectedId(opp.id)}
                  className="wm-card"
                  style={{
                    cursor: 'pointer',
                    padding: 15,
                    borderColor: isSelected ? 'var(--wm-blue)' : 'var(--wm-line)',
                    background: isSelected ? '#f8fbff' : '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                    <div style={{ minWidth: 0 }}>
                      <div className="wm-meta" style={{ fontSize: '0.72rem', marginBottom: 3 }}>
                        {opp.city} · {opp.category}
                      </div>
                      <h2 className="wm-card-title">{opp.title}</h2>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                      <LiquidHeart storageKey={`opp:${opp.id}`} label={`Save ${opp.title}`} />
                      <div className="wm-mono" style={{ fontSize: '1.15rem', color: 'var(--wm-blue)' }}>
                        {opp.overall_score}
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className={statusTagClass(opp.data_status)}>{opp.data_status}</span>
                      <span className="wm-mono wm-meta">{formatMoney(opp.price_min_cents)}–{formatMoney(opp.price_max_cents)}</span>
                      <span className="wm-mono wm-meta">~{opp.est_margin_pct}%</span>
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
            })
          )}
        </div>

        {/* Compact Infographic Detail Panel */}
        {selected && (
          <aside className="wm-card" style={{ position: 'sticky', top: 76 }}>
            <div className="wm-meta" style={{ marginBottom: 4 }}>
              {selected.city}, {selected.country} · {selected.confidence} confidence
            </div>
            <h3 className="wm-sec-title" style={{ marginBottom: 14 }}>{selected.title}</h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {Object.entries(selected.metrics_json.scores).map(([k, v]) => (
                <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="wm-meta" style={{ width: 92, textTransform: 'capitalize', fontSize: '0.74rem' }}>
                    {k.replace(/([A-Z])/g, ' $1')}
                  </span>
                  <div style={{ flex: 1, height: 5, background: '#f1f5f9', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ width: `${v}%`, height: '100%', background: 'var(--wm-blue)', borderRadius: 99 }} />
                  </div>
                  <span className="wm-mono wm-meta" style={{ width: 26, textAlign: 'right', fontSize: '0.72rem' }}>{v}</span>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 12, marginBottom: 16, display: 'flex', flexDirection: 'column', gap: 7 }}>
              {selected.metrics_json.details.map((d) => (
                <div key={d.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, fontSize: '0.8rem' }}>
                  <span style={{ color: 'var(--wm-ink-2)' }}>{d.label}</span>
                  <span style={{ color: 'var(--wm-obsidian)', fontWeight: 500 }}>{d.value}</span>
                </div>
              ))}
            </div>

            <MagneticButton
              className="wm-btn wm-btn-primary wm-btn-sm"
              style={{ width: '100%', justifyContent: 'space-between' }}
              disabled={buildingId === selected.id}
              onClick={() => buildFromOpportunity(selected)}
            >
              <span>{buildingId === selected.id ? 'Creating…' : `Create store in ${selected.city}`}</span>
              <span className="wm-btn-arrow">→</span>
            </MagneticButton>
          </aside>
        )}
      </div>
    </div>
  );
}
