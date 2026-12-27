'use client';

import { useEffect, useState } from 'react';
import type { CommerceBusiness, CommerceProduct, GenerationJob } from '@/lib/commerce/types.ts';
import { LiquidLoader } from '@/components/motion/MotionPrimitives.tsx';

interface CompactStage {
  num: number;
  label: string;
  status: 'done' | 'active' | 'review' | 'failed';
  detail: string;
}

/**
 * Compact horizontal build progress strip so the full generated storefront preview
 * always remains the dominant visual workspace.
 */
export function StoreGenerationTimeline({
  business,
  products,
  job,
  onRetry,
  busy = false,
}: {
  business: CommerceBusiness;
  products: CommerceProduct[];
  job: GenerationJob | null;
  onRetry?: () => void;
  busy?: boolean;
}) {
  const [selectedNum, setSelectedNum] = useState<number | null>(null);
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
    }, 260);
    return () => window.clearInterval(id);
  }, [replaying]);

  const hasFailed = job?.status === 'failed';
  const unapproved = products.filter((p) => p.image_is_ai === 1 && p.image_approved === 0).length;
  const pct = hasFailed && job ? Math.round((job.current_step / Math.max(1, job.total_steps)) * 100) : Math.round((revealIndex / 11) * 100);

  const stages: CompactStage[] = [
    { num: 1, label: 'Idea', status: 'done', detail: business.prompt.slice(0, 80) },
    { num: 2, label: 'Market', status: revealIndex >= 2 ? 'done' : 'active', detail: `${business.market_city}, ${business.market_country} · ${business.currency}` },
    { num: 3, label: 'Research', status: revealIndex >= 3 ? 'done' : 'active', detail: 'Positioning and price band saved' },
    { num: 4, label: 'Naming', status: revealIndex >= 4 ? 'done' : 'active', detail: business.brand_name },
    { num: 5, label: 'Brand', status: revealIndex >= 5 ? 'done' : 'active', detail: `${business.active_direction} direction active` },
    { num: 6, label: 'Products', status: revealIndex >= 6 ? 'done' : 'active', detail: `${products.filter((p) => p.active === 1).length} active items` },
    { num: 7, label: 'Media', status: revealIndex >= 7 ? (unapproved > 0 ? 'review' : 'done') : 'active', detail: unapproved > 0 ? `${unapproved} photo(s) to review` : 'All photos approved' },
    { num: 8, label: 'Pricing', status: revealIndex >= 8 ? 'done' : 'active', detail: 'Unit margin calculations saved' },
    { num: 9, label: 'Pages', status: revealIndex >= 9 ? 'done' : 'active', detail: `Store preview ready at /s/${business.slug}` },
    { num: 10, label: 'SEO', status: revealIndex >= 10 ? 'done' : 'active', detail: 'Titles, metadata & sitemap prepared' },
    { num: 11, label: 'Audit', status: hasFailed ? 'failed' : 'review', detail: hasFailed ? (job?.error_message || 'Retry failed step') : 'Complete checklist before publishing' },
  ];

  const activeDetail = selectedNum ? stages.find((s) => s.num === selectedNum) : null;

  return (
    <div style={{ background: '#fff', borderBottom: '1px solid var(--wm-line)', padding: '8px 14px', flexShrink: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflowX: 'auto', minWidth: 0, flex: 1, paddingBottom: 2 }}>
          {stages.map((s) => {
            const isSel = selectedNum === s.num;
            const dot =
              s.status === 'failed'
                ? '#be123c'
                : s.status === 'review'
                  ? '#d97706'
                  : s.status === 'done'
                    ? '#2563eb'
                    : '#cbd5e1';
            return (
              <button
                key={s.num}
                type="button"
                onClick={() => setSelectedNum(isSel ? null : s.num)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  border: `1px solid ${isSel ? 'var(--wm-blue)' : '#e5e7eb'}`,
                  background: isSel ? 'var(--wm-soft)' : '#fff',
                  color: 'var(--wm-ink-2)',
                  borderRadius: 999,
                  padding: '3px 9px',
                  fontSize: '0.72rem',
                  fontWeight: 400,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                <span style={{ width: 6, height: 6, borderRadius: 99, background: dot, flexShrink: 0 }} />
                <span className="wm-mono" style={{ fontSize: '0.68rem', color: 'var(--wm-muted)' }}>{s.num}</span>
                <span>{s.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          <div style={{ width: 68 }}>
            <LiquidLoader pct={pct} />
          </div>
          <span className="wm-mono wm-meta" style={{ fontSize: '0.72rem' }}>{pct}%</span>
          <button
            type="button"
            className="wm-btn wm-btn-sm"
            style={{ height: 26, fontSize: '0.72rem', padding: '0 9px' }}
            onClick={() => setReplaying(true)}
            disabled={replaying}
          >
            {replaying ? 'Playing…' : 'Replay'}
          </button>
          {hasFailed && onRetry && (
            <button
              type="button"
              className="wm-btn wm-btn-sm wm-btn-blue"
              style={{ height: 26, fontSize: '0.72rem', padding: '0 9px' }}
              onClick={onRetry}
              disabled={busy}
            >
              Retry
            </button>
          )}
        </div>
      </div>

      {activeDetail && (
        <div
          style={{
            marginTop: 7,
            paddingTop: 7,
            borderTop: '1px solid #f1f5f9',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 10,
            fontSize: '0.78rem',
            color: 'var(--wm-ink-2)',
          }}
        >
          <span>
            <strong style={{ fontWeight: 500, color: 'var(--wm-obsidian)' }}>
              {activeDetail.num}. {activeDetail.label}:
            </strong>{' '}
            {activeDetail.detail}
          </span>
          <button
            type="button"
            onClick={() => setSelectedNum(null)}
            style={{ border: 0, background: 'transparent', color: 'var(--wm-muted)', fontSize: '0.74rem', cursor: 'pointer' }}
          >
            Close
          </button>
        </div>
      )}
    </div>
  );
}
