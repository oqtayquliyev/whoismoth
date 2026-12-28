'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  ArrowRight,
  Blocks,
  Grid,
  Layout,
  MousePointerClick,
  Navigation,
  PanelBottom,
  Search,
  Sparkles,
  Square,
} from 'lucide-react';
import type { ComponentFamily, ManagedComponentRecord } from '@/lib/commerce/componentLibrary.ts';
import { buildButtonTokenStyle } from '@/lib/commerce/buttonStyles.ts';
import type { BrandDirection } from '@/lib/commerce/types.ts';

const PALETTE_PRESETS: Record<string, { label: string; palette: BrandDirection['palette'] }> = {
  emerald: {
    label: 'Emerald / Lime',
    palette: { bg: '#050805', surface: '#ffffff', ink: '#0a140a', muted: '#475569', accent: '#15803d', accentInk: '#ffffff', border: '#dce5dc' },
  },
  noir: {
    label: 'Obsidian Lime',
    palette: { bg: '#060a06', surface: '#0f160f', ink: '#f2f7f2', muted: '#94a3b8', accent: '#b8ff00', accentInk: '#050805', border: '#1e2c1e' },
  },
  cobalt: {
    label: 'Cobalt Studio',
    palette: { bg: '#0b1120', surface: '#f8fafc', ink: '#0f172a', muted: '#64748b', accent: '#2563eb', accentInk: '#ffffff', border: '#e2e8f0' },
  },
  atelier: {
    label: 'Warm Atelier',
    palette: { bg: '#faf7f2', surface: '#ffffff', ink: '#1c1917', muted: '#78716c', accent: '#b45309', accentInk: '#ffffff', border: '#e7e0d6' },
  },
};

const FAMILY_META: Array<{ key: ComponentFamily; label: string; Icon: typeof Blocks }> = [
  { key: 'buttons', label: 'Buttons & CTAs', Icon: MousePointerClick },
  { key: 'navigation', label: 'Navigation', Icon: Navigation },
  { key: 'hero', label: 'Hero Sections', Icon: Layout },
  { key: 'cards', label: 'Product Cards', Icon: Square },
  { key: 'galleries', label: 'Galleries', Icon: Grid },
  { key: 'sections', label: 'Content Sections', Icon: Blocks },
  { key: 'footers', label: 'Footers', Icon: PanelBottom },
  { key: 'animations', label: 'Animations', Icon: Sparkles },
];

export function ComponentEngineAdmin({
  initialItems,
  counts,
  totalCount,
}: {
  initialItems: ManagedComponentRecord[];
  counts: Record<ComponentFamily, number>;
  totalCount: number;
}) {
  const [items, setItems] = useState(initialItems);
  const [family, setFamily] = useState<ComponentFamily>('buttons');
  const [q, setQ] = useState('');
  const [paletteKey, setPaletteKey] = useState<string>('emerald');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const previewPalette = PALETTE_PRESETS[paletteKey].palette;

  const visible = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return items
      .filter((c) => c.family === family)
      .filter((c) => {
        if (!qq) return true;
        return (
          c.id.toLowerCase().includes(qq) ||
          c.name.toLowerCase().includes(qq) ||
          c.structureKey.toLowerCase().includes(qq) ||
          c.brandStyles.some((t) => t.includes(qq))
        );
      });
  }, [items, family, q]);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? null : p)), 3500);
  }

  async function patchComponent(componentId: string, patch: { enabled?: boolean; weight?: number }) {
    setSavingId(componentId);
    try {
      const res = await fetch('/api/admin/components', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ componentId, ...patch }),
      });
      if (!res.ok) {
        notify('Could not save override.');
        return;
      }
      setItems((prev) =>
        prev.map((c) => (c.id === componentId ? { ...c, ...patch } : c)),
      );
      notify(`Updated ${componentId}.`);
    } catch {
      notify('Network error saving component.');
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '250px minmax(0, 1fr)', minHeight: 'calc(100vh - 68px)', background: '#f5f7f5' }} className="wm-comp-shell">
      <aside style={{ background: '#050805', color: '#e6eee6', padding: '20px 14px', display: 'flex', flexDirection: 'column', gap: 16 }}>
        <Link href="/admin" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'rgba(230,238,230,0.68)', fontSize: '0.78rem', textDecoration: 'none', padding: '0 8px' }}>
          <ArrowLeft size={14} />
          <span>Back to Admin</span>
        </Link>
        <div style={{ padding: '4px 8px' }}>
          <div style={{ fontSize: '0.68rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#b8ff00' }}>Hidden Registry</div>
          <div style={{ fontSize: '1.08rem', fontWeight: 500, color: '#fff', marginTop: 2 }}>Design Component Engine</div>
          <div style={{ fontSize: '0.73rem', color: 'rgba(230,238,230,0.58)', marginTop: 4 }}>{totalCount} reusable variations</div>
        </div>

        <div style={{ position: 'relative' }}>
          <Search size={14} color="rgba(255,255,255,0.45)" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search ID, style, tag…"
            style={{
              width: '100%',
              background: 'rgba(255,255,255,0.07)',
              border: '1px solid rgba(255,255,255,0.12)',
              borderRadius: 9,
              padding: '8px 10px 8px 32px',
              fontSize: '0.8rem',
              color: '#fff',
              outline: 'none',
            }}
          />
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
          {FAMILY_META.map(({ key, label, Icon }) => {
            const active = family === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFamily(key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: 9,
                  border: 0,
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  background: active ? 'rgba(184,255,0,0.14)' : 'transparent',
                  color: active ? '#b8ff00' : 'rgba(230,238,230,0.82)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  <Icon size={14} strokeWidth={1.6} />
                  <span>{label}</span>
                </span>
                <span className="wm-mono" style={{ fontSize: '0.7rem', opacity: 0.72 }}>{counts[key]}</span>
              </button>
            );
          })}
        </nav>

        <div style={{ marginTop: 'auto', padding: 10, borderRadius: 10, background: 'rgba(255,255,255,0.05)' }}>
          <div style={{ fontSize: '0.68rem', color: 'rgba(230,238,230,0.6)', marginBottom: 6 }}>Preview brand tokens</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
            {Object.entries(PALETTE_PRESETS).map(([k, p]) => (
              <button
                key={k}
                type="button"
                onClick={() => setPaletteKey(k)}
                style={{
                  padding: '5px 6px',
                  borderRadius: 7,
                  border: paletteKey === k ? '1px solid #b8ff00' : '1px solid rgba(255,255,255,0.12)',
                  background: paletteKey === k ? 'rgba(184,255,0,0.12)' : 'transparent',
                  color: '#fff',
                  fontSize: '0.67rem',
                  cursor: 'pointer',
                }}
              >
                {p.label.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      </aside>

      <main style={{ padding: '26px clamp(18px, 3.2vw, 36px) 64px' }}>
        {toast && (
          <div style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 70, background: '#052e16', color: '#fff', padding: '10px 15px', borderRadius: 10, fontSize: '0.82rem' }}>
            {toast}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 10, marginBottom: 18 }}>
          <div>
            <h1 style={{ fontSize: '1.35rem', fontWeight: 500, margin: 0, color: '#050805' }}>
              {FAMILY_META.find((f) => f.key === family)?.label} ({visible.length})
            </h1>
            <p style={{ fontSize: '0.8rem', color: '#64748b', margin: '3px 0 0' }}>
              Internal component variants selected automatically during store generation. Never shown directly to customers.
            </p>
          </div>
          <span style={{ fontSize: '0.76rem', color: '#15803d', fontWeight: 500 }}>
            Live token preview: {PALETTE_PRESETS[paletteKey].label}
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
          {visible.map((comp) => (
            <article
              key={comp.id}
              className="wm-card"
              style={{
                padding: 15,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                opacity: comp.enabled ? 1 : 0.62,
                border: comp.enabled ? '1px solid #e4eae4' : '1px dashed #cbd5e1',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <span className="wm-mono" style={{ fontSize: '0.68rem', color: '#15803d', fontWeight: 600 }}>{comp.id}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.66rem', color: '#64748b' }}>Perf {comp.perfScore}</span>
                  <button
                    type="button"
                    disabled={savingId === comp.id}
                    onClick={() => void patchComponent(comp.id, { enabled: !comp.enabled })}
                    style={{
                      border: 0,
                      borderRadius: 999,
                      padding: '3px 8px',
                      fontSize: '0.66rem',
                      cursor: 'pointer',
                      background: comp.enabled ? 'rgba(21,128,61,0.14)' : '#e2e8f0',
                      color: comp.enabled ? '#166534' : '#475569',
                    }}
                  >
                    {comp.enabled ? 'Enabled' : 'Disabled'}
                  </button>
                </div>
              </div>

              {/* Live Visual Preview Surface */}
              <div
                style={{
                  minHeight: 74,
                  borderRadius: 10,
                  background: paletteKey === 'noir' || paletteKey === 'emerald' && comp.brandStyles.includes('dark')
                    ? '#090e09'
                    : paletteKey === 'atelier'
                      ? '#faf7f2'
                      : '#f6f9f6',
                  border: '1px solid #e6ece6',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 12,
                }}
              >
                {comp.family === 'buttons' ? (
                  <button
                    type="button"
                    style={buildButtonTokenStyle(
                      paletteKey === 'noir' || (paletteKey === 'emerald' && comp.brandStyles.includes('dark'))
                        ? PALETTE_PRESETS.noir.palette
                        : previewPalette,
                      comp.recipePatch.buttonShape,
                      comp.recipePatch.buttonEffect,
                    )}
                  >
                    <span>Shop now</span>
                    {comp.recipePatch.buttonEffect === 'floating-arrow' && <ArrowRight size={14} />}
                  </button>
                ) : (
                  <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 5 }}>
                    <div style={{ height: 8, width: '55%', borderRadius: 4, background: previewPalette.accent, opacity: 0.85 }} />
                    <div style={{ display: 'grid', gridTemplateColumns: comp.family === 'hero' ? '1.3fr 0.7fr' : comp.family === 'cards' ? '1fr' : '1fr 1fr 1fr', gap: 5 }}>
                      <div style={{ height: comp.family === 'navigation' ? 14 : 30, borderRadius: 5, background: 'rgba(10,20,10,0.08)' }} />
                      {comp.family !== 'cards' && <div style={{ height: comp.family === 'navigation' ? 14 : 30, borderRadius: 5, background: 'rgba(21,128,61,0.14)' }} />}
                      {comp.family !== 'hero' && comp.family !== 'cards' && <div style={{ height: comp.family === 'navigation' ? 14 : 30, borderRadius: 5, background: 'rgba(10,20,10,0.06)' }} />}
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div style={{ fontSize: '0.88rem', fontWeight: 500, color: '#050805' }}>{comp.name}</div>
                <div style={{ fontSize: '0.72rem', color: '#64748b', marginTop: 2 }}>{comp.description}</div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                {comp.brandStyles.map((t) => (
                  <span key={t} style={{ fontSize: '0.64rem', padding: '2px 7px', borderRadius: 999, background: '#f1f5f1', color: '#334155' }}>
                    {t}
                  </span>
                ))}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.72rem', color: '#475569', marginTop: 'auto', paddingTop: 6, borderTop: '1px solid #eef2ee' }}>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <span>Weight</span>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    defaultValue={comp.weight}
                    onBlur={(e) => {
                      const v = Number(e.target.value);
                      if (v !== comp.weight && v >= 1 && v <= 100) void patchComponent(comp.id, { weight: v });
                    }}
                    style={{ width: 48, padding: '2px 5px', borderRadius: 6, border: '1px solid #dbe4db', fontSize: '0.72rem' }}
                  />
                </label>
                <span>Used {comp.usageCount}×</span>
              </div>
            </article>
          ))}
        </div>
      </main>

      <style>{`
        @media (max-width: 960px) {
          .wm-comp-shell { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
