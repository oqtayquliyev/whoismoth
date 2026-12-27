'use client';

import { useEffect, useState } from 'react';
import type { BrandCategoryCode, CommerceBusiness, CommerceProduct } from '@/lib/commerce/types.ts';
import { formatMoney } from '@/lib/commerce/types.ts';
import {
  AUDIENCE_PRESETS,
  BRAND_CATEGORIES,
  BRAND_TAXONOMY,
  recommendBrandDirections,
  type BrandModifier,
  type BrandTaxonomyEntry,
} from '@/lib/commerce/brandEngine.ts';
import { renderBrandWordmark } from './StorefrontView.tsx';

function MiniStorePrototype({
  entry,
  business,
  products,
  isCurrent,
  applying,
  onApply,
}: {
  entry: BrandTaxonomyEntry;
  business: CommerceBusiness;
  products: CommerceProduct[];
  isCurrent: boolean;
  applying: boolean;
  onApply: (entry: BrandTaxonomyEntry) => void;
}) {
  const p = entry.palette;
  const prodA = products[0];
  const prodB = products[1] || products[0];
  const prodC = products[2] || products[0];
  const isSplit = entry.heroLayout === 'split' || entry.heroLayout === 'editorial-asymmetric' || entry.heroLayout === 'spec-column';
  const isDarkHero = entry.heroLayout === 'full-bleed';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        borderRadius: 16,
        overflow: 'hidden',
        background: '#fff',
        border: isCurrent ? '2px solid #15803d' : '1px solid #e4e8e4',
        boxShadow: isCurrent ? '0 14px 32px -18px rgba(21,128,61,0.38)' : '0 8px 24px -18px rgba(10,18,11,0.16)',
        minWidth: 0,
      }}
    >
      {/* Real Mini-Storefront Canvas using actual business products & copy */}
      <div
        style={{
          background: p.bg,
          color: p.ink,
          fontFamily: entry.typography.bodyFont,
          padding: isDarkHero ? 0 : '12px 14px 14px',
          minHeight: 236,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {/* Mini Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: entry.navStyle === 'centered-brand' ? 'center' : 'space-between',
            alignItems: 'center',
            padding: isDarkHero ? '10px 14px' : '0 0 8px',
            borderBottom: `1px solid ${p.border}`,
            position: 'relative',
            zIndex: 2,
            fontSize: '0.62rem',
          }}
        >
          <span style={{ transform: 'scale(0.68)', transformOrigin: entry.navStyle === 'centered-brand' ? 'center' : 'left center', display: 'inline-block' }}>
            {renderBrandWordmark(business.brand_name, entry, entry.typography.displayFont, p.ink, p.accent, p.accentInk, entry.displayWeight)}
          </span>
          {entry.navStyle !== 'centered-brand' && (
            <span
              style={{
                background: entry.buttonStyle === 'outline-crisp' ? 'transparent' : p.accent,
                color: entry.buttonStyle === 'outline-crisp' ? p.ink : p.accentInk,
                border: entry.buttonStyle === 'outline-crisp' ? `1px solid ${p.ink}` : 0,
                borderRadius: entry.buttonStyle === 'solid-pill' ? 99 : entry.typography.radius,
                padding: '2px 7px',
                fontWeight: 600,
              }}
            >
              Bag (0)
            </span>
          )}
        </div>

        {/* Mini Hero */}
        {isDarkHero && prodA ? (
          <div style={{ position: 'relative', minHeight: 118, display: 'flex', alignItems: 'flex-end', padding: '12px 14px' }}>
            <img src={prodA.image_url} alt={prodA.title} referrerPolicy="no-referrer" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', opacity: 0.45 }} />
            <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, transparent 0%, ${p.bg}ee 90%)` }} />
            <div style={{ position: 'relative', zIndex: 2 }}>
              <div
                style={{
                  fontFamily: entry.typography.displayFont,
                  fontSize: '1.05rem',
                  fontWeight: entry.displayWeight,
                  lineHeight: 1.05,
                  letterSpacing: entry.tracking,
                  textTransform: entry.uppercaseTitles ? 'uppercase' : 'none',
                  marginBottom: 6,
                }}
              >
                {entry.sampleHeadlineSuffix}
              </div>
              <span
                style={{
                  display: 'inline-block',
                  background: p.accent,
                  color: p.accentInk,
                  borderRadius: entry.buttonStyle === 'solid-pill' ? 99 : 2,
                  padding: '3px 9px',
                  fontSize: '0.62rem',
                  fontWeight: 600,
                }}
              >
                Explore →
              </span>
            </div>
          </div>
        ) : (
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: isSplit && prodA ? '1.15fr 0.85fr' : '1fr',
              gap: 10,
              alignItems: 'center',
              textAlign: entry.heroLayout === 'centered' ? 'center' : 'left',
              padding: '2px 0',
            }}
          >
            <div>
              <div
                style={{
                  fontFamily: entry.typography.displayFont,
                  fontSize: entry.heroLayout === 'magazine' ? '1.18rem' : '0.96rem',
                  fontWeight: entry.displayWeight,
                  lineHeight: 1.06,
                  letterSpacing: entry.tracking,
                  textTransform: entry.uppercaseTitles ? 'uppercase' : 'none',
                  marginBottom: 5,
                }}
              >
                {entry.sampleHeadlineSuffix}
              </div>
              <div style={{ fontSize: '0.6rem', color: p.muted, lineHeight: 1.35, marginBottom: 7 }}>
                {entry.positioningAngle}
              </div>
              <span
                style={{
                  display: 'inline-block',
                  background: entry.buttonStyle === 'outline-crisp' || entry.buttonStyle === 'underline-arrow' ? 'transparent' : p.accent,
                  color: entry.buttonStyle === 'outline-crisp' || entry.buttonStyle === 'underline-arrow' ? p.ink : p.accentInk,
                  border: entry.buttonStyle === 'outline-crisp' ? `1px solid ${p.ink}` : 0,
                  borderBottom: entry.buttonStyle === 'underline-arrow' ? `1.5px solid ${p.accent}` : undefined,
                  borderRadius: entry.buttonStyle === 'solid-pill' ? 99 : entry.typography.radius,
                  padding: '3px 9px',
                  fontSize: '0.6rem',
                  fontWeight: 600,
                }}
              >
                Shop now →
              </span>
            </div>
            {isSplit && prodA && (
              <img
                src={prodA.image_url}
                alt={prodA.title}
                referrerPolicy="no-referrer"
                style={{
                  width: '100%',
                  aspectRatio: entry.heroLayout === 'editorial-asymmetric' ? '3 / 4' : '4 / 3',
                  objectFit: 'cover',
                  borderRadius: entry.typography.radius,
                  border: `1px solid ${p.border}`,
                  maxHeight: 92,
                }}
              />
            )}
          </div>
        )}

        {/* Mini Actual Product Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: entry.gridStyle === 'editorial-2col' ? '1fr 1fr' : '1fr 1fr 1fr',
            gap: 6,
            padding: isDarkHero ? '0 14px 12px' : 0,
            marginTop: 'auto',
          }}
        >
          {[prodA, prodB, prodC].slice(0, entry.gridStyle === 'editorial-2col' ? 2 : 3).map((prod, idx) =>
            prod ? (
              <div
                key={`${entry.id}-${idx}`}
                style={{
                  background: p.surface,
                  border: entry.cardStyle === 'borderless' ? 0 : `1px solid ${p.border}`,
                  borderRadius: entry.typography.radius,
                  overflow: 'hidden',
                }}
              >
                <img src={prod.image_url} alt={prod.title} referrerPolicy="no-referrer" style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }} />
                <div style={{ padding: '4px 5px', fontSize: '0.56rem', lineHeight: 1.2 }}>
                  <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 500 }}>{prod.title}</div>
                  <div style={{ color: p.muted, fontFamily: 'monospace' }}>{formatMoney(prod.retail_price_cents, business.currency || 'EUR', business.active_locale)}</div>
                </div>
              </div>
            ) : null,
          )}
        </div>
      </div>

      {/* Metadata & Apply Footer */}
      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8, background: '#fff', borderTop: '1px solid #ecefec' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 500, color: '#0a120b', display: 'flex', alignItems: 'center', gap: 6 }}>
              <span>{entry.name}</span>
              {isCurrent && <span className="wm-tag wm-tag-ok" style={{ fontSize: '0.62rem' }}>Active</span>}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#5b695e' }}>
              {entry.categoryLabel} · {entry.heroLayout.replace('-', ' ')} · {entry.gridStyle}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 3, flexShrink: 0 }}>
            {[p.bg, p.surface, p.accent, p.ink].map((hex, i) => (
              <span key={`${entry.id}-sw-${i}`} title={hex} style={{ width: 12, height: 12, borderRadius: 99, background: hex, border: '1px solid rgba(0,0,0,0.12)' }} />
            ))}
          </div>
        </div>
        <div style={{ fontSize: '0.72rem', color: '#475569', lineHeight: 1.38 }}>
          {entry.personality} · For {entry.audience.toLowerCase()}
        </div>
        <button
          type="button"
          disabled={applying || isCurrent}
          onClick={() => onApply(entry)}
          className={isCurrent ? 'wm-btn wm-btn-sm' : 'wm-cta-solid wm-cta-solid-sm'}
          style={{ width: '100%', justifyContent: 'center' }}
        >
          {isCurrent ? 'Currently applied' : applying ? 'Applying…' : 'Use this brand direction'}
        </button>
      </div>
    </div>
  );
}

export function BrandPrototypeDrawer({
  open,
  onClose,
  business,
  products,
  onApplied,
}: {
  open: boolean;
  onClose: () => void;
  business: CommerceBusiness;
  products: CommerceProduct[];
  onApplied: (updated: CommerceBusiness, summary: string) => void;
}) {
  const [tab, setTab] = useState<'recommended' | 'library'>('recommended');
  const [modifier, setModifier] = useState<BrandModifier>('default');
  const [audience, setAudience] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | BrandCategoryCode>('ALL');
  const [seed, setSeed] = useState(1);
  const [excludeIds, setExcludeIds] = useState<string[]>([]);
  const [concepts, setConcepts] = useState<BrandTaxonomyEntry[]>(() =>
    recommendBrandDirections({
      category: business.category,
      prompt: business.prompt,
      country: business.market_country,
      count: 3,
      seed: 1,
    }),
  );
  const [loading, setLoading] = useState(false);
  const [applyingId, setApplyingId] = useState('');
  const [error, setError] = useState('');

  const currentKitId = business.directions_json[business.active_direction]?.brandKit?.id || business.config_json.brandKit?.id;

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  async function generate(nextMod: BrandModifier, extraExclude: string[] = [], nextAudience = audience) {
    setLoading(true);
    setError('');
    setModifier(nextMod);
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    try {
      const res = await fetch('/api/commerce/brands/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id,
          modifier: nextMod,
          audience: nextAudience,
          excludeIds: extraExclude,
          count: 3,
          seed: nextSeed,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.directions)) {
        setConcepts(data.directions);
      } else {
        setError(data.error || 'Could not generate new concepts.');
      }
    } catch {
      setError('Network error while generating brand directions.');
    } finally {
      setLoading(false);
    }
  }

  async function applyBrand(entry: BrandTaxonomyEntry) {
    setApplyingId(entry.id);
    setError('');
    try {
      const res = await fetch('/api/commerce/brands/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessId: business.id,
          directionId: entry.id,
          audience: audience || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.business) {
        onApplied(data.business, data.summary || `Applied ${entry.name}`);
        onClose();
      } else {
        setError(data.error || 'Could not apply brand direction.');
      }
    } catch {
      setError('Network error while applying brand kit.');
    } finally {
      setApplyingId('');
    }
  }

  const libraryItems =
    categoryFilter === 'ALL'
      ? BRAND_TAXONOMY
      : BRAND_TAXONOMY.filter((d) => d.category === categoryFilter);

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 90,
        background: 'rgba(5, 8, 5, 0.72)',
        backdropFilter: 'blur(8px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
      }}
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: 'min(1180px, 98vw)',
          maxHeight: '90vh',
          background: '#fafbfa',
          color: '#0a120b',
          borderRadius: 20,
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 32px 80px -24px rgba(0,0,0,0.55)',
        }}
      >
        {/* Header */}
        <div style={{ padding: '18px 22px', background: '#fff', borderBottom: '1px solid #e4e8e4', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: '0.72rem', color: '#15803d', fontWeight: 500 }}>
              100-Direction Brand Identity Engine · Products & SEO preserved
            </div>
            <h2 style={{ fontSize: '1.3rem', fontWeight: 400, margin: '2px 0 0', letterSpacing: '-0.025em' }}>
              Brand directions for {business.brand_name}
            </h2>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button type="button" onClick={() => setTab('recommended')} className={`wm-btn wm-btn-sm ${tab === 'recommended' ? 'wm-btn-blue' : ''}`}>
              Recommended (3)
            </button>
            <button type="button" onClick={() => setTab('library')} className={`wm-btn wm-btn-sm ${tab === 'library' ? 'wm-btn-blue' : ''}`}>
              Browse all 100
            </button>
            <button type="button" onClick={onClose} className="wm-btn wm-btn-sm wm-btn-ghost" aria-label="Close brand explorer">
              ×
            </button>
          </div>
        </div>

        {/* Action / Refinement Strip */}
        <div style={{ padding: '12px 22px', background: '#f4f7f4', borderBottom: '1px solid #e4e8e4', display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between' }}>
          {tab === 'recommended' ? (
            <>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    const nextEx = [...excludeIds, ...concepts.map((c) => c.id)].slice(-60);
                    setExcludeIds(nextEx);
                    generate('generate_more', nextEx);
                  }}
                  className="wm-cta-solid wm-cta-solid-sm"
                >
                  {loading ? 'Generating…' : 'Generate more concepts'}
                </button>
                {(
                  [
                    ['more_premium', 'More premium'],
                    ['more_playful', 'More playful'],
                    ['more_technical', 'More technical'],
                    ['more_editorial', 'More editorial'],
                    ['change_personality', 'Try dark / bold'],
                  ] as [BrandModifier, string][]
                ).map(([mod, lbl]) => (
                  <button
                    key={mod}
                    type="button"
                    disabled={loading}
                    onClick={() => generate(mod, concepts.map((c) => c.id))}
                    className={`wm-btn wm-btn-sm ${modifier === mod ? 'wm-btn-blue' : ''}`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
              <select
                value={audience}
                onChange={(e) => {
                  const val = e.target.value;
                  setAudience(val);
                  generate('change_audience', [], val);
                }}
                className="wm-select"
                style={{ width: 'auto', minWidth: 220, height: 32, padding: '0 10px', fontSize: '0.78rem' }}
                aria-label="Target audience"
              >
                <option value="">Audience: auto-matched</option>
                {AUDIENCE_PRESETS.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </>
          ) : (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                onClick={() => setCategoryFilter('ALL')}
                className={`wm-btn wm-btn-sm ${categoryFilter === 'ALL' ? 'wm-btn-blue' : ''}`}
              >
                All ({BRAND_TAXONOMY.length})
              </button>
              {BRAND_CATEGORIES.map((c) => (
                <button
                  key={c.code}
                  type="button"
                  onClick={() => setCategoryFilter(c.code)}
                  className={`wm-btn wm-btn-sm ${categoryFilter === c.code ? 'wm-btn-blue' : ''}`}
                >
                  {c.code}. {c.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        <div style={{ padding: 22, overflowY: 'auto', flex: 1 }}>
          {error && (
            <div style={{ background: '#fff1f2', color: '#be123c', padding: '10px 14px', borderRadius: 10, marginBottom: 14, fontSize: '0.84rem' }}>
              {error}
            </div>
          )}

          {tab === 'recommended' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 16 }}>
              {concepts.map((entry) => (
                <MiniStorePrototype
                  key={entry.id}
                  entry={entry}
                  business={business}
                  products={products}
                  isCurrent={currentKitId === entry.id}
                  applying={applyingId === entry.id}
                  onApply={applyBrand}
                />
              ))}
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: 14 }}>
              {libraryItems.map((entry) => (
                <MiniStorePrototype
                  key={entry.id}
                  entry={entry}
                  business={business}
                  products={products}
                  isCurrent={currentKitId === entry.id}
                  applying={applyingId === entry.id}
                  onApply={applyBrand}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
