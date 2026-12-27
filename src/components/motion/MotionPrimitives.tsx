'use client';

import { useEffect, useRef, useState } from 'react';

/** Toggle squash (#1): knob stretches while pressed and lands cleanly round. */
export function ToggleSquash({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      data-checked={checked}
      className="wm-squash-toggle"
      onClick={() => onChange(!checked)}
    >
      <span className="wm-squash-knob" />
    </button>
  );
}

/** MagneticButton (#3): button leans toward cursor while inner label leans slightly further. */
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
        transition: offset.x === 0 && offset.y === 0 ? 'transform 220ms cubic-bezier(0.22,1,0.36,1)' : 'transform 90ms linear',
      }}
    >
      <span
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 10,
          transform: `translate3d(${offset.x * 0.4}px, ${offset.y * 0.4}px, 0)`,
          transition: 'transform 120ms ease',
        }}
      >
        {children}
      </span>
    </button>
  );
}

/** HoldToConfirm (#2): safe destructive action button — drains smoothly if released early. */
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
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') start(); }}
      onKeyUp={() => !done && stop(true)}
    >
      <span
        className="wm-hold-fill"
        style={{
          transform: `scaleX(${progress})`,
          transition: holding ? 'none' : 'transform 220ms ease-out',
        }}
      />
      <span className="wm-hold-label">{done ? confirmedLabel : label}</span>
    </button>
  );
}

/** CursorSpotlight (#12): soft blue light follows pointer across card surface. */
export function CursorSpotlight({
  children,
  className = '',
  style,
}: {
  children: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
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
    <div ref={ref} onPointerMove={handleMove} className={`wm-spotlight ${className}`} style={style}>
      {children}
    </div>
  );
}

/** CounterRoll (#29): smooth animated counter rollout for dashboard metrics. */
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

/** LiquidLoader (#23): fluid progress indicator with animated sheen. */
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

/** TabPillGlide (#4): active tab indicator glides across options. */
export function AnimatedTabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: { key: T; label: string }[];
  value: T;
  onChange: (key: T) => void;
}) {
  return (
    <div className="wm-tab-bar" role="tablist">
      {items.map((item) => (
        <button
          key={item.key}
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

/** SearchExpansion (#8): compact search icon unfolds cleanly into an input field. */
export function SearchExpansion({
  value,
  onChange,
  placeholder = 'Search…',
}: {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = useState(Boolean(value));
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        border: '1px solid var(--wm-line)',
        borderRadius: 10,
        background: '#fff',
        height: 36,
        padding: open ? '0 10px' : '0 8px',
        width: open ? 230 : 38,
        transition: 'width 240ms cubic-bezier(0.22,1,0.36,1)',
        overflow: 'hidden',
      }}
    >
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setTimeout(() => inputRef.current?.focus(), 60);
        }}
        aria-label="Open search"
        style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer', color: '#64748b', display: 'grid', placeItems: 'center', flexShrink: 0 }}
      >
        <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
          <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
          <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </button>
      {open && (
        <input
          ref={inputRef}
          type="search"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => { if (!value) setOpen(false); }}
          placeholder={placeholder}
          style={{
            border: 0,
            outline: 'none',
            fontSize: '0.84rem',
            width: '100%',
            marginLeft: 8,
            background: 'transparent',
            color: 'var(--wm-ink)',
          }}
        />
      )}
    </div>
  );
}

/** InteractivePlaceholder (Part 5): intentional dashed-blue overlay marking areas where professional human work adds value. */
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
        <div style={{ fontWeight: 600, fontSize: '0.82rem', color: '#0f172a', marginBottom: 4 }}>{title}</div>
        <p style={{ fontSize: '0.75rem', color: '#475569', lineHeight: 1.42, margin: '0 0 8px' }}>{reason}</p>
        <div style={{ fontSize: '0.7rem', color: '#64748b', marginBottom: 10 }}>
          {role} · {effort} · {deliverable}
        </div>
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {onApprove && (
            <button type="button" onClick={onApprove} className="wm-btn wm-btn-blue wm-btn-sm" style={{ height: 28, fontSize: '0.72rem', padding: '0 10px' }}>
              Keep AI draft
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
            {requested ? 'Saved to plan (pro directory coming soon)' : 'Request pro design'}
          </button>
        </div>
      </div>
    </div>
  );
}

/** ToastStack (#14): subtle notification stack sliding cleanly in from bottom-right. */
export function ToastStack({ items }: { items: { id: string; text: string }[] }) {
  if (items.length === 0) return null;
  return (
    <div className="wm-toast-stack" aria-live="polite">
      {items.map((t) => (
        <div key={t.id} className="wm-toast">
          {t.text}
        </div>
      ))}
    </div>
  );
}
