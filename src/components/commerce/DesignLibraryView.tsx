'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Check } from 'lucide-react';
import { Mascot } from '@/components/Mascot.tsx';
import { ButtonToProgress, CursorSpotlight } from '@/components/motion/MotionPrimitives.tsx';

interface StylePreset {
  id: string;
  name: string;
  industry: string;
  personality: 'Minimal' | 'Editorial' | 'Technical' | 'Organic' | 'Bold';
  surface: string;
  ink: string;
  accent: string;
  muted: string;
  layoutType: 'split' | 'centered' | 'grid' | 'asymmetric';
  summary: string;
  sections: string[];
}

const STYLE_PRESETS: StylePreset[] = [
  { id: 'editorial', name: 'Editorial', industry: 'Fashion & Travel', personality: 'Editorial', surface: '#f7f5f0', ink: '#141413', accent: '#15803d', muted: '#6b665d', layoutType: 'asymmetric', summary: 'Magazine-paced hero, generous whitespace, origin storytelling.', sections: ['Lookbook hero', 'Story split', 'Featured edit', 'FAQ'] },
  { id: 'minimal', name: 'Minimal', industry: 'Home & Kitchen', personality: 'Minimal', surface: '#ffffff', ink: '#0a120b', accent: '#15803d', muted: '#64748b', layoutType: 'centered', summary: 'Quiet grid, crisp product framing, single clear action.', sections: ['Calm hero', '3-col catalog', 'Dimensions', 'Guarantee'] },
  { id: 'luxury', name: 'Luxury', industry: 'Jewelry & Beauty', personality: 'Editorial', surface: '#0b0e0b', ink: '#f8faf8', accent: '#b8ff00', muted: '#9ca89c', layoutType: 'centered', summary: 'Deep obsidian canvas, spacious ratios, luminous accents.', sections: ['Full-bleed hero', 'Signature piece', 'Craft note', 'Private care'] },
  { id: 'brutalist', name: 'Brutalist', industry: 'Streetwear & Audio', personality: 'Bold', surface: '#f2f5f2', ink: '#050805', accent: '#16a34a', muted: '#4b5563', layoutType: 'grid', summary: 'Strong hairline blocks, raw clarity, high-contrast offers.', sections: ['Block banner', 'Dense drop grid', 'Spec table', 'Reviews'] },
  { id: 'scandinavian', name: 'Scandinavian', industry: 'Furniture & Living', personality: 'Minimal', surface: '#f6f7f4', ink: '#1f2922', accent: '#15803d', muted: '#5d6b60', layoutType: 'split', summary: 'Balanced light neutrality, room-by-room navigation.', sections: ['Split welcome', 'Room tiles', 'Material guide', 'Shipping'] },
  { id: 'japanese', name: 'Japanese', industry: 'Tea & Stationery', personality: 'Minimal', surface: '#faf9f5', ink: '#1c1d19', accent: '#3f6212', muted: '#6b7063', layoutType: 'asymmetric', summary: 'Measured vertical cadence, delicate rules, tactile focus.', sections: ['Quiet intro', 'Ritual guide', 'Pairings', 'Care notes'] },
  { id: 'organic', name: 'Organic', industry: 'Gardening & Wellness', personality: 'Organic', surface: '#f0f7f0', ink: '#102414', accent: '#15803d', muted: '#4a6650', layoutType: 'split', summary: 'Botanical warmth, rounded softness, ingredient transparency.', sections: ['Natural hero', 'Sourcing map', 'Starter bundle', 'Journal'] },
  { id: 'playful', name: 'Playful', industry: 'Pets & Hobbies', personality: 'Bold', surface: '#fbfff5', ink: '#0a120b', accent: '#16a34a', muted: '#4f624c', layoutType: 'grid', summary: 'Lively spacing, clear size guidance, friendly bundles.', sections: ['Friendly hero', 'Size picker', 'Top picks', 'Community'] },
  { id: 'technical', name: 'Technical', industry: 'Desk & Electronics', personality: 'Technical', surface: '#070d08', ink: '#edf7ee', accent: '#b8ff00', muted: '#8ca18e', layoutType: 'split', summary: 'Precision dark cards, compatibility tables, clean specs.', sections: ['Spec hero', 'Compatibility', 'Compare grid', 'Tech FAQ'] },
  { id: 'industrial', name: 'Industrial', industry: 'DIY & Cycling', personality: 'Technical', surface: '#111512', ink: '#f2f5f2', accent: '#84cc16', muted: '#8a948c', layoutType: 'grid', summary: 'Rugged utility blocks, spare parts, weight & fit specs.', sections: ['Utility hero', 'Kit breakdown', 'Load tests', 'Warranty'] },
  { id: 'botanical', name: 'Botanical', industry: 'Plant Care & Home', personality: 'Organic', surface: '#ecf6ee', ink: '#122916', accent: '#166534', muted: '#47684c', layoutType: 'asymmetric', summary: 'Airy leaf-tinted canvas, seasonal care timelines.', sections: ['Season hero', 'Care strip', 'Indoor collection', 'Tips'] },
  { id: 'architectural', name: 'Architectural', industry: 'Office & Lighting', personality: 'Editorial', surface: '#f4f5f4', ink: '#0e130f', accent: '#15803d', muted: '#5a635c', layoutType: 'asymmetric', summary: 'Measured grid proportions, clean framing, project focus.', sections: ['Grid hero', 'Elevation spec', 'Finish swatches', 'Trade'] },
];

function MiniStoreComposition({ style }: { style: StylePreset }) {
  return (
    <div
      style={{
        background: style.surface,
        color: style.ink,
        borderRadius: 12,
        padding: 12,
        border: '1px solid rgba(0,0,0,0.08)',
        display: 'flex',
        flexDirection: 'column',
        gap: 9,
        minHeight: 192,
      }}
    >
      {/* Top nav skeleton */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 6, borderBottom: `1px solid ${style.muted}33` }}>
        <div style={{ width: 46, height: 6, borderRadius: 3, background: style.ink }} />
        <div style={{ display: 'flex', gap: 6 }}>
          <span style={{ width: 18, height: 4, borderRadius: 2, background: style.muted, opacity: 0.6 }} />
          <span style={{ width: 18, height: 4, borderRadius: 2, background: style.muted, opacity: 0.6 }} />
          <span style={{ width: 14, height: 4, borderRadius: 2, background: style.accent }} />
        </div>
      </div>

      {/* Distinct hero composition */}
      {style.layoutType === 'split' && (
        <div style={{ display: 'grid', gridTemplateColumns: '1.1fr 0.9fr', gap: 8, alignItems: 'center', flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div style={{ width: '88%', height: 9, borderRadius: 3, background: style.ink }} />
            <div style={{ width: '62%', height: 5, borderRadius: 2, background: style.muted, opacity: 0.65 }} />
            <div style={{ width: 44, height: 14, borderRadius: 99, background: style.accent, marginTop: 4 }} />
          </div>
          <div style={{ height: 76, borderRadius: 8, background: `${style.accent}24`, border: `1px solid ${style.accent}44` }} />
        </div>
      )}

      {style.layoutType === 'centered' && (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 6, padding: '10px 0' }}>
          <div style={{ width: '72%', height: 9, borderRadius: 3, background: style.ink }} />
          <div style={{ width: '50%', height: 5, borderRadius: 2, background: style.muted, opacity: 0.6 }} />
          <div style={{ width: 52, height: 14, borderRadius: 99, background: style.accent, marginTop: 2 }} />
        </div>
      )}

      {style.layoutType === 'asymmetric' && (
        <div style={{ display: 'grid', gridTemplateColumns: '0.65fr 1.35fr', gap: 8, alignItems: 'end', flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            <div style={{ width: '100%', height: 8, borderRadius: 2, background: style.ink }} />
            <div style={{ width: '75%', height: 8, borderRadius: 2, background: style.ink }} />
            <div style={{ width: 38, height: 12, borderRadius: 4, background: style.accent, marginTop: 4 }} />
          </div>
          <div style={{ height: 78, borderRadius: 6, background: `linear-gradient(135deg, ${style.accent}30, ${style.muted}22)` }} />
        </div>
      )}

      {style.layoutType === 'grid' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
          {[0, 1, 2].map((i) => (
            <div key={i} style={{ height: 56, borderRadius: 6, border: `1px solid ${style.ink}22`, background: i === 1 ? `${style.accent}26` : `${style.muted}14` }} />
          ))}
        </div>
      )}

      {/* Lower product cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, marginTop: 'auto' }}>
        {[0, 1, 2].map((i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ height: 34, borderRadius: 5, background: `${style.muted}22` }} />
            <div style={{ width: '72%', height: 4, borderRadius: 2, background: style.ink, opacity: 0.7 }} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function DesignLibraryView() {
  const router = useRouter();
  const [filter, setFilter] = useState<'All' | StylePreset['personality']>('All');
  const [buildingId, setBuildingId] = useState<string | null>(null);

  const visible = useMemo(
    () => (filter === 'All' ? STYLE_PRESETS : STYLE_PRESETS.filter((s) => s.personality === filter)),
    [filter],
  );

  async function applyStyle(preset: StylePreset) {
    setBuildingId(preset.id);
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: `${preset.name} style ${preset.industry} online store`,
          entryMode: 'build',
          country: 'WW',
          region: 'Global',
          city: 'Worldwide',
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
    <div className="wm-container" style={{ padding: '32px clamp(16px, 3.5vw, 32px) 84px' }}>
      <div
        className="wm-grain-surface"
        style={{
          background: 'radial-gradient(ellipse 68% 85% at 88% 15%, rgba(184,255,0,0.18), rgba(7,13,8,0.96) 66%)',
          border: '1px solid rgba(184,255,0,0.14)',
          color: '#fff',
          borderRadius: 18,
          padding: 'clamp(22px, 3vw, 32px)',
          marginBottom: 22,
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h1 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.1rem)', fontWeight: 300, letterSpacing: '-0.03em', marginBottom: 6 }}>
            Design Library
          </h1>
          <p style={{ fontSize: '0.88rem', color: 'rgba(255,255,255,0.68)', margin: 0, maxWidth: 520 }}>
            Explore 12 distinct storefront compositions. Every style adapts layout, hierarchy, and section order to your industry.
          </p>
        </div>
        <Mascot pose={3} size={86} float />
      </div>

      {/* Personality filter row */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 18 }}>
        {(['All', 'Minimal', 'Editorial', 'Technical', 'Organic', 'Bold'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setFilter(p)}
            className="wm-btn wm-btn-sm"
            style={{
              borderColor: filter === p ? 'var(--wm-green-mid)' : 'var(--wm-line)',
              background: filter === p ? '#f0fdf4' : '#fff',
              color: filter === p ? 'var(--wm-green)' : 'var(--wm-ink-2)',
            }}
          >
            {filter === p && <Check size={13} />}
            <span>{p}</span>
          </button>
        ))}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 16 }}>
        {visible.map((preset) => (
          <CursorSpotlight key={preset.id} tone="light" className="wm-card" style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <MiniStoreComposition style={preset} />
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <h2 style={{ fontSize: '0.96rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>{preset.name}</h2>
                <span className="wm-meta" style={{ fontSize: '0.72rem' }}>{preset.personality}</span>
              </div>
              <div className="wm-meta" style={{ fontSize: '0.76rem', marginTop: 2 }}>{preset.industry}</div>
              <p style={{ fontSize: '0.78rem', color: 'var(--wm-ink-2)', margin: '6px 0 0', lineHeight: 1.45 }}>{preset.summary}</p>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 'auto' }}>
              {preset.sections.map((sec, idx) => (
                <span key={sec} style={{ fontSize: '0.68rem', color: 'var(--wm-muted)' }}>
                  {sec}{idx < preset.sections.length - 1 ? ' ·' : ''}
                </span>
              ))}
            </div>
            <ButtonToProgress
              loading={buildingId === preset.id}
              loadingLabel="Creating…"
              onClick={() => applyStyle(preset)}
              className="wm-btn-luminous wm-btn-luminous-sm"
              style={{ width: '100%', justifyContent: 'space-between', height: 34 }}
              label={
                <>
                  <span>Start with {preset.name}</span>
                  <ArrowRight size={13} strokeWidth={2} />
                </>
              }
            />
          </CursorSpotlight>
        ))}
      </div>
    </div>
  );
}
