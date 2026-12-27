'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { MarketOpportunity } from '@/lib/commerce/types.ts';
import { formatMoney } from '@/lib/commerce/types.ts';

function statusTagClass(status: string) {
  if (status === 'Verified') return 'wm-tag wm-tag-ok';
  if (status === 'Estimated') return 'wm-tag wm-tag-blue';
  return 'wm-tag wm-tag-warn';
}

export function DiscoverWorkspace({
  initialOpportunities,
  regions,
}: {
  initialOpportunities: MarketOpportunity[];
  regions: { country: string; region: string; city: string }[];
}) {
  const router = useRouter();
  const [region, setRegion] = useState('All Germany');
  const [sort, setSort] = useState('score');
  const [query, setQuery] = useState('');
  const [buildingId, setBuildingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string>(initialOpportunities[0]?.id || '');

  const filtered = useMemo(() => {
    let out = [...initialOpportunities];
    if (region !== 'All Germany') {
      out = out.filter((o) => o.region === region);
    }
    if (query.trim()) {
      const q = query.trim().toLowerCase();
      out = out.filter(
        (o) =>
          o.title.toLowerCase().includes(q) ||
          o.city.toLowerCase().includes(q) ||
          o.summary.toLowerCase().includes(q),
      );
    }
    if (sort === 'margin') out.sort((a, b) => b.est_margin_pct - a.est_margin_pct);
    else if (sort === 'competition') out.sort((a, b) => b.metrics_json.scores.competition - a.metrics_json.scores.competition);
    else out.sort((a, b) => b.overall_score - a.overall_score);
    return out;
  }, [initialOpportunities, region, sort, query]);

  const selected = filtered.find((o) => o.id === selectedId) || filtered[0];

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
    <div className="wm-container" style={{ padding: '44px clamp(18px, 4vw, 36px) 84px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: 20, flexWrap: 'wrap', marginBottom: 28 }}>
        <div>
          <div className="wm-eyebrow" style={{ marginBottom: 8 }}>Germany · Travel Accessories · Demo Benchmark</div>
          <h1 className="wm-serif" style={{ fontSize: 'clamp(2.2rem, 4.4vw, 3.2rem)', color: 'var(--wm-navy)', margin: 0 }}>
            Discover market opportunities
          </h1>
        </div>
        <span className="wm-tag wm-tag-blue">6 ranked v1 niches</span>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 24 }}>
        <input
          className="wm-input"
          style={{ maxWidth: 280 }}
          placeholder="Search city or product…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <select className="wm-select" style={{ maxWidth: 220 }} value={region} onChange={(e) => setRegion(e.target.value)}>
          {regions.map((r) => (
            <option key={r.region} value={r.region}>
              {r.region}{r.city ? ` (${r.city})` : ''}
            </option>
          ))}
        </select>
        <select className="wm-select" style={{ maxWidth: 190 }} value={sort} onChange={(e) => setSort(e.target.value)}>
          <option value="score">Sort: Opportunity score</option>
          <option value="margin">Sort: Est. net margin</option>
          <option value="competition">Sort: Lower competition</option>
        </select>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(290px, 0.9fr)', gap: 24, alignItems: 'start' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {filtered.length === 0 ? (
            <div className="wm-card" style={{ textAlign: 'center', color: 'var(--wm-muted)' }}>
              No matching opportunities for that filter.
            </div>
          ) : (
            filtered.map((opp) => {
              const isSelected = selected?.id === opp.id;
              return (
                <div
                  key={opp.id}
                  onClick={() => setSelectedId(opp.id)}
                  className="wm-card"
                  style={{
                    cursor: 'pointer',
                    borderColor: isSelected ? 'var(--wm-blue)' : 'var(--wm-line)',
                    background: isSelected ? '#f8fbff' : '#fff',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 8 }}>
                    <div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--wm-muted)', marginBottom: 4 }}>
                        {opp.region} · {opp.city} · {opp.source_date}
                      </div>
                      <h2 style={{ fontFamily: 'var(--wm-serif)', fontWeight: 400, fontSize: '1.38rem', color: 'var(--wm-navy)', margin: 0 }}>
                        {opp.title}
                      </h2>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div className="wm-mono" style={{ fontSize: '1.45rem', fontWeight: 600, color: 'var(--wm-blue)', lineHeight: 1 }}>
                        {opp.overall_score}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--wm-muted)' }}>Score</div>
                    </div>
                  </div>

                  <p style={{ fontSize: '0.88rem', color: 'var(--wm-ink-2)', lineHeight: 1.5, margin: '0 0 14px' }}>
                    {opp.summary}
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <span className={statusTagClass(opp.data_status)}>{opp.data_status}</span>
                      <span className="wm-mono" style={{ fontSize: '0.8rem', color: 'var(--wm-muted)' }}>
                        {formatMoney(opp.price_min_cents)}–{formatMoney(opp.price_max_cents)}
                      </span>
                      <span className="wm-mono" style={{ fontSize: '0.8rem', color: 'var(--wm-ink-2)' }}>
                        Est. {opp.est_margin_pct}% margin
                      </span>
                    </div>

                    <button
                      type="button"
                      className="wm-btn wm-btn-primary wm-btn-sm"
                      disabled={buildingId === opp.id}
                      onClick={(e) => {
                        e.stopPropagation();
                        buildFromOpportunity(opp);
                      }}
                    >
                      <span>{buildingId === opp.id ? 'Building…' : 'Build this business'}</span>
                      <span className="wm-btn-arrow">→</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Detail panel */}
        {selected && (
          <aside className="wm-card" style={{ position: 'sticky', top: 84 }}>
            <div style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--wm-muted)', marginBottom: 6 }}>
              {selected.source_name} · {selected.confidence} confidence
            </div>
            <h3 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.45rem', fontWeight: 400, color: 'var(--wm-navy)', margin: '0 0 16px' }}>
              {selected.title}
            </h3>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 18 }}>
              {Object.entries(selected.metrics_json.scores).map(([k, v]) => (
                <div key={k} style={{ padding: '8px 10px', borderRadius: 10, background: 'var(--wm-surface)', border: '1px solid #eef2f6' }}>
                  <div style={{ fontSize: '0.72rem', color: 'var(--wm-muted)', textTransform: 'capitalize' }}>
                    {k.replace(/([A-Z])/g, ' $1')}
                  </div>
                  <div className="wm-mono" style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--wm-navy)' }}>
                    {v}/100
                  </div>
                </div>
              ))}
            </div>

            <div style={{ borderTop: '1px solid var(--wm-line)', paddingTop: 14, marginBottom: 18 }}>
              {selected.metrics_json.details.map((d) => (
                <div key={d.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, padding: '7px 0', fontSize: '0.84rem' }}>
                  <div>
                    <div style={{ fontWeight: 600, color: 'var(--wm-navy)' }}>{d.label}</div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--wm-muted)' }}>{d.source} · {d.date}</div>
                  </div>
                  <div style={{ textAlign: 'right' }}>
                    <div style={{ fontWeight: 600 }}>{d.value}</div>
                    <span className={statusTagClass(d.status)} style={{ fontSize: '0.68rem', padding: '1px 6px' }}>
                      {d.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="wm-btn wm-btn-primary"
              style={{ width: '100%', justifyContent: 'space-between' }}
              disabled={buildingId === selected.id}
              onClick={() => buildFromOpportunity(selected)}
            >
              <span>{buildingId === selected.id ? 'Generating store…' : `Launch preview in ${selected.city}`}</span>
              <span className="wm-btn-arrow">→</span>
            </button>
          </aside>
        )}
      </div>
    </div>
  );
}
