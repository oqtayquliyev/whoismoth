'use client';

import Link from 'next/link';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';

/** 1. Toggle squash: knob stretches as it slides then lands round. */
export function ToggleSquash({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  const [anim, setAnim] = useState<'on' | 'off' | null>(null);
  const firstRef = useRef(true);

  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    setAnim(checked ? 'on' : 'off');
    const t = window.setTimeout(() => setAnim(null), 360);
    return () => window.clearTimeout(t);
  }, [checked]);

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-checked={checked}
      data-anim={anim || undefined}
      className="wm-squash-toggle"
      onClick={() => onChange(!checked)}
    >
      <span className="wm-squash-knob" />
    </button>
  );
}

/** 2. HoldToConfirm: drains back smoothly if released early for safer deletes. */
export function HoldToConfirm({
  label = 'Hold to delete store',
  confirmedLabel = 'Deleting…',
  durationMs = 1150,
  onConfirm,
}: {
  label?: string;
  confirmedLabel?: string;
  durationMs?: number;
  onConfirm: () => void;
}) {
  const [holding, setHolding] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const rafRef = useRef<number | null>(null);
  const startRef = useRef<number>(0);

  function stop(reset = true) {
    setHolding(false);
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (reset) setProgress(0);
  }

  function start() {
    if (done) return;
    setHolding(true);
    startRef.current = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - startRef.current) / durationMs);
      setProgress(p);
      if (p >= 1) {
        setDone(true);
        setHolding(false);
        onConfirm();
        return;
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }

  useEffect(() => () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); }, []);

  return (
    <button
      type="button"
      className="wm-hold-btn"
      data-holding={holding || done}
      onPointerDown={start}
      onPointerUp={() => !done && stop(true)}
      onPointerLeave={() => !done && stop(true)}
      onPointerCancel={() => !done && stop(true)}
      onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !holding) { e.preventDefault(); start(); } }}
      onKeyUp={() => !done && stop(true)}
    >
      <span
        className="wm-hold-fill"
        style={{
          transform: `scaleX(${progress})`,
          transition: holding ? 'none' : 'transform 260ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      />
      <span className="wm-hold-label">{done ? confirmedLabel : label}</span>
    </button>
  );
}

/** 3. MagneticButton: leans toward cursor while inner label leans slightly further. */
export function MagneticButton({
  children,
  className = 'wm-btn wm-btn-primary',
  onClick,
  type = 'button',
  disabled = false,
  strength = 6,
  style,
}: {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  strength?: number;
  style?: React.CSSProperties;
}) {
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  function handleMove(e: React.PointerEvent<HTMLButtonElement>) {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    setOffset({ x: nx * strength, y: ny * (strength * 0.7) });
  }

  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      onPointerMove={handleMove}
      onPointerLeave={() => setOffset({ x: 0, y: 0 })}
      className={className}
      style={{
        ...style,
        transform: `translate3d(${offset.x}px, ${offset.y}px, 0)`,
        transition: offset.x === 0 && offset.y === 0 ? 'transform 260ms cubic-bezier(0.22, 1.3, 0.36, 1)' : 'transform 70ms linear',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          transform: `translate3d(${offset.x * 0.5}px, ${offset.y * 0.5}px, 0)`,
          transition: offset.x === 0 && offset.y === 0 ? 'transform 280ms cubic-bezier(0.22, 1.3, 0.36, 1)' : 'transform 90ms linear',
        }}
      >
        {children}
      </span>
    </button>
  );
}

/** 4. TabPillGlide (AnimatedTabs): front edge moves first and trailing edge catches up later. */
export function AnimatedTabs<T extends string>({
  items,
  value,
  onChange,
  tone = 'light',
  stretch = false,
}: {
  items: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
  tone?: 'light' | 'dark';
  stretch?: boolean;
}) {
  const barRef = useRef<HTMLDivElement>(null);
  const btnRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const prevIdxRef = useRef<number>(items.findIndex((i) => i.key === value));
  const [pill, setPill] = useState<{ left: number; right: number; dir: 'right' | 'left' | 'none' }>({
    left: 3,
    right: 3,
    dir: 'none',
  });
  const [ready, setReady] = useState(false);

  const activeIdx = Math.max(0, items.findIndex((i) => i.key === value));

  useLayoutEffect(() => {
    const bar = barRef.current;
    const btn = btnRefs.current[activeIdx];
    if (!bar || !btn) return;
    const barRect = bar.getBoundingClientRect();
    const btnRect = btn.getBoundingClientRect();
    const left = btnRect.left - barRect.left;
    const right = barRect.right - btnRect.right;
    const dir = activeIdx > prevIdxRef.current ? 'right' : activeIdx < prevIdxRef.current ? 'left' : 'none';
    prevIdxRef.current = activeIdx;
    setPill({ left, right, dir });
    if (!ready) {
      requestAnimationFrame(() => setReady(true));
    }
  }, [activeIdx, items.length, ready]);

  // Leading edge moves fast (180ms), trailing edge catches up later (360ms).
  const leadTransition = '170ms cubic-bezier(0.22, 1, 0.36, 1)';
  const trailTransition = '360ms cubic-bezier(0.22, 1, 0.36, 1) 45ms';
  const pillTransition = !ready
    ? 'none'
    : pill.dir === 'right'
      ? `right ${leadTransition}, left ${trailTransition}`
      : `left ${leadTransition}, right ${trailTransition}`;

  return (
    <div
      ref={barRef}
      className="wm-tab-bar"
      role="tablist"
      data-tone={tone}
      data-stretch={stretch || undefined}
      style={stretch ? { gridTemplateColumns: `repeat(${items.length}, 1fr)` } : undefined}
    >
      <span
        aria-hidden="true"
        className="wm-tab-pill"
        style={{
          left: pill.left,
          right: pill.right,
          transition: pillTransition,
        }}
      />
      {items.map((item, idx) => (
        <button
          key={item.key}
          ref={(el) => { btnRefs.current[idx] = el; }}
          type="button"
          role="tab"
          aria-selected={value === item.key}
          data-active={value === item.key}
          className="wm-tab-item"
          onClick={() => onChange(item.key)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}

/** 5. SkeletonHandoff: shimmer itself smoothly fades away to reveal content with no hard swap. */
export function SkeletonHandoff({
  loading,
  children,
  className = '',
  style,
}: {
  loading: boolean;
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  return (
    <div className={`wm-handoff-wrap ${className}`} data-loading={loading} style={style}>
      <div className="wm-handoff-content">{children}</div>
      <div aria-hidden="true" className="wm-handoff-overlay" />
    </div>
  );
}

/** 6. ButtonToProgress: button morphs into a sleek progress bar then returns. */
export function ButtonToProgress({
  loading,
  done = false,
  label,
  loadingLabel = 'Working…',
  doneLabel = 'Done ✓',
  className = 'wm-btn wm-btn-primary',
  type = 'button',
  onClick,
  disabled = false,
  style,
}: {
  loading: boolean;
  done?: boolean;
  label: React.ReactNode;
  loadingLabel?: string;
  doneLabel?: string;
  className?: string;
  type?: 'button' | 'submit';
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  disabled?: boolean;
  style?: React.CSSProperties;
}) {
  const [pct, setPct] = useState(0);

  useEffect(() => {
    if (!loading) {
      setPct(done ? 100 : 0);
      return;
    }
    setPct(18);
    const t1 = window.setTimeout(() => setPct(58), 220);
    const t2 = window.setTimeout(() => setPct(86), 680);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [loading, done]);

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${className} wm-progress-btn`}
      data-state={loading ? 'loading' : done ? 'done' : 'idle'}
      style={style}
    >
      {(loading || done) && (
        <span
          aria-hidden="true"
          className="wm-progress-btn-fill"
          style={{
            transform: `scaleX(${pct / 100})`,
            opacity: done && !loading ? 0.25 : 0.92,
          }}
        />
      )}
      <span className="wm-progress-btn-label">
        {loading ? loadingLabel : done ? doneLabel : label}
      </span>
    </button>
  );
}

/** 8. SearchExpansion: icon unrolls smoothly into an input field and slides aside. */
export function SearchExpansion({
  value,
  onChange,
  placeholder = 'Search…',
  expandedWidth = 230,
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  expandedWidth?: number;
}) {
  const [open, setOpen] = useState(Boolean(value));
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      className="wm-search-expand"
      data-open={open}
      style={{
        padding: open ? '0 12px' : '0 9px',
        width: open ? expandedWidth : 36,
      }}
    >
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          window.setTimeout(() => inputRef.current?.focus(), 60);
        }}
        aria-label="Open search"
        style={{
          border: 0,
          background: 'transparent',
          padding: 0,
          cursor: 'pointer',
          color: open ? 'var(--wm-blue)' : '#64748b',
          display: 'grid',
          placeItems: 'center',
          flexShrink: 0,
          transition: 'transform 260ms cubic-bezier(0.22, 1.3, 0.36, 1), color 180ms ease',
          transform: open ? 'translateX(-1px) scale(0.95)' : 'translateX(0) scale(1)',
        }}
      >
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
          <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      <input
        ref={inputRef}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => { if (!value) setOpen(false); }}
        placeholder={placeholder}
        tabIndex={open ? 0 : -1}
        style={{
          border: 0,
          outline: 'none',
          fontSize: '0.82rem',
          width: open ? '100%' : 0,
          opacity: open ? 1 : 0,
          marginLeft: open ? 8 : 0,
          background: 'transparent',
          color: 'var(--wm-ink)',
          transition: 'opacity 200ms ease 40ms',
        }}
      />
    </div>
  );
}

/** 9. VelocityTilt: card/bubble swings based on how fast you drag it, then springs back. */
export function VelocityTilt({
  children,
  className = '',
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const [pose, setPose] = useState({ x: 0, y: 0, rot: 0, dragging: false });
  const lastRef = useRef<{ x: number; y: number; t: number } | null>(null);
  const originRef = useRef<{ x: number; y: number } | null>(null);

  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    originRef.current = { x: e.clientX, y: e.clientY };
    lastRef.current = { x: e.clientX, y: e.clientY, t: performance.now() };
    setPose({ x: 0, y: 0, rot: 0, dragging: true });
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!originRef.current || !lastRef.current) return;
    const now = performance.now();
    const dt = Math.max(8, now - lastRef.current.t);
    const vx = (e.clientX - lastRef.current.x) / dt;
    const dx = Math.max(-28, Math.min(28, (e.clientX - originRef.current.x) * 0.45));
    const dy = Math.max(-18, Math.min(18, (e.clientY - originRef.current.y) * 0.45));
    const rot = Math.max(-16, Math.min(16, vx * 14));
    lastRef.current = { x: e.clientX, y: e.clientY, t: now };
    setPose({ x: dx, y: dy, rot, dragging: true });
  }

  function release() {
    originRef.current = null;
    lastRef.current = null;
    setPose({ x: 0, y: 0, rot: 0, dragging: false });
  }

  return (
    <div
      className={`wm-velocity-tilt ${className}`}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={release}
      onPointerCancel={release}
      style={{
        ...style,
        transform: `translate3d(${pose.x}px, ${pose.y}px, 0) rotate(${pose.rot}deg)`,
        transition: pose.dragging
          ? 'transform 60ms linear'
          : 'transform 520ms cubic-bezier(0.22, 1.45, 0.36, 1)',
      }}
    >
      {children}
    </div>
  );
}

/** 10. LiquidHeart: fills like a glass with a sloshing wave, then settles. */
export function LiquidHeart({
  storageKey,
  label = 'Save idea',
  controlledLiked,
  onToggle,
}: {
  storageKey: string;
  label?: string;
  controlledLiked?: boolean;
  onToggle?: (next: boolean) => void;
}) {
  const [internalLiked, setInternalLiked] = useState(false);

  useEffect(() => {
    try {
      setInternalLiked(window.localStorage.getItem(`wm:like:${storageKey}`) === '1');
    } catch {
      // ignore storage errors
    }
  }, [storageKey]);

  const liked = typeof controlledLiked === 'boolean' ? controlledLiked : internalLiked;

  function toggle(e: React.MouseEvent) {
    e.stopPropagation();
    const next = !liked;
    setInternalLiked(next);
    try {
      if (next) window.localStorage.setItem(`wm:like:${storageKey}`, '1');
      else window.localStorage.removeItem(`wm:like:${storageKey}`);
    } catch {
      // ignore storage errors
    }
    onToggle?.(next);
  }

  const clipId = `heart-clip-${storageKey.replace(/[^a-zA-Z0-9_-]/g, '')}`;

  return (
    <button
      type="button"
      className="wm-liquid-heart-btn"
      data-liked={liked}
      aria-pressed={liked}
      aria-label={liked ? `Remove ${label} from saved` : label}
      onClick={toggle}
    >
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <defs>
          <clipPath id={clipId}>
            <path d="M12 20.4s-7.4-4.55-9.4-8.8C1.15 8.5 2.75 4.8 6.4 4.2c2.1-.35 4.15.65 5.6 2.35 1.45-1.7 3.5-2.7 5.6-2.35 3.65.6 5.25 4.3 3.8 7.4-2 4.25-9.4 8.8-9.4 8.8Z" />
          </clipPath>
        </defs>
        <g clipPath={`url(#${clipId})`}>
          <g className="wm-heart-wave" style={{ transform: liked ? 'translateY(0px)' : 'translateY(22px)' }}>
            <path
              className="wm-heart-wave-inner"
              d="M-12 2 Q-6 -2 0 2 T12 2 T24 2 T36 2 V26 H-12 Z"
              fill="#e11d48"
            />
          </g>
        </g>
        <path
          d="M12 20.4s-7.4-4.55-9.4-8.8C1.15 8.5 2.75 4.8 6.4 4.2c2.1-.35 4.15.65 5.6 2.35 1.45-1.7 3.5-2.7 5.6-2.35 3.65.6 5.25 4.3 3.8 7.4-2 4.25-9.4 8.8-9.4 8.8Z"
          stroke={liked ? '#be123c' : 'currentColor'}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

/** 12. CursorSpotlight: soft blue light follows pointer across dark or light cards. */
export function CursorSpotlight({
  children,
  className = '',
  tone = 'dark',
  style,
  onClick,
}: {
  children: React.ReactNode;
  className?: string;
  tone?: 'dark' | 'light';
  style?: React.CSSProperties;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  function handleMove(e: React.PointerEvent<HTMLDivElement>) {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty('--spot-x', `${e.clientX - rect.left}px`);
    el.style.setProperty('--spot-y', `${e.clientY - rect.top}px`);
  }

  return (
    <div
      ref={ref}
      onPointerMove={handleMove}
      onClick={onClick}
      className={`wm-spotlight ${className}`}
      data-tone={tone}
      style={style}
    >
      {children}
    </div>
  );
}

/** 13. ButtonRippleMorph: emits an expanding coordinate-anchored ripple on click. */
export function ButtonRippleMorph({
  children,
  className = 'wm-btn wm-btn-primary',
  href,
  onClick,
  tone = 'dark',
  style,
}: {
  children: React.ReactNode;
  className?: string;
  href?: string;
  onClick?: () => void;
  tone?: 'dark' | 'light';
  style?: React.CSSProperties;
}) {
  const [ripples, setRipples] = useState<{ id: number; x: number; y: number; size: number }[]>([]);

  function spawn(e: React.MouseEvent<HTMLElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height) * 0.9;
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-2), { id, x: e.clientX - rect.left, y: e.clientY - rect.top, size }]);
    window.setTimeout(() => setRipples((prev) => prev.filter((r) => r.id !== id)), 580);
  }

  const inner = (
    <>
      {ripples.map((r) => (
        <span
          key={r.id}
          aria-hidden="true"
          className="wm-ripple-ring"
          style={{ left: r.x, top: r.y, width: r.size, height: r.size }}
        />
      ))}
      <span style={{ position: 'relative', zIndex: 1, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
        {children}
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={`${className} wm-ripple-btn`} data-tone={tone} style={style} onClick={spawn}>
        {inner}
      </Link>
    );
  }

  return (
    <button
      type="button"
      className={`${className} wm-ripple-btn`}
      data-tone={tone}
      style={style}
      onClick={(e) => {
        spawn(e);
        onClick?.();
      }}
    >
      {inner}
    </button>
  );
}

/** 14. ToastStack: new notifications push existing ones down smoothly. */
export function ToastStack({ items }: { items: { id: string; text: string }[] }) {
  if (items.length === 0) return null;
  const reversed = [...items].reverse();

  return (
    <div className="wm-toast-stack" aria-live="polite">
      {reversed.map((t, index) => {
        const y = index * 52;
        const scale = Math.max(0.9, 1 - index * 0.04);
        const opacity = Math.max(0.35, 1 - index * 0.22);
        return (
          <div
            key={t.id}
            className="wm-toast"
            style={{
              zIndex: reversed.length - index,
              transform: `translate3d(0, ${y}px, 0) scale(${scale})`,
              opacity,
            }}
          >
            <span className="wm-toast-dot" aria-hidden="true" />
            <span>{t.text}</span>
          </div>
        );
      })}
    </div>
  );
}

/** CounterRoll: smooth animated counter rollout for dashboard metrics. */
export function CounterRoll({
  value,
  format = (n) => Math.round(n).toString(),
  durationMs = 560,
}: {
  value: number;
  format?: (n: number) => string;
  durationMs?: number;
}) {
  const [display, setDisplay] = useState(value);
  const prevRef = useRef(value);

  useEffect(() => {
    const from = prevRef.current;
    prevRef.current = value;
    if (from === value) return;
    const start = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / durationMs);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(from + (value - from) * eased);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [value, durationMs]);

  return <span className="wm-mono">{format(display)}</span>;
}

/** LiquidLoader: fluid progress indicator with animated sheen. */
export function LiquidLoader({ pct }: { pct: number }) {
  const safe = Math.max(0, Math.min(100, pct));
  return (
    <div className="wm-liquid-track" role="progressbar" aria-valuenow={Math.round(safe)} aria-valuemin={0} aria-valuemax={100}>
      <div className="wm-liquid-bar" style={{ width: `${safe}%` }} />
    </div>
  );
}

/** MotionSection: subtle scroll-triggered section reveal respecting reduced motion. */
export function MotionSection({
  children,
  className = '',
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const obs = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold: 0.08 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  return (
    <div ref={ref} data-visible={visible} className={`wm-reveal ${className}`} style={style}>
      {children}
    </div>
  );
}

/** InteractivePlaceholder: dashed-blue overlay marking areas for optional pro craft. */
export function InteractivePlaceholder({
  title,
  reason,
  role,
  effort,
  deliverable,
  onKeep,
  onApprove,
  children,
}: {
  title: string;
  reason: string;
  role: string;
  effort: string;
  deliverable: string;
  onKeep?: () => void;
  onApprove?: () => void;
  children: React.ReactNode;
}) {
  const [requested, setRequested] = useState(false);

  return (
    <div className="wm-pro-placeholder" tabIndex={0}>
      {children}
      <div style={{ position: 'absolute', top: 8, left: 8, zIndex: 10 }}>
        <span className="wm-pro-badge">✦ {title}</span>
      </div>
      <div className="wm-pro-popover">
        <div style={{ fontWeight: 500, fontSize: '0.82rem', color: '#0f172a', marginBottom: 4 }}>{title}</div>
        <p style={{ fontSize: '0.75rem', color: '#475569', lineHeight: 1.42, margin: '0 0 8px' }}>{reason}</p>
        <div style={{ fontSize: '0.7rem', color: '#64748b', marginBottom: 10 }}>
          {role} · {effort} · {deliverable}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {onApprove && (
            <button type="button" onClick={onApprove} className="wm-btn wm-btn-blue wm-btn-sm" style={{ height: 28, fontSize: '0.72rem', padding: '0 10px' }}>
              Keep draft
            </button>
          )}
          {onKeep && (
            <button type="button" onClick={onKeep} className="wm-btn wm-btn-sm" style={{ height: 28, fontSize: '0.72rem', padding: '0 10px' }}>
              Replace later
            </button>
          )}
          <button
            type="button"
            onClick={() => setRequested(true)}
            className="wm-btn wm-btn-sm"
            style={{ height: 28, fontSize: '0.72rem', padding: '0 10px' }}
          >
            {requested ? 'Saved to plan' : 'Request pro design'}
          </button>
        </div>
      </div>
    </div>
  );
}
