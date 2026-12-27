'use client';

import { useEffect, useState } from 'react';
import type { CommerceBusiness, CommerceProduct, GenerationJob } from '@/lib/commerce/types.ts';
import { formatMoney } from '@/lib/commerce/types.ts';
import { LiquidLoader } from '@/components/motion/MotionPrimitives.tsx';

type StageStatus = 'waiting' | 'processing' | 'completed' | 'needs_attention' | 'failed';

interface TimelineStage {
  num: number;
  title: string;
  subtitle: string;
  status: StageStatus;
  detail: string;
}

const CITY_COORDS: Record<string, { x: number; y: number }> = {
  Munich: { x: 118, y: 128 },
  Berlin: { x: 132, y: 54 },
  Hamburg: { x: 96, y: 40 },
  Cologne: { x: 64, y: 84 },
  Frankfurt: { x: 86, y: 98 },
};

function statusStyle(status: StageStatus): { bg: string; color: string; label: string } {
  switch (status) {
    case 'completed':
      return { bg: '#ecfdf5', color: '#0f766e', label: 'Completed' };
    case 'processing':
      return { bg: '#eff6ff', color: '#2563eb', label: 'Processing' };
    case 'needs_attention':
      return { bg: '#fffbeb', color: '#b45309', label: 'Needs review' };
    case 'failed':
      return { bg: '#fff1f2', color: '#be123c', label: 'Failed' };
    default:
      return { bg: '#f8fafc', color: '#64748b', label: 'Waiting' };
  }
}

export function StoreGenerationTimeline({
  business,
  products,
  job,
  onToggleProduct,
  onRetry,
  busy = false,
}: {
  business: CommerceBusiness;
  products: CommerceProduct[];
  job: GenerationJob | null;
  onToggleProduct?: (p: CommerceProduct) => void;
  onRetry?: () => void;
  busy?: boolean;
}) {
  const [revealIndex, setRevealIndex] = useState(11);
  const [replaying, setReplaying] = useState(false);

  useEffect(() => {
    if (!replaying) return;
    setRevealIndex(1);
    const id = window.setInterval(() => {
      setRevealIndex((curr) => {
        if (curr >= 11) {
          setReplaying(false);
          window.clearInterval(id);
          return 11;
        }
        return curr + 1;
      });
    }, 340);
    return () => window.clearInterval(id);
  }, [replaying]);

  const activeDir = business.directions_json[business.active_direction] || business.directions_json.minimal;
  const cityCoord = CITY_COORDS[business.market_city] || CITY_COORDS.Munich;
  const jobSteps = job?.steps_json || [];
  const hasFailed = job?.status === 'failed';
  const unapprovedPhotos = products.filter((p) => p.image_is_ai === 1 && p.image_approved === 0).length;
  const pct = hasFailed && job ? Math.round((job.current_step / Math.max(1, job.total_steps)) * 100) : Math.round((revealIndex / 11) * 100);

  const stages: TimelineStage[] = [
    {
      num: 1,
      title: 'Analyzing idea',
      subtitle: 'Intent, audience & Germany v1 category scope',
      status: revealIndex >= 1 ? (jobSteps[0]?.status === 'failed' ? 'failed' : 'completed') : 'waiting',
      detail: `"${business.prompt.slice(0, 72)}"`,
    },
    {
      num: 2,
      title: 'Target region pulse',
      subtitle: `${business.market_city}, ${business.market_region} (${business.market_country})`,
      status: revealIndex >= 2 ? 'completed' : 'waiting',
      detail: 'EUR pricing · 19% DE VAT · DE/EN cultural copy active',
    },
    {
      num: 3,
      title: 'Market research',
      subtitle: 'Competition whitespace & price band check',
      status: revealIndex >= 3 ? 'completed' : 'waiting',
      detail: jobSteps[1]?.detail || 'Verified/Estimated labels attached to regional opportunity',
    },
    {
      num: 4,
      title: 'Business concept & naming',
      subtitle: 'Positioning angle & preliminary domain note',
      status: revealIndex >= 4 ? 'completed' : 'waiting',
      detail: `${business.brand_name} · ${business.config_json.domainCheckNote.slice(0, 62)}…`,
    },
    {
      num: 5,
      title: 'Visual brand system',
      subtitle: 'Palette, typography & 3 distinct directions',
      status: revealIndex >= 5 ? 'completed' : 'waiting',
      detail: `${activeDir.label} active (${activeDir.layoutStyle}) · ${activeDir.palette.accent}`,
    },
    {
      num: 6,
      title: 'Curating starter catalog',
      subtitle: `Up to 10 products revealing individually (${products.length} saved)`,
      status: revealIndex >= 6 ? 'completed' : 'waiting',
      detail: `${products.filter((p) => p.active === 1).length} active on storefront`,
    },
    {
      num: 7,
      title: 'Media & human-touch review',
      subtitle: 'Label AI preview imagery requiring seller approval',
      status: revealIndex >= 7 ? (unapprovedPhotos > 0 ? 'needs_attention' : 'completed') : 'waiting',
      detail: unapprovedPhotos > 0 ? `${unapprovedPhotos} preview image(s) awaiting approval` : 'All images approved',
    },
    {
      num: 8,
      title: 'Unit economics & margin',
      subtitle: 'Net profit after 19% VAT, shipping, fees, returns & ads',
      status: revealIndex >= 8 ? 'completed' : 'waiting',
      detail: jobSteps[6]?.detail || 'Per-SKU cost breakdown saved to database',
    },
    {
      num: 9,
      title: 'Storefront assembly',
      subtitle: 'Home, catalog, cart, Demo checkout & legal draft modals',
      status: revealIndex >= 9 ? 'completed' : 'waiting',
      detail: `Live preview at /s/${business.slug}`,
    },
    {
      num: 10,
      title: 'SEO & subdomain routing',
      subtitle: 'Localized meta, XML sitemap & wildcard host ready',
      status: revealIndex >= 10 ? 'completed' : 'waiting',
      detail: `${business.slug}.whoismoth.com → /s/${business.slug}`,
    },
    {
      num: 11,
      title: 'Quality & DE/EU readiness check',
      subtitle: 'Final gate before publishing live',
      status: hasFailed ? 'failed' : revealIndex >= 11 ? 'needs_attention' : 'processing',
      detail: hasFailed ? job?.error_message || 'Step failed — click Retry' : 'Ready for review in Dashboard → Readiness',
    },
  ];

  return (
    <div style={{ background: '#fff', borderBottom: '1px solid var(--wm-line)', padding: '20px clamp(16px, 3vw, 28px)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 14 }}>
        <div>
          <div style={{ fontSize: '0.92rem', fontWeight: 600, color: 'var(--wm-obsidian)' }}>
            11-Stage Progressive Build · {pct}% complete
          </div>
          <div style={{ fontSize: '0.78rem', color: 'var(--wm-muted)' }}>
            Real DB-backed checkpoints ({job ? `${job.current_step}/${job.total_steps}` : '11/11'} saved) · {business.ai_provider === 'gemini' ? 'Gemini AI' : 'Demo generator'}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="wm-btn wm-btn-sm"
            onClick={() => setReplaying(true)}
            disabled={replaying}
          >
            {replaying ? 'Playing build…' : 'Replay live build'}
          </button>
          {hasFailed && onRetry && (
            <button type="button" className="wm-btn wm-btn-sm wm-btn-blue" onClick={onRetry} disabled={busy}>
              Retry from failed step
            </button>
          )}
        </div>
      </div>

      <LiquidLoader pct={pct} />

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(240px, 0.65fr)', gap: 18, marginTop: 16 }}>
        {/* Left: 11-Stage Timeline */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(230px, 1fr))', gap: 8 }}>
          {stages.map((s) => {
            const st = statusStyle(s.status);
            return (
              <div
                key={s.num}
                style={{
                  padding: '10px 12px',
                  borderRadius: 12,
                  border: `1px solid ${s.status === 'failed' ? '#fecdd3' : s.status === 'needs_attention' ? '#fde68a' : 'var(--wm-line)'}`,
                  background: st.bg,
                  opacity: s.status === 'waiting' ? 0.55 : 1,
                  transition: 'opacity 260ms ease, transform 260ms ease',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 3 }}>
                  <span style={{ fontSize: '0.78rem', fontWeight: 600, color: 'var(--wm-obsidian)' }}>
                    {s.num}. {s.title}
                  </span>
                  <span style={{ fontSize: '0.66rem', fontWeight: 600, color: st.color }}>{st.label}</span>
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--wm-muted)', lineHeight: 1.38 }}>{s.detail}</div>
              </div>
            );
          })}
        </div>

        {/* Right: Germany Target Pulse + Design System Tokens */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ background: '#0a0f1c', color: '#fff', borderRadius: 14, padding: 14, display: 'flex', alignItems: 'center', gap: 14 }}>
            <svg width="86" height="92" viewBox="0 0 180 180" aria-label={`Map pulse on ${business.market_city}, Germany`}>
              <path
                d="M74 18 L112 22 L138 42 L148 76 L142 114 L152 138 L128 158 L92 152 L64 162 L44 138 L52 104 L38 78 L58 48 Z"
                fill="rgba(37,99,235,0.16)"
                stroke="rgba(96,165,250,0.55)"
                strokeWidth="2.5"
              />
              <circle cx={cityCoord.x} cy={cityCoord.y} r="14" fill="rgba(59,130,246,0.28)" className="wm-map-pulse" />
              <circle cx={cityCoord.x} cy={cityCoord.y} r="5.5" fill="#60a5fa" />
            </svg>
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: '0.68rem', color: '#93c5fd', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                Target Market
              </div>
              <div style={{ fontSize: '1.05rem', fontWeight: 600, marginTop: 2 }}>{business.market_city}, DE</div>
              <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.68)', marginTop: 4 }}>
                {business.active_locale.toUpperCase()} · EUR · 19% VAT
              </div>
            </div>
          </div>

          <div style={{ border: '1px solid var(--wm-line)', borderRadius: 14, padding: 12, background: '#f8fafc' }}>
            <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--wm-muted)', marginBottom: 8 }}>
              Assembled brand tokens
            </div>
            <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
              {[activeDir.palette.bg, activeDir.palette.surface, activeDir.palette.ink, activeDir.palette.accent].map((hex, idx) => (
                <div
                  key={`${hex}-${idx}`}
                  title={hex}
                  style={{ flex: 1, height: 26, borderRadius: 7, background: hex, border: '1px solid rgba(15,23,42,0.12)' }}
                />
              ))}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--wm-ink-2)' }}>
              Layout: <strong>{activeDir.layoutStyle}</strong> · Radius: <strong>{activeDir.typography.radius}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Step-by-step product cards with quick keep/remove */}
      {revealIndex >= 6 && products.length > 0 && (
        <div style={{ marginTop: 14, borderTop: '1px solid var(--wm-line)', paddingTop: 12 }}>
          <div style={{ fontSize: '0.76rem', fontWeight: 600, color: 'var(--wm-muted)', marginBottom: 8 }}>
            Generated catalog ({products.length} items) — toggle visibility directly
          </div>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 4 }}>
            {products.map((p) => (
              <div
                key={p.id}
                style={{
                  minWidth: 168,
                  padding: 8,
                  borderRadius: 10,
                  border: '1px solid var(--wm-line)',
                  background: p.active === 1 ? '#fff' : '#f8fafc',
                  opacity: p.active === 1 ? 1 : 0.55,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 6,
                }}
              >
                <img
                  src={p.image_url}
                  alt={p.title}
                  referrerPolicy="no-referrer"
                  style={{ width: '100%', height: 76, objectFit: 'cover', borderRadius: 7 }}
                />
                <div style={{ fontSize: '0.74rem', fontWeight: 600, color: 'var(--wm-obsidian)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {p.title}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="wm-mono" style={{ fontSize: '0.72rem', color: 'var(--wm-blue)', fontWeight: 600 }}>
                    {formatMoney(p.retail_price_cents, 'EUR', business.active_locale)}
                  </span>
                  {onToggleProduct && (
                    <button
                      type="button"
                      onClick={() => onToggleProduct(p)}
                      style={{
                        border: '1px solid var(--wm-line)',
                        background: p.active === 1 ? '#eff6ff' : '#fff',
                        color: p.active === 1 ? 'var(--wm-blue)' : 'var(--wm-muted)',
                        borderRadius: 6,
                        fontSize: '0.68rem',
                        fontWeight: 600,
                        padding: '2px 6px',
                        cursor: 'pointer',
                      }}
                    >
                      {p.active === 1 ? 'Keep' : 'Hidden'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
