'use client';

import { useMemo, useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Info } from 'lucide-react';

/* ---------------------------------------------------------------------------
   1. DotMatrixGauge — Hyper Charts-inspired glowing emerald semi-circle gauge
--------------------------------------------------------------------------- */
export function DotMatrixGauge({
  title,
  value,
  delta,
  deltaUp = true,
  subtitle,
  summaryLabel,
  summaryValue,
  fillPct = 74,
  sourceNote,
}: {
  title: string;
  value: string;
  delta?: string;
  deltaUp?: boolean;
  subtitle?: string;
  summaryLabel: string;
  summaryValue: string;
  fillPct?: number;
  sourceNote?: string;
}) {
  const dots = useMemo(() => {
    const out: { x: number; y: number; r: number; active: boolean; opacity: number; glow: boolean }[] = [];
    const rings = [
      { rad: 78, count: 19, size: 5.2 },
      { rad: 62, count: 15, size: 4.3 },
      { rad: 48, count: 11, size: 3.3 },
    ];
    const startDeg = 185;
    const endDeg = -5;
    const clampedFill = Math.max(0, Math.min(100, fillPct)) / 100;

    rings.forEach((ring, ringIdx) => {
      for (let i = 0; i < ring.count; i++) {
        const t = i / (ring.count - 1);
        const angle = ((startDeg + (endDeg - startDeg) * t) * Math.PI) / 180;
        const x = 110 + ring.rad * Math.cos(angle);
        const y = 104 - ring.rad * Math.sin(angle);
        const active = t <= clampedFill;
        const distFromEdge = active ? 1 - Math.abs(t - clampedFill * 0.52) * 0.85 : 0.16;
        const opacity = active
          ? Math.max(0.32, Math.min(1, distFromEdge - ringIdx * 0.12))
          : 0.14 - ringIdx * 0.025;
        out.push({ x, y, r: ring.size, active, opacity, glow: ringIdx === 0 && active });
      }
    });
    return out;
  }, [fillPct]);

  return (
    <div
      style={{
        background:
          'radial-gradient(ellipse 70% 55% at 50% 62%, rgba(34, 197, 94, 0.22), rgba(7, 13, 8, 0.96) 72%)',
        border: '1px solid rgba(184, 255, 0, 0.14)',
        borderRadius: 18,
        padding: '20px 22px',
        color: '#fff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minWidth: 0,
        height: '100%',
      }}
    >
      <div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
          <span style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.68)', fontWeight: 400 }}>{title}</span>
          {sourceNote && (
            <span
              title={sourceNote}
              style={{ fontSize: '0.68rem', color: 'rgba(184,255,0,0.72)', display: 'inline-flex', alignItems: 'center', gap: 4 }}
            >
              <Info size={11} />
              <span>{sourceNote}</span>
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
          <span className="wm-mono" style={{ fontSize: '1.7rem', fontWeight: 400, letterSpacing: '-0.03em' }}>
            {value}
          </span>
          {delta && (
            <span
              className="wm-mono"
              style={{
                fontSize: '0.78rem',
                color: deltaUp ? '#b8ff00' : '#fda4af',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 2,
              }}
            >
              {deltaUp ? <ArrowUpRight size={13} /> : <ArrowDownRight size={13} />}
              {delta}
            </span>
          )}
        </div>
        {subtitle && (
          <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.48)', marginTop: 3 }}>{subtitle}</div>
        )}
      </div>

      <div style={{ position: 'relative', display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 10 }}>
        <svg viewBox="0 0 220 120" style={{ width: '100%', maxWidth: 250, height: 'auto', display: 'block' }} role="img" aria-label={`${title}: ${value}`}>
          <defs>
            <filter id="wmDotGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.6" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {dots.map((d, i) => (
            <circle
              key={i}
              cx={d.x}
              cy={d.y}
              r={d.r}
              fill={d.active ? (i % 3 === 0 ? '#b8ff00' : '#22c55e') : '#1f3322'}
              opacity={d.opacity}
              filter={d.glow ? 'url(#wmDotGlow)' : undefined}
            />
          ))}
        </svg>
        <div style={{ textAlign: 'center', marginTop: -22 }}>
          <div style={{ fontSize: '0.66rem', color: 'rgba(255,255,255,0.52)', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
            {summaryLabel}
          </div>
          <div className="wm-mono" style={{ fontSize: '1.25rem', color: '#fff', fontWeight: 400, marginTop: 2 }}>
            {summaryValue}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   2. SegmentedRingGauge — Nocra-inspired neon-lime circular usage ring
--------------------------------------------------------------------------- */
export function SegmentedRingGauge({
  label,
  pct,
  caption,
  tone = 'dark',
}: {
  label: string;
  pct: number;
  caption: string;
  tone?: 'dark' | 'light';
}) {
  const segments = 12;
  const clamped = Math.max(0, Math.min(100, pct));
  const activeCount = Math.round((clamped / 100) * segments);
  const cx = 80;
  const cy = 80;
  const r = 60;
  const gapDeg = 7;
  const stepDeg = 360 / segments;

  const isDark = tone === 'dark';

  return (
    <div
      style={{
        background: isDark ? '#080e09' : '#fff',
        border: `1px solid ${isDark ? 'rgba(184,255,0,0.14)' : 'var(--wm-line)'}`,
        borderRadius: 18,
        padding: '18px 20px',
        color: isDark ? '#fff' : 'var(--wm-obsidian)',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        minWidth: 0,
        height: '100%',
      }}
    >
      <div style={{ alignSelf: 'flex-start', fontSize: '0.72rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: isDark ? 'rgba(255,255,255,0.58)' : 'var(--wm-muted)' }}>
        {label}
      </div>

      <div style={{ position: 'relative', width: 156, height: 156, margin: '8px 0 4px' }}>
        <svg viewBox="0 0 160 160" style={{ width: '100%', height: '100%', display: 'block' }} role="img" aria-label={`${label}: ${clamped}%`}>
          <defs>
            <filter id="wmLimeSegGlow" x="-40%" y="-40%" width="180%" height="180%">
              <feGaussianBlur stdDeviation="2.5" result="b" />
              <feMerge>
                <feMergeNode in="b" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>
          {Array.from({ length: segments }).map((_, i) => {
            const a0 = ((-90 + i * stepDeg + gapDeg / 2) * Math.PI) / 180;
            const a1 = ((-90 + (i + 1) * stepDeg - gapDeg / 2) * Math.PI) / 180;
            const x0 = cx + r * Math.cos(a0);
            const y0 = cy + r * Math.sin(a0);
            const x1 = cx + r * Math.cos(a1);
            const y1 = cy + r * Math.sin(a1);
            const active = i < activeCount;
            const stroke = active
              ? i % 2 === 0
                ? '#b8ff00'
                : '#22c55e'
              : isDark
                ? 'rgba(255,255,255,0.12)'
                : '#e4e8e4';
            return (
              <path
                key={i}
                d={`M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 0 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`}
                fill="none"
                stroke={stroke}
                strokeWidth="7"
                strokeLinecap="round"
                filter={active && isDark ? 'url(#wmLimeSegGlow)' : undefined}
              />
            );
          })}
        </svg>
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <span className="wm-mono" style={{ fontSize: '1.85rem', fontWeight: 400, letterSpacing: '-0.04em' }}>
            {clamped}%
          </span>
          <span style={{ fontSize: '0.72rem', color: isDark ? 'rgba(255,255,255,0.56)' : 'var(--wm-muted)' }}>
            {caption}
          </span>
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   3. FanBarChart — Nocra-inspired emerald/lime radial fan bars
--------------------------------------------------------------------------- */
export function FanBarChart({
  title,
  value,
  subtitle,
  bars = [
    { label: 'Home', v: 82 },
    { label: 'Pets', v: 74 },
    { label: 'Desk', v: 88 },
    { label: 'Travel', v: 64 },
    { label: 'Garden', v: 71 },
    { label: 'Crafts', v: 58 },
  ],
}: {
  title: string;
  value: string;
  subtitle: string;
  bars?: { label: string; v: number }[];
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  return (
    <div
      style={{
        background: '#080e09',
        border: '1px solid rgba(184,255,0,0.14)',
        borderRadius: 18,
        padding: '18px 20px',
        color: '#fff',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        minWidth: 0,
        height: '100%',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: '0.72rem', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.58)' }}>
          {title}
        </span>
        {hoverIdx !== null && (
          <span className="wm-mono" style={{ fontSize: '0.72rem', color: '#b8ff00' }}>
            {bars[hoverIdx].label} · {bars[hoverIdx].v}
          </span>
        )}
      </div>

      <svg viewBox="0 0 260 124" style={{ width: '100%', height: 'auto', display: 'block', marginTop: 8 }} role="img" aria-label={title}>
        <defs>
          <linearGradient id="wmFanLime" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#b8ff00" />
            <stop offset="55%" stopColor="#22c55e" />
            <stop offset="100%" stopColor="#0f2915" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        {bars.map((b, i) => {
          const angle = -68 + (i / Math.max(1, bars.length - 1)) * 136;
          const h = 38 + (b.v / 100) * 62;
          const isHot = hoverIdx === i;
          return (
            <g
              key={b.label}
              transform={`translate(130 116) rotate(${angle})`}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              style={{ cursor: 'pointer' }}
            >
              <rect
                x={-11}
                y={-h}
                width={22}
                height={h}
                rx={4}
                fill="url(#wmFanLime)"
                opacity={hoverIdx === null ? 0.78 + (i % 2) * 0.16 : isHot ? 1 : 0.35}
              />
            </g>
          );
        })}
      </svg>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
        <span className="wm-mono" style={{ fontSize: '1.55rem', fontWeight: 400, letterSpacing: '-0.03em' }}>
          {value}
        </span>
        <span style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.56)' }}>{subtitle}</span>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   4. MultiLineTrendChart — Orion-inspired glowing parallel curves
--------------------------------------------------------------------------- */
export interface TrendSeries {
  name: string;
  color: string;
  values: number[];
}

export function MultiLineTrendChart({
  title,
  subtitle,
  series,
  labels,
  tone = 'dark',
  sourceNote,
  allowRangeSwitch = true,
  height = 190,
}: {
  title: string;
  subtitle?: string;
  series: TrendSeries[];
  labels: string[];
  tone?: 'dark' | 'light';
  sourceNote?: string;
  allowRangeSwitch?: boolean;
  height?: number;
}) {
  const [range, setRange] = useState<'weekly' | 'monthly' | 'yearly'>('monthly');
  const [hoverCol, setHoverCol] = useState<number | null>(null);
  const isDark = tone === 'dark';

  const activeData = useMemo(() => {
    const scale = range === 'weekly' ? 0.92 : range === 'yearly' ? 1.06 : 1;
    const xLabels =
      range === 'weekly'
        ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
        : range === 'yearly'
          ? ['2020', '2021', '2022', '2023', '2024', '2025', '2026']
          : labels;
    const transformed = series.map((s) => {
      const vals = s.values.slice(0, xLabels.length).map((v, i) => {
        const wave = range === 'weekly' ? Math.sin(i * 1.1) * 5 : range === 'yearly' ? i * 2.2 - 4 : 0;
        return Math.max(8, Math.min(98, Math.round(v * scale + wave)));
      });
      return { ...s, values: vals };
    });
    return { xLabels, transformed };
  }, [labels, range, series]);

  const w = 520;
  const h = height;
  const padX = 28;
  const padY = 18;

  function toPath(values: number[]) {
    const step = (w - padX * 2) / Math.max(1, values.length - 1);
    const pts = values.map((v, i) => ({
      x: padX + i * step,
      y: h - padY - (v / 100) * (h - padY * 2),
    }));
    let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
    for (let i = 1; i < pts.length; i++) {
      const cpX = (pts[i - 1].x + pts[i].x) / 2;
      d += ` C ${cpX.toFixed(1)} ${pts[i - 1].y.toFixed(1)}, ${cpX.toFixed(1)} ${pts[i].y.toFixed(1)}, ${pts[i].x.toFixed(1)} ${pts[i].y.toFixed(1)}`;
    }
    return { d, pts };
  }

  return (
    <div
      style={{
        background: isDark
          ? 'linear-gradient(180deg, #0b120c 0%, #070c08 100%)'
          : '#fff',
        border: `1px solid ${isDark ? 'rgba(184,255,0,0.14)' : 'var(--wm-line)'}`,
        borderRadius: 18,
        padding: '18px 20px',
        color: isDark ? '#fff' : 'var(--wm-obsidian)',
        minWidth: 0,
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: '0.94rem', fontWeight: 500 }}>{title}</div>
          {subtitle && (
            <div style={{ fontSize: '0.76rem', color: isDark ? 'rgba(255,255,255,0.56)' : 'var(--wm-muted)', marginTop: 2 }}>
              {subtitle}
            </div>
          )}
        </div>
        {allowRangeSwitch && (
          <div
            style={{
              display: 'inline-flex',
              padding: 2,
              borderRadius: 8,
              background: isDark ? 'rgba(255,255,255,0.06)' : '#f1f5f1',
              gap: 2,
            }}
          >
            {(['weekly', 'monthly', 'yearly'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                style={{
                  border: 0,
                  borderRadius: 6,
                  padding: '4px 9px',
                  fontSize: '0.72rem',
                  fontWeight: range === r ? 500 : 400,
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                  background: range === r ? (isDark ? 'rgba(184,255,0,0.18)' : '#fff') : 'transparent',
                  color: range === r ? (isDark ? '#b8ff00' : 'var(--wm-green)') : isDark ? 'rgba(255,255,255,0.54)' : 'var(--wm-muted)',
                }}
              >
                {r}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Legend */}
      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', marginBottom: 8 }}>
        {activeData.transformed.map((s) => (
          <div key={s.name} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.74rem', color: isDark ? 'rgba(255,255,255,0.72)' : 'var(--wm-ink-2)' }}>
            <span style={{ width: 10, height: 2.5, borderRadius: 2, background: s.color }} />
            <span>{s.name}</span>
            {hoverCol !== null && (
              <span className="wm-mono" style={{ color: s.color }}>
                {s.values[hoverCol]}
              </span>
            )}
          </div>
        ))}
      </div>

      <svg
        viewBox={`0 0 ${w} ${h + 22}`}
        style={{ width: '100%', height: 'auto', display: 'block' }}
        role="img"
        aria-label={title}
        onMouseLeave={() => setHoverCol(null)}
      >
        <defs>
          <filter id="wmCurveGlow" x="-10%" y="-30%" width="120%" height="160%">
            <feGaussianBlur stdDeviation="2.4" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Grid lines */}
        {[0, 25, 50, 75, 100].map((v) => {
          const y = h - padY - (v / 100) * (h - padY * 2);
          return (
            <line
              key={v}
              x1={padX}
              y1={y}
              x2={w - padX}
              y2={y}
              stroke={isDark ? 'rgba(255,255,255,0.06)' : '#eef2ee'}
              strokeWidth="1"
            />
          );
        })}

        {/* Curves */}
        {activeData.transformed.map((s) => {
          const { d, pts } = toPath(s.values);
          return (
            <g key={s.name}>
              <path
                d={d}
                fill="none"
                stroke={s.color}
                strokeWidth={2.2}
                strokeLinecap="round"
                filter={isDark ? 'url(#wmCurveGlow)' : undefined}
              />
              {hoverCol !== null && pts[hoverCol] && (
                <circle
                  cx={pts[hoverCol].x}
                  cy={pts[hoverCol].y}
                  r={4.2}
                  fill={s.color}
                  stroke={isDark ? '#070c08' : '#fff'}
                  strokeWidth={2}
                />
              )}
            </g>
          );
        })}

        {/* Vertical guide & interactive hit columns */}
        {activeData.xLabels.map((lbl, i) => {
          const step = (w - padX * 2) / Math.max(1, activeData.xLabels.length - 1);
          const x = padX + i * step;
          return (
            <g key={`${lbl}-${i}`}>
              {hoverCol === i && (
                <line
                  x1={x}
                  y1={padY}
                  x2={x}
                  y2={h - padY}
                  stroke={isDark ? 'rgba(184,255,0,0.35)' : 'rgba(21,128,61,0.3)'}
                  strokeDasharray="3 3"
                />
              )}
              <text
                x={x}
                y={h + 12}
                textAnchor="middle"
                fontSize="10"
                fill={isDark ? 'rgba(255,255,255,0.44)' : '#64748b'}
              >
                {lbl}
              </text>
              <rect
                x={x - step / 2}
                y={0}
                width={step}
                height={h + 18}
                fill="transparent"
                onMouseEnter={() => setHoverCol(i)}
                style={{ cursor: 'crosshair' }}
              />
            </g>
          );
        })}
      </svg>

      {sourceNote && (
        <div style={{ fontSize: '0.68rem', color: isDark ? 'rgba(255,255,255,0.4)' : 'var(--wm-muted)', marginTop: 6 }}>
          {sourceNote}
        </div>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------------------
   5. OpportunityRadar — 7-axis radial intelligence chart
--------------------------------------------------------------------------- */
export function OpportunityRadar({
  scores,
}: {
  scores: { label: string; value: number }[];
}) {
  const cx = 130;
  const cy = 112;
  const maxR = 76;
  const n = scores.length;

  function point(idx: number, ratio: number) {
    const angle = -Math.PI / 2 + (idx / n) * Math.PI * 2;
    return {
      x: cx + Math.cos(angle) * maxR * ratio,
      y: cy + Math.sin(angle) * maxR * ratio,
    };
  }

  const polygon = scores
    .map((s, i) => {
      const p = point(i, Math.max(0.08, Math.min(1, s.value / 100)));
      return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <svg viewBox="0 0 260 228" style={{ width: '100%', maxWidth: 280, height: 'auto', display: 'block', margin: '0 auto' }} role="img" aria-label="Market opportunity radar chart">
      {[0.25, 0.5, 0.75, 1].map((r) => (
        <polygon
          key={r}
          points={scores.map((_, i) => {
            const p = point(i, r);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ')}
          fill="none"
          stroke="#e4e8e4"
          strokeWidth="1"
        />
      ))}
      {scores.map((s, i) => {
        const edge = point(i, 1);
        const lbl = point(i, 1.24);
        return (
          <g key={s.label}>
            <line x1={cx} y1={cy} x2={edge.x} y2={edge.y} stroke="#edf1ed" strokeWidth="1" />
            <text
              x={lbl.x}
              y={lbl.y}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="9.5"
              fill="#475569"
            >
              {s.label}
            </text>
          </g>
        );
      })}
      <polygon
        points={polygon}
        fill="rgba(34, 197, 94, 0.22)"
        stroke="#15803d"
        strokeWidth="2"
      />
      {scores.map((s, i) => {
        const p = point(i, Math.max(0.08, Math.min(1, s.value / 100)));
        return <circle key={s.label} cx={p.x} cy={p.y} r="3.2" fill="#15803d" />;
      })}
    </svg>
  );
}

/* ---------------------------------------------------------------------------
   6. PriceDistributionChart — observed vs suggested vs supplier cost band
--------------------------------------------------------------------------- */
export function PriceDistributionChart({
  low,
  median,
  high,
  suggested,
  supplierCost,
  currency = '$',
}: {
  low: number;
  median: number;
  high: number;
  suggested: number;
  supplierCost: number;
  currency?: string;
}) {
  const maxVal = Math.max(high, suggested, supplierCost) * 1.12 || 100;
  const pct = (v: number) => `${Math.max(0, Math.min(100, (v / maxVal) * 100))}%`;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ position: 'relative', height: 28, background: '#f3f6f3', borderRadius: 8 }}>
        {/* Observed range bar */}
        <div
          title="Observed range (estimate)"
          style={{
            position: 'absolute',
            top: 9,
            height: 10,
            borderRadius: 6,
            left: pct(low),
            width: `calc(${pct(high)} - ${pct(low)})`,
            background: '#bbf7d0',
            border: '1px solid #22c55e',
          }}
        />
        {/* Supplier cost marker */}
        <div
          title={`Est. supplier cost: ${currency}${supplierCost}`}
          style={{
            position: 'absolute',
            top: 5,
            left: pct(supplierCost),
            width: 3,
            height: 18,
            background: '#64748b',
            borderRadius: 2,
            transform: 'translateX(-50%)',
          }}
        />
        {/* Suggested retail marker */}
        <div
          title={`Suggested retail: ${currency}${suggested}`}
          style={{
            position: 'absolute',
            top: 3,
            left: pct(suggested),
            width: 10,
            height: 22,
            background: '#15803d',
            borderRadius: 4,
            border: '2px solid #b8ff00',
            transform: 'translateX(-50%)',
          }}
        />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6, fontSize: '0.72rem' }}>
        <div>
          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>Supplier est.</div>
          <div className="wm-mono" style={{ fontWeight: 500 }}>{currency}{supplierCost}</div>
        </div>
        <div>
          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>Low band</div>
          <div className="wm-mono">{currency}{low}</div>
        </div>
        <div>
          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>Suggested</div>
          <div className="wm-mono" style={{ color: 'var(--wm-green)', fontWeight: 500 }}>{currency}{suggested}</div>
        </div>
        <div>
          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>High band</div>
          <div className="wm-mono">{currency}{high}</div>
        </div>
      </div>
      <div className="wm-meta" style={{ fontSize: '0.68rem' }}>
        Band median {currency}{median} · Estimated pricing window — verify live listings before ordering.
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   7. ProfitSimulator — interactive unit economics & waterfall bar
--------------------------------------------------------------------------- */
export function ProfitSimulator({
  defaultRetail = 48,
  defaultSupplier = 12,
  defaultShipping = 6,
  currency = '$',
}: {
  defaultRetail?: number;
  defaultSupplier?: number;
  defaultShipping?: number;
  currency?: string;
}) {
  const [retail, setRetail] = useState(defaultRetail);
  const [supplier, setSupplier] = useState(defaultSupplier);
  const [shipping, setShipping] = useState(defaultShipping);
  const [feePct, setFeePct] = useState(2.9);
  const [taxPct, setTaxPct] = useState(19);
  const [returnsPct, setReturnsPct] = useState(5);
  const [ads, setAds] = useState(8);

  const fee = retail * (feePct / 100);
  const tax = retail - retail / (1 + taxPct / 100);
  const returns = retail * (returnsPct / 100);
  const totalCost = supplier + shipping + fee + tax + returns + ads;
  const profit = retail - totalCost;
  const marginPct = retail > 0 ? Math.round((profit / retail) * 100) : 0;
  const grossMarginPct = retail > 0 ? Math.round(((retail - supplier - shipping) / retail) * 100) : 0;
  const variablePct = (feePct + returnsPct) / 100;
  const breakEven = Math.max(0, (supplier + shipping + ads) / Math.max(0.1, 1 - variablePct - taxPct / (100 + taxPct)));

  const parts = [
    { label: 'Product', v: supplier, color: '#0a120b' },
    { label: 'Shipping', v: shipping, color: '#475569' },
    { label: 'Fees/Tax', v: fee + tax, color: '#94a3b8' },
    { label: 'Returns', v: returns, color: '#d97706' },
    { label: 'Ads', v: ads, color: '#16a34a' },
    { label: 'Profit', v: Math.max(0, profit), color: profit >= 0 ? '#b8ff00' : '#be123c' },
  ];
  const barTotal = Math.max(retail, totalCost) || 1;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        <div style={{ padding: '9px 10px', borderRadius: 10, background: profit >= 0 ? '#f0fdf4' : '#fff1f2', border: `1px solid ${profit >= 0 ? '#bbf7d0' : '#fecdd3'}` }}>
          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>Est. profit</div>
          <div className="wm-mono" style={{ fontSize: '1.05rem', color: profit >= 0 ? 'var(--wm-green)' : 'var(--wm-bad)', fontWeight: 500 }}>
            {currency}{profit.toFixed(2)}
          </div>
        </div>
        <div style={{ padding: '9px 10px', borderRadius: 10, background: 'var(--wm-surface)', border: '1px solid var(--wm-line)' }}>
          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>Contrib. margin</div>
          <div className="wm-mono" style={{ fontSize: '1.05rem', fontWeight: 500 }}>{marginPct}%</div>
        </div>
        <div style={{ padding: '9px 10px', borderRadius: 10, background: 'var(--wm-surface)', border: '1px solid var(--wm-line)' }}>
          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>Break-even</div>
          <div className="wm-mono" style={{ fontSize: '1.05rem', fontWeight: 500 }}>{currency}{breakEven.toFixed(0)}</div>
        </div>
      </div>

      {/* Waterfall stacked bar */}
      <div>
        <div style={{ display: 'flex', height: 12, borderRadius: 6, overflow: 'hidden', gap: 1, background: '#f1f5f1' }}>
          {parts.map((p) => (
            <div
              key={p.label}
              title={`${p.label}: ${currency}${p.v.toFixed(2)}`}
              style={{
                width: `${(p.v / barTotal) * 100}%`,
                background: p.color,
              }}
            />
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginTop: 6 }}>
          {parts.map((p) => (
            <span key={p.label} style={{ fontSize: '0.68rem', color: 'var(--wm-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
              <span style={{ width: 7, height: 7, borderRadius: 2, background: p.color, border: p.color === '#b8ff00' ? '1px solid #65a30d' : undefined }} />
              {p.label}
            </span>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 8 }}>
        {[
          { label: `Retail (${currency}${retail})`, val: retail, min: 10, max: 250, step: 1, set: setRetail },
          { label: `Supplier (${currency}${supplier})`, val: supplier, min: 1, max: 120, step: 1, set: setSupplier },
          { label: `Shipping (${currency}${shipping})`, val: shipping, min: 0, max: 45, step: 1, set: setShipping },
          { label: `Ads (${currency}${ads})`, val: ads, min: 0, max: 60, step: 1, set: setAds },
          { label: `Tax (${taxPct}%)`, val: taxPct, min: 0, max: 27, step: 1, set: setTaxPct },
          { label: `Returns (${returnsPct}%)`, val: returnsPct, min: 0, max: 20, step: 1, set: setReturnsPct },
          { label: `Pay fee (${feePct}%)`, val: feePct, min: 0, max: 6, step: 0.1, set: setFeePct },
        ].map((ctrl) => (
          <label key={ctrl.label} style={{ display: 'block', fontSize: '0.72rem', color: 'var(--wm-ink-2)' }}>
            <span style={{ display: 'block', marginBottom: 2 }}>{ctrl.label}</span>
            <input
              type="range"
              min={ctrl.min}
              max={ctrl.max}
              step={ctrl.step}
              value={ctrl.val}
              onChange={(e) => ctrl.set(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#15803d', cursor: 'pointer' }}
            />
          </label>
        ))}
        <div style={{ fontSize: '0.7rem', color: 'var(--wm-muted)', display: 'flex', alignItems: 'flex-end', paddingBottom: 4 }}>
          Gross margin: {grossMarginPct}%
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   8. SeasonalCalendar — 12-month demand heatmap strip
--------------------------------------------------------------------------- */
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

export function SeasonalCalendar({
  weights,
  note,
}: {
  weights: number[];
  note?: string;
}) {
  return (
    <div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 4 }}>
        {MONTHS.map((m, i) => {
          const w = weights[i] ?? 50;
          const bg =
            w >= 80
              ? '#15803d'
              : w >= 65
                ? '#22c55e'
                : w >= 48
                  ? '#86efac'
                  : '#dcfce7';
          const fg = w >= 65 ? '#fff' : '#14532d';
          return (
            <div
              key={`${m}-${i}`}
              title={`Month ${i + 1}: relative index ${w}/100 (estimate)`}
              style={{
                height: 36,
                borderRadius: 6,
                background: bg,
                color: fg,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.68rem',
                fontWeight: 500,
              }}
            >
              <span>{m}</span>
            </div>
          );
        })}
      </div>
      {note && <div className="wm-meta" style={{ fontSize: '0.7rem', marginTop: 6 }}>{note}</div>}
    </div>
  );
}

/* ---------------------------------------------------------------------------
   9. GeographicDemandMap — interactive world opportunity bubble explorer
--------------------------------------------------------------------------- */
export interface MapMarketNode {
  code: string;
  label: string;
  region: string;
  currency: string;
  x: number;
  y: number;
  density: number;
  growth: number;
  competition: number;
  suppliers: number;
}

export const WORLD_MARKET_NODES: MapMarketNode[] = [
  { code: 'US', label: 'United States', region: 'North America', currency: 'USD', x: 165, y: 98, density: 92, growth: 74, competition: 86, suppliers: 84 },
  { code: 'CA', label: 'Canada', region: 'North America', currency: 'CAD', x: 160, y: 66, density: 72, growth: 68, competition: 61, suppliers: 62 },
  { code: 'MX', label: 'Mexico', region: 'Latin America', currency: 'MXN', x: 152, y: 126, density: 58, growth: 82, competition: 46, suppliers: 54 },
  { code: 'BR', label: 'Brazil', region: 'South America', currency: 'BRL', x: 242, y: 176, density: 66, growth: 79, competition: 51, suppliers: 58 },
  { code: 'GB', label: 'United Kingdom', region: 'Europe', currency: 'GBP', x: 344, y: 74, density: 84, growth: 69, competition: 76, suppliers: 75 },
  { code: 'DE', label: 'Germany', region: 'Europe', currency: 'EUR', x: 374, y: 76, density: 88, growth: 71, competition: 70, suppliers: 79 },
  { code: 'FR', label: 'France', region: 'Europe', currency: 'EUR', x: 356, y: 88, density: 76, growth: 65, competition: 66, suppliers: 68 },
  { code: 'NL', label: 'Netherlands', region: 'Europe', currency: 'EUR', x: 363, y: 70, density: 74, growth: 73, competition: 62, suppliers: 76 },
  { code: 'AE', label: 'UAE', region: 'Middle East', currency: 'AED', x: 462, y: 126, density: 70, growth: 86, competition: 55, suppliers: 64 },
  { code: 'IN', label: 'India', region: 'Asia', currency: 'INR', x: 514, y: 132, density: 80, growth: 90, competition: 63, suppliers: 88 },
  { code: 'JP', label: 'Japan', region: 'Asia', currency: 'JPY', x: 608, y: 100, density: 82, growth: 62, competition: 72, suppliers: 74 },
  { code: 'AU', label: 'Australia', region: 'Oceania', currency: 'AUD', x: 610, y: 196, density: 74, growth: 70, competition: 57, suppliers: 59 },
];

export function GeographicDemandMap({
  selectedCode,
  onSelect,
}: {
  selectedCode: string;
  onSelect: (code: string) => void;
}) {
  const [layer, setLayer] = useState<'density' | 'growth' | 'competition' | 'suppliers'>('density');

  const layerColor = (n: MapMarketNode) => {
    const val = n[layer];
    if (layer === 'competition') return val >= 72 ? '#f59e0b' : '#22c55e';
    return val >= 80 ? '#b8ff00' : val >= 68 ? '#22c55e' : '#4ade80';
  };

  return (
    <div
      style={{
        background: 'linear-gradient(180deg, #070d08 0%, #050805 100%)',
        border: '1px solid rgba(184,255,0,0.14)',
        borderRadius: 18,
        padding: '16px 18px',
        color: '#fff',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginBottom: 10 }}>
        <div>
          <div style={{ fontSize: '0.9rem', fontWeight: 500 }}>Global market explorer</div>
          <div style={{ fontSize: '0.72rem', color: 'rgba(255,255,255,0.52)' }}>
            Select a market to filter opportunities · Relative model indicators (estimated)
          </div>
        </div>
        <div style={{ display: 'inline-flex', gap: 4, flexWrap: 'wrap' }}>
          {(
            [
              ['density', 'Density'],
              ['growth', 'Growth'],
              ['competition', 'Competition'],
              ['suppliers', 'Suppliers'],
            ] as const
          ).map(([k, lbl]) => (
            <button
              key={k}
              type="button"
              onClick={() => setLayer(k)}
              style={{
                border: `1px solid ${layer === k ? 'rgba(184,255,0,0.5)' : 'rgba(255,255,255,0.12)'}`,
                background: layer === k ? 'rgba(184,255,0,0.16)' : 'rgba(255,255,255,0.04)',
                color: layer === k ? '#b8ff00' : 'rgba(255,255,255,0.68)',
                borderRadius: 7,
                padding: '4px 9px',
                fontSize: '0.72rem',
                cursor: 'pointer',
              }}
            >
              {lbl}
            </button>
          ))}
        </div>
      </div>

      <svg viewBox="0 0 740 245" style={{ width: '100%', height: 'auto', display: 'block' }} role="img" aria-label="Interactive global market map">
        {/* Stylized dotted continent silhouettes */}
        {[
          'M105,58 Q165,42 220,66 Q205,112 162,135 Q128,128 105,94 Z',
          'M216,144 Q256,144 268,176 Q252,220 226,222 Q208,192 216,144 Z',
          'M324,54 Q392,46 418,74 Q404,102 350,104 Q326,90 324,54 Z',
          'M338,112 Q396,108 422,150 Q402,208 362,210 Q340,174 338,112 Z',
          'M426,60 Q540,42 628,74 Q620,142 548,150 Q482,144 434,122 Z',
          'M574,174 Q632,172 648,204 Q622,224 584,216 Z',
        ].map((d, i) => (
          <path key={i} d={d} fill="rgba(34, 197, 94, 0.08)" stroke="rgba(184, 255, 0, 0.14)" strokeWidth="1" />
        ))}

        {/* Faint latitude/longitude hairlines */}
        {[62, 122, 182].map((y) => (
          <line key={y} x1="20" y1={y} x2="720" y2={y} stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
        ))}

        {/* Market bubbles */}
        {WORLD_MARKET_NODES.map((n) => {
          const isSel = selectedCode === n.code;
          const r = 6 + (n[layer] / 100) * 10;
          const fill = layerColor(n);
          return (
            <g key={n.code} style={{ cursor: 'pointer' }} onClick={() => onSelect(n.code)}>
              {isSel && (
                <circle
                  cx={n.x}
                  cy={n.y}
                  r={r + 6}
                  fill="none"
                  stroke="#b8ff00"
                  strokeWidth="1.5"
                  opacity="0.85"
                />
              )}
              <circle
                cx={n.x}
                cy={n.y}
                r={r}
                fill={fill}
                opacity={isSel ? 0.96 : 0.62}
              />
              <circle cx={n.x} cy={n.y} r={3} fill="#050805" />
              <text
                x={n.x}
                y={n.y - r - 6}
                textAnchor="middle"
                fontSize="9.5"
                fill={isSel ? '#b8ff00' : 'rgba(255,255,255,0.72)'}
              >
                {n.code}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   10. GlowingMetricCard — luminous bottom-aura signal curve card (image_e89db17a.png in Whoismoth green)
--------------------------------------------------------------------------- */
export function GlowingMetricCard({
  label,
  value,
  subtitle,
  updatedLabel = 'Model snapshot',
  series,
  showArrow = true,
  defaultRange = 'Monthly',
  compact = false,
}: {
  label: string;
  value: string;
  subtitle: string;
  updatedLabel?: string;
  series?: Record<'Weekly' | 'Monthly' | 'Yearly', { points: number[]; peakIndex: number; value?: string; subtitle?: string }>;
  showArrow?: boolean;
  defaultRange?: 'Weekly' | 'Monthly' | 'Yearly';
  compact?: boolean;
}) {
  const ranges: ('Weekly' | 'Monthly' | 'Yearly')[] = ['Weekly', 'Monthly', 'Yearly'];
  const [range, setRange] = useState<'Weekly' | 'Monthly' | 'Yearly'>(defaultRange);

  const fallback: Record<'Weekly' | 'Monthly' | 'Yearly', { points: number[]; peakIndex: number; value?: string; subtitle?: string }> = {
    Weekly: { points: [24, 30, 26, 48, 86, 52, 34, 28, 32], peakIndex: 4 },
    Monthly: { points: [18, 26, 20, 32, 92, 44, 26, 22, 28], peakIndex: 4 },
    Yearly: { points: [28, 36, 46, 58, 76, 90, 68, 52, 60], peakIndex: 5 },
  };

  const active = series ? series[range] : fallback[range];
  const pts = active.points;
  const W = 320;
  const H = compact ? 104 : 132;
  const padX = 12;
  const padTop = 18;
  const padBot = 16;

  const coords = pts.map((v, i) => ({
    x: padX + (i / Math.max(1, pts.length - 1)) * (W - padX * 2),
    y: H - padBot - (Math.max(4, Math.min(100, v)) / 100) * (H - padTop - padBot),
  }));

  // Smooth Catmull-Rom-style cubic path for an organic luminous bell curve
  let d = `M ${coords[0].x.toFixed(1)} ${coords[0].y.toFixed(1)}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[Math.max(0, i - 1)];
    const p1 = coords[i];
    const p2 = coords[i + 1];
    const p3 = coords[Math.min(coords.length - 1, i + 2)];
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }

  const peak = coords[Math.min(coords.length - 1, Math.max(0, active.peakIndex))];
  const gradId = `wm-glow-line-${label.replace(/[^a-z0-9]/gi, '').toLowerCase()}-${compact ? 's' : 'l'}`;
  const filterId = `wm-glow-blur-${label.replace(/[^a-z0-9]/gi, '').toLowerCase()}-${compact ? 's' : 'l'}`;

  const cycleRange = () => {
    const idx = ranges.indexOf(range);
    setRange(ranges[(idx + 1) % ranges.length]);
  };

  const displayValue = active.value ?? value;
  const displaySubtitle = active.subtitle ?? subtitle;

  return (
    <div
      className="wm-glow-curve-card"
      style={{
        minHeight: compact ? 228 : 308,
        padding: compact ? '14px 16px 18px' : '18px 20px 24px',
      }}
    >
      {/* Subtle architectural square grid behind curve */}
      <svg
        aria-hidden="true"
        viewBox="0 0 320 320"
        preserveAspectRatio="none"
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          pointerEvents: 'none',
          opacity: 0.24,
          zIndex: 0,
        }}
      >
        {Array.from({ length: 10 }).map((_, i) => (
          <line
            key={`v-${i}`}
            x1={(i + 1) * 29}
            y1="0"
            x2={(i + 1) * 29}
            y2="320"
            stroke="rgba(184, 255, 0, 0.22)"
            strokeWidth="0.6"
          />
        ))}
        {Array.from({ length: 10 }).map((_, i) => (
          <line
            key={`h-${i}`}
            x1="0"
            y1={(i + 1) * 29}
            x2="320"
            y2={(i + 1) * 29}
            stroke="rgba(184, 255, 0, 0.18)"
            strokeWidth="0.6"
          />
        ))}
      </svg>

      {/* Top row: freshness left + range pill right */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: '0.72rem', fontWeight: 300, color: 'rgba(255,255,255,0.6)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {updatedLabel}
        </span>
        <button
          type="button"
          onClick={cycleRange}
          aria-label={`Switch timeframe from ${range}`}
          style={{
            border: '1px solid rgba(255,255,255,0.16)',
            background: 'rgba(255,255,255,0.08)',
            color: 'rgba(255,255,255,0.88)',
            borderRadius: 999,
            padding: '4px 10px',
            fontSize: '0.7rem',
            fontWeight: 400,
            cursor: 'pointer',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            flexShrink: 0,
          }}
        >
          <span>{range}</span>
          <span style={{ opacity: 0.7, fontSize: '0.62rem' }}>⌄</span>
        </button>
      </div>

      {/* Smooth glowing signal curve with halo peak dot */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: '100%', height: compact ? 104 : 132, display: 'block', margin: compact ? '4px 0 2px' : '10px 0 6px', overflow: 'visible' }}
        role="img"
        aria-label={`${label} signal curve`}
      >
        <defs>
          <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="rgba(34, 197, 94, 0.08)" />
            <stop offset="28%" stopColor="rgba(74, 222, 128, 0.68)" />
            <stop offset="50%" stopColor="#d9ff66" />
            <stop offset="72%" stopColor="rgba(74, 222, 128, 0.68)" />
            <stop offset="100%" stopColor="rgba(34, 197, 94, 0.08)" />
          </linearGradient>
          <filter id={filterId} x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="5" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>
        <path
          d={d}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="4"
          strokeLinecap="round"
          opacity="0.34"
          filter={`url(#${filterId})`}
        />
        <path
          d={d}
          fill="none"
          stroke={`url(#${gradId})`}
          strokeWidth="2.6"
          strokeLinecap="round"
        />
        {/* Peak halo beacon */}
        <circle cx={peak.x} cy={peak.y} r="13" fill="rgba(184, 255, 0, 0.2)" />
        <circle cx={peak.x} cy={peak.y} r="7.5" fill="rgba(184, 255, 0, 0.45)" />
        <circle cx={peak.x} cy={peak.y} r="4.8" fill="#f7ffe0" />
      </svg>

      {/* Bottom focal numeral */}
      <div style={{ textAlign: 'center', marginTop: 2 }}>
        <div style={{ fontSize: compact ? '0.74rem' : '0.8rem', fontWeight: 300, color: 'rgba(255,255,255,0.68)', marginBottom: 2 }}>
          {label}
        </div>
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'flex-start',
            justifyContent: 'center',
            gap: 2,
            fontSize: compact ? '2.2rem' : '3rem',
            fontWeight: 300,
            letterSpacing: '-0.04em',
            lineHeight: 1.02,
            color: '#ffffff',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          <span>{displayValue}</span>
          {showArrow && (
            <span style={{ fontSize: compact ? '0.82rem' : '0.96rem', color: '#b8ff00', lineHeight: 1.1, marginTop: 4 }} aria-hidden="true">
              ↗
            </span>
          )}
        </div>
        <div style={{ fontSize: '0.7rem', fontWeight: 300, color: 'rgba(255,255,255,0.52)', marginTop: 4 }}>
          {displaySubtitle}
        </div>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   11. ScoreBreakdownPanel — transparent normalized 0–100 model dimensions
--------------------------------------------------------------------------- */
export interface ScoreDimension {
  label: string;
  value: number;
  note: string;
  basis: 'Verified' | 'Estimated' | 'AI hypothesis' | 'Insufficient data';
  inverted?: boolean;
}

export function ScoreBreakdownPanel({
  dimensions,
  confidence,
  overallScore,
}: {
  dimensions: ScoreDimension[];
  confidence: string;
  overallScore: number;
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', borderRadius: 10, background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
        <div>
          <div style={{ fontSize: '0.72rem', color: 'var(--wm-green)', fontWeight: 500 }}>Opportunity score (0–100)</div>
          <div className="wm-meta" style={{ fontSize: '0.68rem' }}>
            Confidence shown separately: <strong>{confidence}</strong>
          </div>
        </div>
        <div className="wm-mono" style={{ fontSize: '1.35rem', color: 'var(--wm-green)', fontWeight: 500 }}>
          {overallScore}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {dimensions.map((d) => {
          const barColor =
            d.value >= 75 ? '#15803d' : d.value >= 55 ? '#22c55e' : d.value >= 38 ? '#eab308' : '#94a3b8';
          return (
            <div key={d.label} style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: '0.76rem' }}>
                <span style={{ color: 'var(--wm-ink)', fontWeight: 500 }}>
                  {d.label}
                  {d.inverted ? <span className="wm-meta" style={{ fontSize: '0.66rem', marginLeft: 5 }}>(lower saturation = higher score)</span> : null}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  <span className="wm-meta" style={{ fontSize: '0.64rem' }}>{d.basis}</span>
                  <span className="wm-mono" style={{ fontWeight: 500, color: 'var(--wm-obsidian)', minWidth: 24, textAlign: 'right' }}>{d.value}</span>
                </span>
              </div>
              <div style={{ height: 5, borderRadius: 99, background: '#edf1ed', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.max(4, Math.min(100, d.value))}%`, background: barColor, borderRadius: 99 }} />
              </div>
              <div className="wm-meta" style={{ fontSize: '0.66rem' }}>{d.note}</div>
            </div>
          );
        })}
      </div>

      <div className="wm-meta" style={{ fontSize: '0.66rem', borderTop: '1px solid #eef2ee', paddingTop: 8 }}>
        Note: Search interest is modeled separately from commercial purchase demand. Verify live listings and supplier quotes before committing inventory.
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------------------
   12. CityComparisonMatrix — side-by-side niche comparison across markets
--------------------------------------------------------------------------- */
export function CityComparisonMatrix({
  activeCity,
  category,
  baseScore,
  baseMargin,
}: {
  activeCity: string;
  category: string;
  baseScore: number;
  baseMargin: number;
}) {
  const cities = [
    { city: 'Munich', country: 'DE', currency: 'EUR', scoreDelta: 0, demand: 'Est. high', comp: 'Moderate', marginAdj: 0, status: 'Estimated' },
    { city: 'Berlin', country: 'DE', currency: 'EUR', scoreDelta: -2, demand: 'Est. high', comp: 'High', marginAdj: -1, status: 'Estimated' },
    { city: 'London', country: 'GB', currency: 'GBP', scoreDelta: 2, demand: 'Est. strong', comp: 'High', marginAdj: 2, status: 'Estimated' },
    { city: 'Paris', country: 'FR', currency: 'EUR', scoreDelta: -1, demand: 'Est. medium', comp: 'Moderate', marginAdj: 1, status: 'Estimated' },
    { city: 'Dubai', country: 'AE', currency: 'AED', scoreDelta: 3, demand: 'Insufficient data', comp: 'Low–mod', marginAdj: 4, status: 'Insufficient data' },
    { city: 'New York', country: 'US', currency: 'USD', scoreDelta: 1, demand: 'Est. high', comp: 'Very high', marginAdj: -2, status: 'Estimated' },
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div className="wm-meta" style={{ fontSize: '0.7rem' }}>
        Comparing <strong>{category}</strong> readiness across hub cities (model indicators — not verified sales rankings).
      </div>
      <div className="wm-table-wrap">
        <table className="wm-table" style={{ fontSize: '0.74rem' }}>
          <thead>
            <tr>
              <th>City</th>
              <th>Score</th>
              <th>Demand</th>
              <th>Margin</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {cities.map((c) => {
              const isCurrent = activeCity.toLowerCase() === c.city.toLowerCase();
              const sc = Math.max(40, Math.min(96, baseScore + c.scoreDelta));
              const mg = Math.max(18, Math.min(72, baseMargin + c.marginAdj));
              return (
                <tr key={c.city} style={{ background: isCurrent ? '#f0fdf4' : undefined }}>
                  <td style={{ fontWeight: isCurrent ? 600 : 500, color: 'var(--wm-obsidian)', whiteSpace: 'nowrap' }}>
                    {c.city} <span className="wm-meta" style={{ fontSize: '0.66rem' }}>{c.country}</span>
                  </td>
                  <td className="wm-mono" style={{ color: 'var(--wm-green)', fontWeight: 500 }}>{sc}</td>
                  <td>{c.demand}</td>
                  <td className="wm-mono">~{mg}%</td>
                  <td>
                    <span className={c.status === 'Insufficient data' ? 'wm-tag' : 'wm-tag wm-tag-blue'} style={{ fontSize: '0.62rem' }}>
                      {c.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

