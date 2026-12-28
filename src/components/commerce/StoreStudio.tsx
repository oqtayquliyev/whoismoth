'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import type {
  BrandDirectionKey,
  BrandKitSpec,
  CommerceBusiness,
  CommerceProduct,
  GenerationJob,
  LocaleCode,
} from '@/lib/commerce/types.ts';
import { formatMoney } from '@/lib/commerce/types.ts';
import { computeOriginalityScore } from '@/lib/commerce/originality.ts';
import { StorefrontView, type StoreSectionId } from './StorefrontView.tsx';
import { StoreGenerationTimeline } from './StoreGenerationTimeline.tsx';
import { BrandPrototypeDrawer } from './BrandPrototypeDrawer.tsx';
import {
  AnimatedTabs,
  ButtonRippleMorph,
  ButtonToProgress,
  SkeletonHandoff,
  ToastStack,
  ToggleSquash,
} from '@/components/motion/MotionPrimitives.tsx';

type EditorNode = StoreSectionId | 'seo' | 'theme';
type BrandEditorTab = 'identity' | 'visual' | 'composition' | 'marketing';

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
  const [activeNode, setActiveNode] = useState<EditorNode>('hero');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [showBuildBar, setShowBuildBar] = useState(false);
  const [brandDrawerOpen, setBrandDrawerOpen] = useState(false);
  const [brandTab, setBrandTab] = useState<BrandEditorTab>('identity');
  const [command, setCommand] = useState('');
  const [cmdFocused, setCmdFocused] = useState(false);
  const [previewSwitching, setPreviewSwitching] = useState(false);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);

  const originality = useMemo(() => computeOriginalityScore(biz), [biz]);
  const activeDir = biz.directions_json[biz.active_direction] || biz.directions_json.minimal;
  const activeKit: BrandKitSpec = activeDir.brandKit || biz.config_json.brandKit || {
    id: 'custom',
    name: activeDir.label || 'Custom Brand',
    category: 'B',
    categoryLabel: 'Minimal & contemporary',
    personality: 'Calm, modern, clear',
    audience: activeDir.audience,
    positioningAngle: activeDir.angle,
    logoConcept: 'wordmark-serif',
    heroLayout: activeDir.layoutStyle === 'editorial' ? 'split' : 'centered',
    navStyle: 'clean-row',
    gridStyle: 'airy-3col',
    cardStyle: 'hairline',
    buttonStyle: 'solid-pill',
    bgTreatment: 'solid',
    motionStyle: 'calm-fade',
    iconStyle: 'thin-line',
    displayWeight: 400,
    tracking: '-0.03em',
    uppercaseTitles: false,
    packagingDirection: 'Minimal recyclable kraft box',
    photoDirection: 'Clean daylight studio imagery',
    marketingTone: 'Direct, clear, trustworthy',
    socialStyle: 'Clean product cards with short facts',
    promoStyle: 'Transparent bundle pricing',
    emailStyle: 'Spacious editorial letter',
  };
  const isDe = biz.active_locale === 'de';
  const frameWidth = viewport === 'mobile' ? 390 : viewport === 'tablet' ? 768 : '100%';

  function pushToast(text: string) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 2800);
  }

  function selectSection(node: EditorNode) {
    setActiveNode(node);
    setInspectorOpen(true);
  }

  async function savePatch(patch: Record<string, unknown>, label = 'Saved', handoff = false) {
    setBusy(true);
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
        setDirty(false);
        pushToast(data.summary || label);
      } else {
        pushToast(data.error || 'Could not save changes.');
      }
    } catch {
      pushToast('Network error.');
    } finally {
      setBusy(false);
      if (handoff) window.setTimeout(() => setPreviewSwitching(false), 300);
    }
  }

  async function saveCurrentChanges() {
    await savePatch(
      {
        brand_name: biz.brand_name,
        directions_json: biz.directions_json,
        config_json: biz.config_json,
        identity_json: biz.identity_json,
        seo_json: biz.seo_json,
      },
      'All changes saved',
    );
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

  async function regenerateSectionLook(section: 'hero' | 'header' | 'collection' | 'story' | 'footer' | 'button' | 'all') {
    setBusy(true);
    setPreviewSwitching(true);
    try {
      const res = await fetch('/api/commerce/design/regenerate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ businessId: biz.id, section }),
      });
      const data = await res.json();
      if (res.ok && data.design) {
        setBiz((prev) => ({
          ...prev,
          config_json: {
            ...prev.config_json,
            assembledDesign: {
              ...(prev.config_json.assembledDesign || {}),
              ...data.design,
            },
          },
        }));
        pushToast(`Refreshed ${section === 'all' ? 'store' : section} layout`);
      } else {
        pushToast(data.error || 'Could not refresh layout.');
      }
    } catch {
      pushToast('Network error.');
    } finally {
      setBusy(false);
      window.setTimeout(() => setPreviewSwitching(false), 260);
    }
  }

  async function runCommand(e: React.FormEvent) {
    e.preventDefault();
    if (!command.trim()) return;
    await savePatch({ action: 'command', command: command.trim() }, 'Updated store', true);
    setCommand('');
  }

  async function handleUndo() {
    await savePatch({ action: 'undo' }, 'Undid last change', true);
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

  function updateDirectionField(field: 'heroTitle' | 'heroTitleDe' | 'heroSubtitle' | 'heroSubtitleDe' | 'ctaLabel' | 'ctaLabelDe' | 'name', value: string) {
    const nextDirs = structuredClone(biz.directions_json);
    nextDirs[biz.active_direction][field] = value;
    setBiz({ ...biz, directions_json: nextDirs });
    setDirty(true);
  }

  function updateBrandKitField<K extends keyof BrandKitSpec>(field: K, value: BrandKitSpec[K]) {
    const nextKit: BrandKitSpec = { ...activeKit, [field]: value };
    const nextDirs = structuredClone(biz.directions_json);
    nextDirs[biz.active_direction].brandKit = nextKit;
    setBiz({
      ...biz,
      directions_json: nextDirs,
      config_json: { ...biz.config_json, brandKit: nextKit },
    });
    setDirty(true);
  }

  async function publishStore() {
    setBusy(true);
    try {
      const res = await fetch(`/api/commerce/businesses/${biz.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'publish' }),
      });
      const data = await res.json();
      if (res.ok && data.business) {
        setBiz(data.business);
        pushToast('Store published live!');
      } else {
        pushToast(data.error || 'Complete required checks in Dashboard before publishing.');
      }
    } catch {
      pushToast('Network error.');
    } finally {
      setBusy(false);
    }
  }

  const activeProducts = products.filter((p) => p.active === 1);
  const mainProduct = activeProducts[0];
  const estMarginPct =
    mainProduct && mainProduct.retail_price_cents > 0
      ? Math.round(((mainProduct.retail_price_cents - mainProduct.supplier_cost_cents) / mainProduct.retail_price_cents) * 100)
      : null;

  const NODE_LABELS: Record<EditorNode, string> = {
    announcement: 'Announcement bar',
    header: 'Header',
    hero: 'Hero',
    collection: 'Featured collection',
    story: 'Story & FAQ',
    footer: 'Footer',
    seo: 'SEO & links',
    theme: 'Brand system',
  };

  return (
    <div className="wm-editor-shell">
      {/* Simplified Post-Generation Summary + 4 Primary Actions ONLY */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
          padding: '8px 16px',
          background: '#052010',
          color: '#e6fbee',
          borderBottom: '1px solid rgba(74, 222, 128, 0.22)',
          fontSize: '0.76rem',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
          <span>
            <strong style={{ color: '#fff', fontWeight: 500 }}>{biz.brand_name}</strong>
          </span>
          <span style={{ color: 'rgba(255,255,255,0.68)' }}>
            Location: <span style={{ color: '#fff' }}>{biz.market_city}, {biz.market_country}</span>
          </span>
          <span style={{ color: 'rgba(255,255,255,0.68)' }}>
            Main product: <span style={{ color: '#fff' }}>{mainProduct ? mainProduct.title : 'None yet'}</span>
          </span>
          <span style={{ color: 'rgba(255,255,255,0.68)' }}>
            Est. gross margin: <span style={{ color: '#b8ff00' }}>{estMarginPct !== null ? `~${estMarginPct}%` : 'N/A'}</span>
          </span>
          <span style={{ color: 'rgba(255,255,255,0.68)' }}>
            Status: <span style={{ color: biz.status === 'published' ? '#b8ff00' : '#fcd34d', textTransform: 'capitalize' }}>{biz.status === 'published' ? 'Published' : 'Preview'}</span>
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          <button
            type="button"
            onClick={() => setInspectorOpen(true)}
            style={{
              height: 28,
              padding: '0 12px',
              borderRadius: 7,
              border: '1px solid rgba(255,255,255,0.28)',
              background: 'rgba(255,255,255,0.08)',
              color: '#fff',
              fontSize: '0.72rem',
              fontWeight: 500,
              cursor: 'pointer',
              letterSpacing: '0.03em',
            }}
          >
            EDIT
          </button>
          <Link
            href={`/shop/${biz.slug}`}
            target="_blank"
            style={{
              height: 28,
              padding: '0 12px',
              borderRadius: 7,
              border: '1px solid rgba(255,255,255,0.28)',
              background: 'rgba(255,255,255,0.08)',
              color: '#fff',
              fontSize: '0.72rem',
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              textDecoration: 'none',
              letterSpacing: '0.03em',
            }}
          >
            PREVIEW
          </Link>
          <Link
            href="/dashboard"
            style={{
              height: 28,
              padding: '0 12px',
              borderRadius: 7,
              border: '1px solid rgba(255,255,255,0.28)',
              background: 'rgba(255,255,255,0.08)',
              color: '#fff',
              fontSize: '0.72rem',
              fontWeight: 500,
              display: 'inline-flex',
              alignItems: 'center',
              textDecoration: 'none',
              letterSpacing: '0.03em',
            }}
          >
            DASHBOARD
          </Link>
          <button
            type="button"
            disabled={busy || biz.status === 'published'}
            onClick={publishStore}
            style={{
              height: 28,
              padding: '0 14px',
              borderRadius: 7,
              border: '1px solid #d4ff5c',
              background: biz.status === 'published' ? '#16a34a' : '#b8ff00',
              color: biz.status === 'published' ? '#fff' : '#052010',
              fontSize: '0.72rem',
              fontWeight: 600,
              cursor: biz.status === 'published' ? 'default' : 'pointer',
              letterSpacing: '0.03em',
            }}
          >
            {biz.status === 'published' ? 'PUBLISHED' : 'PUBLISH'}
          </button>
        </div>
      </div>
      {/* Shopify Horizon-style Top Editor Bar */}
      <div className="wm-editor-topbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <Link href="/dashboard" className="wm-btn wm-btn-sm wm-btn-ghost" title="Back to dashboard" style={{ padding: '0 8px' }}>
            ←
          </Link>
          <button
            type="button"
            className="wm-cta-solid wm-cta-solid-sm"
            onClick={() => setBrandDrawerOpen(true)}
          >
            Brand directions
          </button>
          <button
            type="button"
            className={`wm-btn wm-btn-sm ${activeNode === 'theme' ? 'wm-btn-blue' : ''}`}
            onClick={() => selectSection('theme')}
            style={{ padding: '0 10px' }}
          >
            Brand system
          </button>
          <button
            type="button"
            className="wm-tag"
            style={{ cursor: 'pointer' }}
            onClick={() => setShowBuildBar((v) => !v)}
          >
            {showBuildBar ? 'Hide steps' : 'Steps'}
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
          <span style={{ fontSize: '0.86rem', fontWeight: 500, color: 'var(--wm-obsidian)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 180 }}>
            {biz.brand_name}
          </span>
          <span className="wm-tag wm-tag-ok" style={{ fontSize: '0.68rem' }}>Active</span>
          <span className="wm-meta" style={{ fontSize: '0.76rem' }}>Home page</span>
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
          <ButtonToProgress
            loading={busy}
            loadingLabel="Saving…"
            className={`wm-btn wm-btn-sm ${dirty ? 'wm-btn-blue' : ''}`}
            onClick={saveCurrentChanges}
            label={dirty ? 'Save' : 'Saved'}
          />
          <ButtonRippleMorph href={`/shop/${biz.slug}`} tone="dark" className="wm-btn wm-btn-primary wm-btn-sm">
            <span>Open</span>
            <span className="wm-btn-arrow">↗</span>
          </ButtonRippleMorph>
        </div>
      </div>

      {/* Optional Compact Build Steps Strip */}
      {showBuildBar && (
        <StoreGenerationTimeline
          business={biz}
          products={products}
          job={job}
          onRetry={retryJob}
          busy={busy}
        />
      )}

      {/* 3-Column Shopify Horizon Editor Body */}
      <div className="wm-editor-body" data-inspector={inspectorOpen}>
        {/* Left: Home Page Section Tree (One click edits directly) */}
        <aside className="wm-editor-tree" aria-label="Home page sections">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 8px 6px' }}>
            <span style={{ fontSize: '0.84rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>Home page</span>
            <span className="wm-meta" style={{ fontSize: '0.68rem' }}>Click to edit</span>
          </div>

          <div className="wm-editor-group-title">Header</div>
          <button
            type="button"
            className="wm-editor-node"
            data-active={activeNode === 'announcement'}
            onClick={() => selectSection('announcement')}
          >
            <span>Announcement bar</span>
            <span className="wm-meta" style={{ fontSize: '0.68rem' }}>
              {biz.config_json.showAnnouncement ? 'On' : 'Off'}
            </span>
          </button>
          <button
            type="button"
            className="wm-editor-node"
            data-active={activeNode === 'header'}
            onClick={() => selectSection('header')}
          >
            <span>Header</span>
          </button>

          <div className="wm-editor-group-title">Template</div>
          <button
            type="button"
            className="wm-editor-node"
            data-active={activeNode === 'hero'}
            onClick={() => selectSection('hero')}
          >
            <span>Hero</span>
          </button>
          <button
            type="button"
            className="wm-editor-node"
            data-active={activeNode === 'collection'}
            onClick={() => selectSection('collection')}
          >
            <span>Featured collection</span>
            <span className="wm-meta" style={{ fontSize: '0.68rem' }}>{products.filter((p) => p.active === 1).length}</span>
          </button>
          <button
            type="button"
            className="wm-editor-node"
            data-active={activeNode === 'story'}
            onClick={() => selectSection('story')}
          >
            <span>Story & FAQ</span>
          </button>
          <button
            type="button"
            className="wm-editor-add-btn"
            onClick={() => {
              setBiz({
                ...biz,
                config_json: { ...biz.config_json, showAnnouncement: true },
              });
              setDirty(true);
              selectSection('announcement');
              pushToast('Announcement bar enabled');
            }}
          >
            + Add section
          </button>

          <div className="wm-editor-group-title">Footer</div>
          <button
            type="button"
            className="wm-editor-node"
            data-active={activeNode === 'footer'}
            onClick={() => selectSection('footer')}
          >
            <span>Footer</span>
          </button>
          <button
            type="button"
            className="wm-editor-node"
            data-active={activeNode === 'seo'}
            onClick={() => selectSection('seo')}
          >
            <span>SEO & policies</span>
          </button>

          <div style={{ borderTop: '1px solid #f1f5f9', marginTop: 14, paddingTop: 10 }}>
            <button
              type="button"
              className="wm-editor-node"
              data-active={activeNode === 'theme'}
              onClick={() => selectSection('theme')}
            >
              <span>Theme style & colors</span>
            </button>
          </div>
        </aside>

        {/* Center: Dominant Persistent Live Preview (Click any section directly!) */}
        <div className="wm-studio-canvas">
          <div className="wm-studio-preview-frame" style={{ width: frameWidth }}>
            <SkeletonHandoff loading={previewSwitching}>
              <StorefrontView
                business={biz}
                products={products}
                embedded
                editorMode
                activeSection={(['announcement', 'header', 'hero', 'collection', 'story', 'footer'].includes(activeNode)
                  ? activeNode
                  : undefined) as StoreSectionId | undefined}
                onSelectSection={(sec) => selectSection(sec)}
                onApproveProductPhoto={approveProductPhoto}
              />
            </SkeletonHandoff>
          </div>
        </div>

        {/* Right: Direct One-Click Section Inspector + Quick Command */}
        {inspectorOpen && (
          <aside className="wm-editor-inspector" aria-label="Section editor">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <div>
                <div className="wm-meta" style={{ fontSize: '0.68rem' }}>Editing section</div>
                <div style={{ fontSize: '0.95rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>
                  {NODE_LABELS[activeNode]}
                </div>
              </div>
              <button
                type="button"
                className="wm-btn wm-btn-sm wm-btn-ghost"
                onClick={() => setInspectorOpen(false)}
                aria-label="Close inspector"
                style={{ padding: '0 6px' }}
              >
                ×
              </button>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1 }}>
              {activeNode === 'announcement' && (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.82rem' }}>
                    <span>Show bar</span>
                    <ToggleSquash
                      checked={Boolean(biz.config_json.showAnnouncement)}
                      label="Show announcement bar"
                      onChange={(next) => {
                        setBiz({ ...biz, config_json: { ...biz.config_json, showAnnouncement: next } });
                        setDirty(true);
                      }}
                    />
                  </div>
                  <label>
                    <span className="wm-label">Announcement text</span>
                    <input
                      className="wm-input"
                      value={isDe ? biz.config_json.announcementDe : biz.config_json.announcementEn}
                      onChange={(e) => {
                        setBiz({
                          ...biz,
                          config_json: {
                            ...biz.config_json,
                            ...(isDe ? { announcementDe: e.target.value } : { announcementEn: e.target.value }),
                          },
                        });
                        setDirty(true);
                      }}
                    />
                  </label>
                </>
              )}

              {activeNode === 'header' && (
                <>
                  <label>
                    <span className="wm-label">Brand name</span>
                    <input
                      className="wm-input"
                      value={biz.brand_name}
                      onChange={(e) => {
                        setBiz({ ...biz, brand_name: e.target.value });
                        updateDirectionField('name', e.target.value);
                      }}
                    />
                  </label>
                  <div>
                    <div className="wm-label">Store language</div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                      {(['en', 'de'] as LocaleCode[]).map((loc) => (
                        <button
                          key={loc}
                          type="button"
                          onClick={() => savePatch({ active_locale: loc }, `Language: ${loc.toUpperCase()}`, true)}
                          className={`wm-btn wm-btn-sm ${biz.active_locale === loc ? 'wm-btn-blue' : ''}`}
                        >
                          {loc === 'en' ? 'English' : 'Deutsch'}
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              )}

              {activeNode === 'hero' && (
                <>
                  <label>
                    <span className="wm-label">Headline</span>
                    <input
                      className="wm-input"
                      value={isDe ? activeDir.heroTitleDe : activeDir.heroTitle}
                      onChange={(e) => updateDirectionField(isDe ? 'heroTitleDe' : 'heroTitle', e.target.value)}
                    />
                  </label>
                  <label>
                    <span className="wm-label">Subtitle</span>
                    <textarea
                      className="wm-textarea"
                      rows={3}
                      value={isDe ? activeDir.heroSubtitleDe : activeDir.heroSubtitle}
                      onChange={(e) => updateDirectionField(isDe ? 'heroSubtitleDe' : 'heroSubtitle', e.target.value)}
                    />
                  </label>
                  <label>
                    <span className="wm-label">Button text</span>
                    <input
                      className="wm-input"
                      value={isDe ? activeDir.ctaLabelDe : activeDir.ctaLabel}
                      onChange={(e) => updateDirectionField(isDe ? 'ctaLabelDe' : 'ctaLabel', e.target.value)}
                    />
                  </label>
                  <button
                    type="button"
                    className="wm-btn wm-btn-ghost wm-btn-sm"
                    disabled={busy}
                    onClick={() => void regenerateSectionLook('hero')}
                    style={{ width: '100%', justifyContent: 'center', marginTop: 4 }}
                  >
                    Refresh hero layout
                  </button>
                  <button
                    type="button"
                    className="wm-btn wm-btn-ghost wm-btn-sm"
                    disabled={busy}
                    onClick={() => void regenerateSectionLook('button')}
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Refresh button style
                  </button>
                </>
              )}

              {activeNode === 'collection' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span className="wm-meta">{products.length} products</span>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void regenerateSectionLook('collection')}
                      style={{ border: 0, background: 'none', padding: 0, fontSize: '0.74rem', fontWeight: 500, color: '#15803d', cursor: 'pointer' }}
                    >
                      Refresh layout
                    </button>
                  </div>
                  {products.map((p) => (
                    <div
                      key={p.id}
                      style={{
                        display: 'flex',
                        gap: 8,
                        alignItems: 'center',
                        padding: 7,
                        borderRadius: 9,
                        border: '1px solid var(--wm-line)',
                        opacity: p.active === 1 ? 1 : 0.6,
                      }}
                    >
                      <img src={p.image_url} alt={p.title} referrerPolicy="no-referrer" style={{ width: 38, height: 30, objectFit: 'cover', borderRadius: 5, flexShrink: 0 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.title}</div>
                        <div className="wm-mono wm-meta" style={{ fontSize: '0.68rem' }}>
                          {formatMoney(p.retail_price_cents, biz.currency || 'USD', biz.active_locale)}
                        </div>
                      </div>
                      <ToggleSquash
                        checked={p.active === 1}
                        label={`Show ${p.title}`}
                        onChange={() => toggleProductActive(p)}
                      />
                    </div>
                  ))}
                </div>
              )}

              {activeNode === 'story' && (
                <label>
                  <span className="wm-label">About your store</span>
                  <textarea
                    className="wm-textarea"
                    rows={5}
                    value={isDe ? biz.config_json.aboutDe : biz.config_json.aboutEn}
                    onChange={(e) => {
                      setBiz({
                        ...biz,
                        config_json: {
                          ...biz.config_json,
                          ...(isDe ? { aboutDe: e.target.value } : { aboutEn: e.target.value }),
                        },
                      });
                      setDirty(true);
                    }}
                  />
                </label>
              )}

              {activeNode === 'footer' && (
                <>
                  <label>
                    <span className="wm-label">Delivery window</span>
                    <input
                      className="wm-input"
                      value={biz.identity_json.deliveryWindow}
                      onChange={(e) => {
                        setBiz({ ...biz, identity_json: { ...biz.identity_json, deliveryWindow: e.target.value } });
                        setDirty(true);
                      }}
                    />
                  </label>
                  <label>
                    <span className="wm-label">Support email</span>
                    <input
                      className="wm-input"
                      value={biz.identity_json.email}
                      onChange={(e) => {
                        setBiz({ ...biz, identity_json: { ...biz.identity_json, email: e.target.value } });
                        setDirty(true);
                      }}
                    />
                  </label>
                </>
              )}

              {activeNode === 'seo' && (
                <>
                  <label>
                    <span className="wm-label">Page title</span>
                    <input
                      className="wm-input"
                      value={biz.seo_json.titleEn}
                      onChange={(e) => {
                        setBiz({ ...biz, seo_json: { ...biz.seo_json, titleEn: e.target.value } });
                        setDirty(true);
                      }}
                    />
                  </label>
                  <label>
                    <span className="wm-label">Meta description</span>
                    <textarea
                      className="wm-textarea"
                      rows={3}
                      value={biz.seo_json.descriptionEn}
                      onChange={(e) => {
                        setBiz({ ...biz, seo_json: { ...biz.seo_json, descriptionEn: e.target.value } });
                        setDirty(true);
                      }}
                    />
                  </label>
                </>
              )}

              {activeNode === 'theme' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <button
                    type="button"
                    className="wm-cta-solid wm-cta-solid-sm"
                    onClick={() => setBrandDrawerOpen(true)}
                    style={{ width: '100%', justifyContent: 'center' }}
                  >
                    Explore 100 brand directions
                  </button>

                  <div style={{ fontSize: '0.74rem', color: 'var(--wm-muted)', background: 'var(--wm-surface)', padding: '8px 10px', borderRadius: 9 }}>
                    Active: <strong style={{ color: 'var(--wm-obsidian)', fontWeight: 500 }}>{activeKit.name}</strong> ({activeKit.categoryLabel})
                  </div>

                  {/* Quick 4-tab Brand System Editor */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4, background: '#f4f6f4', padding: 3, borderRadius: 9 }}>
                    {(
                      [
                        ['identity', 'Identity'],
                        ['visual', 'Visual'],
                        ['composition', 'Layout'],
                        ['marketing', 'Voice'],
                      ] as [BrandEditorTab, string][]
                    ).map(([tKey, tLabel]) => (
                      <button
                        key={tKey}
                        type="button"
                        onClick={() => setBrandTab(tKey)}
                        style={{
                          border: 0,
                          borderRadius: 6,
                          padding: '5px 2px',
                          fontSize: '0.7rem',
                          fontWeight: brandTab === tKey ? 600 : 400,
                          background: brandTab === tKey ? '#fff' : 'transparent',
                          color: brandTab === tKey ? '#0a120b' : '#5b695e',
                          cursor: 'pointer',
                        }}
                      >
                        {tLabel}
                      </button>
                    ))}
                  </div>

                  {brandTab === 'identity' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <label>
                        <span className="wm-label">Brand name</span>
                        <input
                          className="wm-input"
                          value={biz.brand_name}
                          onChange={(e) => {
                            setBiz({ ...biz, brand_name: e.target.value });
                            updateDirectionField('name', e.target.value);
                          }}
                        />
                      </label>
                      <label>
                        <span className="wm-label">Logo mark style</span>
                        <select
                          className="wm-select"
                          value={activeKit.logoConcept}
                          onChange={(e) => updateBrandKitField('logoConcept', e.target.value as BrandKitSpec['logoConcept'])}
                        >
                          <option value="wordmark-serif">Serif wordmark</option>
                          <option value="monogram-boxed">Boxed monogram</option>
                          <option value="lowercase-grotesk">Lowercase grotesk</option>
                          <option value="wide-tracked">Wide-tracked uppercase</option>
                          <option value="dot-prefix">Dot signal prefix</option>
                          <option value="split-slash">Split slash mark</option>
                          <option value="bracket-tech">Bracket technical</option>
                          <option value="stamp-seal">Bordered stamp seal</option>
                          <option value="italic-accent">Editorial italic</option>
                          <option value="underline-mark">Accent underline</option>
                        </select>
                      </label>
                      <label>
                        <span className="wm-label">Personality</span>
                        <input
                          className="wm-input"
                          value={activeKit.personality}
                          onChange={(e) => updateBrandKitField('personality', e.target.value)}
                        />
                      </label>
                      <label>
                        <span className="wm-label">Target audience</span>
                        <input
                          className="wm-input"
                          value={activeKit.audience}
                          onChange={(e) => updateBrandKitField('audience', e.target.value)}
                        />
                      </label>
                    </div>
                  )}

                  {brandTab === 'visual' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div>
                        <div className="wm-label">Accent color override</div>
                        <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                          {['#15803D', '#0A0F1C', '#1D4ED8', '#0F766E', '#5A3825', '#C8281E', '#6D28D9', '#B8FF00'].map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() =>
                                savePatch(
                                  {
                                    config_json: {
                                      ...biz.config_json,
                                      customColors: {
                                        accent: hex,
                                        accentInk: hex === '#B8FF00' ? '#071106' : '#FFFFFF',
                                      },
                                    },
                                  },
                                  'Accent updated',
                                )
                              }
                              aria-label={`Set accent ${hex}`}
                              style={{
                                width: 24,
                                height: 24,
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
                      <label>
                        <span className="wm-label">Card style</span>
                        <select
                          className="wm-select"
                          value={activeKit.cardStyle}
                          onChange={(e) => updateBrandKitField('cardStyle', e.target.value as BrandKitSpec['cardStyle'])}
                        >
                          <option value="hairline">Hairline border</option>
                          <option value="borderless">Borderless clean</option>
                          <option value="elevated-soft">Soft elevation</option>
                          <option value="tinted-panel">Tinted surface</option>
                          <option value="sharp-frame">Sharp brutalist frame</option>
                          <option value="editorial-caption">Editorial caption</option>
                        </select>
                      </label>
                      <label>
                        <span className="wm-label">Button style</span>
                        <select
                          className="wm-select"
                          value={activeKit.buttonStyle}
                          onChange={(e) => updateBrandKitField('buttonStyle', e.target.value as BrandKitSpec['buttonStyle'])}
                        >
                          <option value="solid-pill">Solid pill</option>
                          <option value="solid-sharp">Solid sharp</option>
                          <option value="outline-crisp">Crisp outline</option>
                          <option value="soft-tonal">Soft tonal</option>
                          <option value="underline-arrow">Editorial underline</option>
                        </select>
                      </label>
                      <label>
                        <span className="wm-label">Background surface</span>
                        <select
                          className="wm-select"
                          value={activeKit.bgTreatment}
                          onChange={(e) => updateBrandKitField('bgTreatment', e.target.value as BrandKitSpec['bgTreatment'])}
                        >
                          <option value="solid">Clean solid</option>
                          <option value="warm-paper">Warm paper</option>
                          <option value="subtle-grid">Subtle technical grid</option>
                          <option value="radial-tint">Soft radial tint</option>
                          <option value="grain-dark">Dark atmospheric</option>
                          <option value="split-tone">Split tone block</option>
                        </select>
                      </label>
                      <label>
                        <span className="wm-label">Image direction</span>
                        <input
                          className="wm-input"
                          value={activeKit.photoDirection}
                          onChange={(e) => updateBrandKitField('photoDirection', e.target.value)}
                        />
                      </label>
                    </div>
                  )}

                  {brandTab === 'composition' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <label>
                        <span className="wm-label">Header navigation</span>
                        <select
                          className="wm-select"
                          value={activeKit.navStyle}
                          onChange={(e) => updateBrandKitField('navStyle', e.target.value as BrandKitSpec['navStyle'])}
                        >
                          <option value="clean-row">Clean row</option>
                          <option value="centered-brand">Centered brand mark</option>
                          <option value="minimal-split">Minimal split</option>
                          <option value="bordered-bar">Bordered bar</option>
                          <option value="utility-strip">Compact utility strip</option>
                        </select>
                      </label>
                      <label>
                        <span className="wm-label">Hero composition</span>
                        <select
                          className="wm-select"
                          value={activeKit.heroLayout}
                          onChange={(e) => updateBrandKitField('heroLayout', e.target.value as BrandKitSpec['heroLayout'])}
                        >
                          <option value="split">Split copy + hero photo</option>
                          <option value="centered">Centered minimal</option>
                          <option value="editorial-asymmetric">Editorial asymmetric</option>
                          <option value="full-bleed">Full-bleed overlay</option>
                          <option value="grid-mosaic">Product mosaic</option>
                          <option value="spec-column">Technical spec column</option>
                          <option value="magazine">Magazine cover</option>
                        </select>
                      </label>
                      <label>
                        <span className="wm-label">Product listing layout</span>
                        <select
                          className="wm-select"
                          value={activeKit.gridStyle}
                          onChange={(e) => updateBrandKitField('gridStyle', e.target.value as BrandKitSpec['gridStyle'])}
                        >
                          <option value="airy-3col">Airy 3-column grid</option>
                          <option value="editorial-2col">Editorial 2-column</option>
                          <option value="compact-4col">Compact 4-column</option>
                          <option value="featured-lead">Featured grid</option>
                          <option value="spec-list">Horizontal spec list</option>
                        </select>
                      </label>
                      <div>
                        <div className="wm-label">Saved slot presets (3)</div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                          {(['premium', 'playful', 'minimal'] as BrandDirectionKey[]).map((key) => (
                            <button
                              key={key}
                              type="button"
                              disabled={busy}
                              onClick={() => savePatch({ active_direction: key }, `Switched slot: ${key}`, true)}
                              className={`wm-btn wm-btn-sm ${biz.active_direction === key ? 'wm-btn-blue' : ''}`}
                              style={{ padding: '0 4px', fontSize: '0.68rem', overflow: 'hidden', textOverflow: 'ellipsis' }}
                            >
                              {biz.directions_json[key]?.label || key}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {brandTab === 'marketing' && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <label>
                        <span className="wm-label">Tone of voice</span>
                        <input
                          className="wm-input"
                          value={activeKit.marketingTone}
                          onChange={(e) => updateBrandKitField('marketingTone', e.target.value)}
                        />
                      </label>
                      <label>
                        <span className="wm-label">Social card direction</span>
                        <input
                          className="wm-input"
                          value={activeKit.socialStyle}
                          onChange={(e) => updateBrandKitField('socialStyle', e.target.value)}
                        />
                      </label>
                      <label>
                        <span className="wm-label">Promo & offer style</span>
                        <input
                          className="wm-input"
                          value={activeKit.promoStyle}
                          onChange={(e) => updateBrandKitField('promoStyle', e.target.value)}
                        />
                      </label>
                      <label>
                        <span className="wm-label">Email style</span>
                        <input
                          className="wm-input"
                          value={activeKit.emailStyle}
                          onChange={(e) => updateBrandKitField('emailStyle', e.target.value)}
                        />
                      </label>
                      <label>
                        <span className="wm-label">Packaging direction</span>
                        <textarea
                          className="wm-textarea"
                          rows={2}
                          value={activeKit.packagingDirection}
                          onChange={(e) => updateBrandKitField('packagingDirection', e.target.value)}
                        />
                      </label>
                    </div>
                  )}

                  <div style={{ border: '1px solid var(--wm-line)', borderRadius: 10, padding: 10, background: 'var(--wm-surface)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span className="wm-meta" style={{ fontSize: '0.72rem' }}>Visual distinctiveness</span>
                      <span className="wm-mono" style={{ fontSize: '0.76rem', color: 'var(--wm-blue)' }}>{originality.overallScore}/100</span>
                    </div>
                    <div style={{ height: 5, background: '#e5e7eb', borderRadius: 99, overflow: 'hidden' }}>
                      <div style={{ width: `${originality.overallScore}%`, height: '100%', background: 'var(--wm-blue)', borderRadius: 99 }} />
                    </div>
                  </div>
                </div>
              )}

              <ButtonToProgress
                loading={busy}
                loadingLabel="Saving…"
                className="wm-btn wm-btn-blue wm-btn-sm"
                onClick={saveCurrentChanges}
                label="Save section"
                style={{ marginTop: 4 }}
              />
            </div>

            {/* Bottom Quick Command Box (like Shopify Sidekick) */}
            <form onSubmit={runCommand} style={{ borderTop: '1px solid var(--wm-line)', paddingTop: 12, marginTop: 14, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div className="wm-elastic-wrap" data-focused={cmdFocused} data-typing={command.length > 0}>
                <input
                  className="wm-input"
                  placeholder="Describe any edit…"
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
                className="wm-btn wm-btn-sm"
                label="Apply edit"
              />
            </form>
          </aside>
        )}
      </div>

      <BrandPrototypeDrawer
        open={brandDrawerOpen}
        onClose={() => setBrandDrawerOpen(false)}
        business={biz}
        products={products}
        onApplied={(updated, summary) => {
          setBiz(updated);
          setDirty(false);
          setPreviewSwitching(true);
          window.setTimeout(() => setPreviewSwitching(false), 260);
          pushToast(summary);
        }}
      />

      <ToastStack items={toasts} />
    </div>
  );
}
