'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  BrandDirectionKey,
  CommerceBusiness,
  CommerceProduct,
  GenerationJob,
  LocaleCode,
} from '@/lib/commerce/types.ts';
import { formatMoney } from '@/lib/commerce/types.ts';
import { computeOriginalityScore } from '@/lib/commerce/originality.ts';
import { StorefrontView } from './StorefrontView.tsx';
import { StoreGenerationTimeline } from './StoreGenerationTimeline.tsx';
import {
  AnimatedTabs,
  ButtonRippleMorph,
  ButtonToProgress,
  SkeletonHandoff,
  ToastStack,
  ToggleSquash,
} from '@/components/motion/MotionPrimitives.tsx';

type InspectorTab = 'style' | 'copy' | 'products' | 'seo' | 'publish';

export function StoreStudio({
  initialBusiness,
  initialProducts,
  initialJob,
}: {
  initialBusiness: CommerceBusiness;
  initialProducts: CommerceProduct[];
  initialJob: GenerationJob | null;
}) {
  const [biz, setBiz] = useState<CommerceBusiness>(initialBusiness);
  const [products, setProducts] = useState<CommerceProduct[]>(initialProducts);
  const [job, setJob] = useState<GenerationJob | null>(initialJob);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelSide, setPanelSide] = useState<'left' | 'right'>('left');
  const [tab, setTab] = useState<InspectorTab>('style');
  const [showBuildBar, setShowBuildBar] = useState(true);
  const [command, setCommand] = useState('');
  const [cmdFocused, setCmdFocused] = useState(false);
  const [previewSwitching, setPreviewSwitching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saveState, setSaveState] = useState<'Saved' | 'Saving…' | 'Error'>('Saved');
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);

  const originality = useMemo(() => computeOriginalityScore(biz), [biz]);
  const activeDir = biz.directions_json[biz.active_direction] || biz.directions_json.minimal;
  const frameWidth = viewport === 'mobile' ? 390 : viewport === 'tablet' ? 768 : '100%';

  function pushToast(text: string) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2800);
  }

  async function savePatch(patch: Record<string, unknown>, label = 'Saved', handoff = false) {
    setBusy(true);
    setSaveState('Saving…');
    if (handoff) setPreviewSwitching(true);
    try {
      const res = await fetch(`/api/commerce/businesses/${biz.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok && data.business) {
        setBiz(data.business);
        setSaveState('Saved');
        pushToast(data.summary || label);
      } else {
        setSaveState('Error');
        pushToast(data.error || 'Could not save changes.');
      }
    } catch {
      setSaveState('Error');
      pushToast('Network error.');
    } finally {
      setBusy(false);
      if (handoff) window.setTimeout(() => setPreviewSwitching(false), 320);
    }
  }

  async function toggleProductActive(p: CommerceProduct) {
    const nextVal = p.active === 1 ? 0 : 1;
    const res = await fetch(`/api/commerce/businesses/${biz.id}/products`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id, active: nextVal }),
    });
    if (res.ok) {
      setProducts((prev) => prev.map((x) => (x.id === p.id ? { ...x, active: nextVal } : x)));
      pushToast(nextVal === 1 ? 'Product shown' : 'Product hidden');
    }
  }

  async function approveProductPhoto(productId: string) {
    const res = await fetch(`/api/commerce/businesses/${biz.id}/products`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: productId, image_approved: 1 }),
    });
    if (res.ok) {
      setProducts((prev) => prev.map((x) => (x.id === productId ? { ...x, image_approved: 1 } : x)));
      pushToast('Photo approved');
    }
  }

  async function runCommand(e: React.FormEvent) {
    e.preventDefault();
    if (!command.trim()) return;
    await savePatch({ action: 'command', command: command.trim() });
    setCommand('');
  }

  async function handleUndo() {
    await savePatch({ action: 'undo' }, 'Undid last change');
  }

  async function retryJob() {
    setBusy(true);
    try {
      const res = await fetch('/api/commerce/generate', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: biz.id }),
      });
      const data = await res.json();
      if (res.ok && data.job) {
        setJob(data.job);
        pushToast('Completed remaining steps');
      }
    } finally {
      setBusy(false);
    }
  }

  const tabs: { key: InspectorTab; label: string }[] = [
    { key: 'style', label: 'Style' },
    { key: 'copy', label: 'Copy' },
    { key: 'products', label: 'Items' },
    { key: 'seo', label: 'SEO' },
    { key: 'publish', label: 'Launch' },
  ];

  return (
    <div className="wm-studio-shell">
      {/* Compact Editor Top Bar */}
      <div className="wm-studio-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
          <Link href="/dashboard" className="wm-btn wm-btn-sm wm-btn-ghost" style={{ padding: '0 8px' }}>
            ← Stores
          </Link>
          <span style={{ color: '#e5e7eb' }}>/</span>
          <span style={{ fontSize: '0.92rem', fontWeight: 500, color: 'var(--wm-obsidian)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}>
            {biz.brand_name}
          </span>
          <span className="wm-tag" style={{ color: saveState === 'Error' ? 'var(--wm-bad)' : 'var(--wm-muted)' }}>
            {saveState}
          </span>
          <button
            type="button"
            className="wm-tag"
            style={{ cursor: 'pointer' }}
            onClick={() => setShowBuildBar((v) => !v)}
          >
            {showBuildBar ? 'Hide steps' : 'Steps'}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <AnimatedTabs
            value={viewport}
            onChange={setViewport}
            items={[
              { key: 'desktop', label: 'Desktop' },
              { key: 'tablet', label: 'Tablet' },
              { key: 'mobile', label: 'Mobile' },
            ]}
          />
          <button
            type="button"
            className="wm-btn wm-btn-sm"
            onClick={handleUndo}
            disabled={busy || biz.version_history_json.length < 2}
          >
            Undo
          </button>
          <button
            type="button"
            className="wm-btn wm-btn-sm"
            onClick={() => setPanelSide((s) => (s === 'left' ? 'right' : 'left'))}
            title="Move panel side"
          >
            {panelSide === 'left' ? 'Panel →' : '← Panel'}
          </button>
          <button
            type="button"
            className="wm-btn wm-btn-sm"
            onClick={() => setPanelOpen((v) => !v)}
          >
            {panelOpen ? 'Full view' : 'Edit'}
          </button>
          <ButtonRippleMorph href={`/s/${biz.slug}`} tone="dark" className="wm-btn wm-btn-primary wm-btn-sm">
            <span>Open</span>
            <span className="wm-btn-arrow">↗</span>
          </ButtonRippleMorph>
        </div>
      </div>

      {/* Optional Compact Horizontal Steps Strip */}
      {showBuildBar && (
        <StoreGenerationTimeline
          business={biz}
          products={products}
          job={job}
          onRetry={retryJob}
          busy={busy}
        />
      )}

      {/* Split Workspace: Persistent Full Preview + Contextual Collapsible Panel */}
      <div
        className="wm-studio-body"
        data-panel-open={panelOpen}
        data-side={panelSide}
      >
        {panelOpen && (
          <aside className="wm-studio-panel" aria-label="Contextual editor">
            {/* Compact TabPillGlide Tab Strip */}
            <div style={{ padding: '10px 10px 0', background: '#fff', flexShrink: 0 }}>
              <AnimatedTabs stretch items={tabs} value={tab} onChange={setTab} />
            </div>

            <div style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {tab === 'style' && (
                <>
                  <div>
                    <div className="wm-label">Direction</div>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                      {(['premium', 'playful', 'minimal'] as BrandDirectionKey[]).map((key) => (
                        <button
                          key={key}
                          type="button"
                          disabled={busy}
                          onClick={() => savePatch({ active_direction: key }, `Direction: ${key}`, true)}
                          className={`wm-btn wm-btn-sm ${biz.active_direction === key ? 'wm-btn-blue' : ''}`}
                          style={{ textTransform: 'capitalize', padding: '0 4px', fontSize: '0.75rem' }}
                        >
                          {key}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="wm-label">Accent swatch</div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      {['#0A0F1C', '#2563EB', '#0F766E', '#334155', '#7C3AED'].map((hex) => (
                        <button
                          key={hex}
                          type="button"
                          onClick={() =>
                            savePatch(
                              { config_json: { ...biz.config_json, customColors: { accent: hex, accentInk: '#FFFFFF' } } },
                              'Accent updated',
                            )
                          }
                          aria-label={`Set accent ${hex}`}
                          style={{
                            width: 28,
                            height: 28,
                            borderRadius: 999,
                            background: hex,
                            border: '2px solid #fff',
                            boxShadow: '0 0 0 1px #cbd5e1',
                            cursor: 'pointer',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div className="wm-label">Language</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      {(['en', 'de'] as LocaleCode[]).map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          disabled={busy}
                          onClick={() => savePatch({ active_locale: loc }, `Language: ${loc.toUpperCase()}`)}
                          className={`wm-btn wm-btn-sm ${biz.active_locale === loc ? 'wm-btn-blue' : ''}`}
                        >
                          {loc === 'en' ? 'English' : 'Deutsch'}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Compact Visual Originality Breakdown */}
                  <div style={{ border: '1px solid var(--wm-line)', borderRadius: 10, padding: 11, background: 'var(--wm-surface)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <span style={{ fontSize: '0.76rem', color: 'var(--wm-ink-2)' }}>Originality</span>
                      <span className="wm-mono" style={{ fontSize: '0.82rem', color: 'var(--wm-blue)' }}>
                        {originality.overallScore}/100
                      </span>
                    </div>
                    {[
                      ['Layout', originality.structureScore],
                      ['Color', originality.paletteScore],
                      ['Type', originality.typographyScore],
                    ].map(([label, val]) => (
                      <div key={String(label)} style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 5 }}>
                        <span className="wm-meta" style={{ width: 42, fontSize: '0.7rem' }}>{label}</span>
                        <div style={{ flex: 1, height: 4, background: '#e5e7eb', borderRadius: 99, overflow: 'hidden' }}>
                          <div style={{ width: `${val}%`, height: '100%', background: 'var(--wm-blue)', borderRadius: 99 }} />
                        </div>
                        <span className="wm-mono wm-meta" style={{ fontSize: '0.68rem', width: 22, textAlign: 'right' }}>{val}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {tab === 'copy' && (
                <>
                  <form onSubmit={runCommand} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <label className="wm-label" htmlFor="studio-cmd">Quick command</label>
                    <div
                      className="wm-elastic-wrap"
                      data-focused={cmdFocused}
                      data-typing={command.length > 0}
                    >
                      <input
                        id="studio-cmd"
                        className="wm-input"
                        placeholder='e.g. "switch to editorial"'
                        value={command}
                        onFocus={() => setCmdFocused(true)}
                        onBlur={() => setCmdFocused(false)}
                        onChange={(e) => setCommand(e.target.value)}
                      />
                    </div>
                    <ButtonToProgress
                      type="submit"
                      loading={busy}
                      loadingLabel="Applying…"
                      className="wm-btn wm-btn-blue wm-btn-sm"
                      label="Apply"
                    />
                  </form>

                  <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
                    <label style={{ display: 'block' }}>
                      <span className="wm-label">Brand name</span>
                      <input
                        className="wm-input"
                        value={biz.brand_name}
                        onChange={(e) => setBiz({ ...biz, brand_name: e.target.value })}
                      />
                    </label>
                    <label style={{ display: 'block' }}>
                      <span className="wm-label">Hero headline</span>
                      <input
                        className="wm-input"
                        value={biz.active_locale === 'de' ? activeDir.heroTitleDe : activeDir.heroTitle}
                        onChange={(e) => {
                          const nextDirs = structuredClone(biz.directions_json);
                          if (biz.active_locale === 'de') nextDirs[biz.active_direction].heroTitleDe = e.target.value;
                          else nextDirs[biz.active_direction].heroTitle = e.target.value;
                          setBiz({ ...biz, directions_json: nextDirs });
                        }}
                      />
                    </label>
                    <ButtonToProgress
                      loading={busy}
                      loadingLabel="Saving…"
                      className="wm-btn wm-btn-sm wm-btn-blue"
                      onClick={() => savePatch({ brand_name: biz.brand_name, directions_json: biz.directions_json })}
                      label="Save text"
                    />
                  </div>
                </>
              )}

              {tab === 'products' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div className="wm-meta">{products.length} products in store</div>
                  {products.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        gap: 9,
                        alignItems: 'center',
                        padding: 8,
                        borderRadius: 10,
                        border: '1px solid var(--wm-line)',
                        background: p.active === 1 ? '#fff' : '#f8fafc',
                        opacity: p.active === 1 ? 1 : 0.6,
                      }}
                    >
                      <img
                        src={p.image_url}
                        alt={p.title}
                        referrerPolicy="no-referrer"
                        style={{ width: 42, height: 34, objectFit: 'cover', borderRadius: 6, flexShrink: 0 }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.78rem', fontWeight: 500, color: 'var(--wm-obsidian)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {p.title}
                        </div>
                        <div className="wm-mono wm-meta" style={{ fontSize: '0.7rem' }}>
                          {formatMoney(p.retail_price_cents, 'EUR', biz.active_locale)}
                        </div>
                      </div>
                      <ToggleSquash
                        checked={p.active === 1}
                        label={`Show ${p.title} in storefront`}
                        onChange={() => toggleProductActive(p)}
                      />
                    </div>
                  ))}
                </div>
              )}

              {tab === 'seo' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <label style={{ display: 'block' }}>
                    <span className="wm-label">Page title</span>
                    <input
                      className="wm-input"
                      value={biz.seo_json.titleEn}
                      onChange={(e) => setBiz({ ...biz, seo_json: { ...biz.seo_json, titleEn: e.target.value } })}
                    />
                  </label>
                  <label style={{ display: 'block' }}>
                    <span className="wm-label">Meta description</span>
                    <textarea
                      className="wm-textarea"
                      rows={3}
                      value={biz.seo_json.descriptionEn}
                      onChange={(e) => setBiz({ ...biz, seo_json: { ...biz.seo_json, descriptionEn: e.target.value } })}
                    />
                  </label>
                  <ButtonToProgress
                    loading={busy}
                    loadingLabel="Saving…"
                    className="wm-btn wm-btn-sm wm-btn-blue"
                    onClick={() => savePatch({ seo_json: biz.seo_json }, 'SEO saved')}
                    label="Save SEO"
                  />
                  <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: 10 }}>
                    <div className="wm-meta" style={{ marginBottom: 6 }}>Store URL</div>
                    <div className="wm-mono" style={{ fontSize: '0.76rem', color: 'var(--wm-blue)', overflowWrap: 'anywhere' }}>
                      {biz.slug}.whoismoth.com
                    </div>
                  </div>
                </div>
              )}

              {tab === 'publish' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ border: '1px solid var(--wm-line)', borderRadius: 10, padding: 11, background: 'var(--wm-surface)' }}>
                    <div className="wm-meta">Market</div>
                    <div style={{ fontSize: '0.88rem', color: 'var(--wm-obsidian)', marginTop: 2 }}>
                      {biz.market_city}, {biz.market_country}
                    </div>
                    <div className="wm-meta" style={{ marginTop: 6 }}>Status</div>
                    <span className={`wm-tag ${biz.status === 'published' ? 'wm-tag-ok' : 'wm-tag-warn'}`} style={{ marginTop: 3 }}>
                      {biz.status}
                    </span>
                  </div>

                  <div className="wm-meta" style={{ lineHeight: 1.45 }}>
                    Address: <code>{biz.slug}.whoismoth.com</code>
                  </div>

                  <Link href="/dashboard" className="wm-btn wm-btn-blue wm-btn-sm" style={{ width: '100%' }}>
                    Review checklist & launch
                  </Link>
                  <Link href={`/s/${biz.slug}`} target="_blank" className="wm-btn wm-btn-sm" style={{ width: '100%' }}>
                    Preview live link ↗
                  </Link>
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Dominant Full-Page Live Storefront Preview */}
        <div className="wm-studio-canvas">
          <div className="wm-studio-preview-frame" style={{ width: frameWidth }}>
            <SkeletonHandoff loading={previewSwitching}>
              <StorefrontView
                business={biz}
                products={products}
                embedded
                onApproveProductPhoto={approveProductPhoto}
              />
            </SkeletonHandoff>
          </div>
        </div>
      </div>

      <ToastStack items={toasts} />
    </div>
  );
}
