'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Globe, MapPin, Search } from 'lucide-react';
import { GLOBAL_MARKETS } from '@/lib/commerce/knowledge.ts';

export function LocationPicker({
  value,
  onChange,
  tone = 'dark',
}: {
  value: string;
  onChange: (code: string) => void;
  tone?: 'dark' | 'light';
}) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const selected = GLOBAL_MARKETS.find((m) => m.code === value) || GLOBAL_MARKETS[0];

  useEffect(() => {
    function onOutside(e: MouseEvent) {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false);
    }
    if (open) {
      document.addEventListener('mousedown', onOutside);
      document.addEventListener('keydown', onKey);
      window.setTimeout(() => inputRef.current?.focus(), 20);
    }
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const grouped = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = GLOBAL_MARKETS.filter(
      (m) =>
        !q ||
        m.country.toLowerCase().includes(q) ||
        m.city.toLowerCase().includes(q) ||
        m.region.toLowerCase().includes(q) ||
        m.currency.toLowerCase().includes(q),
    );
    const map = new Map<string, typeof list>();
    for (const m of list) {
      const grp = m.code === 'WW' ? 'Global' : m.region || 'Other';
      const arr = map.get(grp) || [];
      arr.push(m);
      map.set(grp, arr);
    }
    return Array.from(map.entries());
  }, [search]);

  const isDark = tone === 'dark';

  return (
    <div ref={wrapRef} className="wm-popover-wrap" style={{ display: 'inline-block' }}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Select target market"
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 8,
          height: 40,
          padding: '0 12px',
          borderRadius: 10,
          border: isDark ? '1px solid rgba(184, 255, 0, 0.22)' : '1px solid var(--wm-line)',
          background: isDark ? 'rgba(255,255,255,0.06)' : '#fff',
          color: isDark ? '#fff' : 'var(--wm-obsidian)',
          fontSize: '0.82rem',
          fontWeight: 400,
          cursor: 'pointer',
          whiteSpace: 'nowrap',
          transition: 'border-color 140ms ease, background 140ms ease',
        }}
      >
        {selected.code === 'WW' ? (
          <Globe size={14} color={isDark ? '#b8ff00' : '#15803d'} strokeWidth={1.75} />
        ) : (
          <MapPin size={14} color={isDark ? '#b8ff00' : '#15803d'} strokeWidth={1.75} />
        )}
        <span>{selected.country}</span>
        <span style={{ fontSize: '0.72rem', color: isDark ? 'rgba(255,255,255,0.52)' : 'var(--wm-muted)' }}>
          {selected.currency}
        </span>
        <ChevronDown
          size={14}
          style={{
            color: isDark ? 'rgba(255,255,255,0.56)' : 'var(--wm-muted)',
            transform: open ? 'rotate(180deg)' : undefined,
            transition: 'transform 160ms ease',
          }}
        />
      </button>

      {open && (
        <div className="wm-popover-panel" role="listbox" aria-label="Target markets">
          <div style={{ padding: 8, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '6px 10px',
                borderRadius: 8,
                background: 'rgba(255,255,255,0.07)',
                border: '1px solid rgba(255,255,255,0.1)',
              }}
            >
              <Search size={13} color="rgba(255,255,255,0.55)" />
              <input
                ref={inputRef}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search country, city, currency…"
                style={{
                  flex: 1,
                  minWidth: 0,
                  border: 0,
                  outline: 'none',
                  background: 'transparent',
                  color: '#fff',
                  fontSize: '0.8rem',
                }}
              />
            </div>
          </div>

          <div className="wm-popover-list">
            {grouped.length === 0 ? (
              <div style={{ padding: '16px 10px', fontSize: '0.78rem', color: 'rgba(255,255,255,0.5)', textAlign: 'center' }}>
                No matching markets
              </div>
            ) : (
              grouped.map(([group, items]) => (
                <div key={group} style={{ marginBottom: 6 }}>
                  <div
                    style={{
                      fontSize: '0.66rem',
                      textTransform: 'uppercase',
                      letterSpacing: '0.06em',
                      color: 'rgba(255,255,255,0.4)',
                      padding: '4px 10px',
                    }}
                  >
                    {group}
                  </div>
                  {items.map((m) => {
                    const isSel = m.code === value;
                    return (
                      <button
                        key={m.code}
                        type="button"
                        role="option"
                        aria-selected={isSel}
                        className="wm-popover-option"
                        data-selected={isSel}
                        onClick={() => {
                          onChange(m.code);
                          setOpen(false);
                          setSearch('');
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          {m.code === 'WW' ? <Globe size={13} /> : <MapPin size={13} />}
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {m.country}
                          </span>
                        </span>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                          <span className="wm-mono" style={{ fontSize: '0.7rem', opacity: 0.65 }}>
                            {m.currency}
                          </span>
                          {isSel && <Check size={13} color="#b8ff00" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
