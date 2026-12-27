'use client';

import { useState } from 'react';
import Link from 'next/link';
import type {
  BrandDirectionKey,
  CommerceBusiness,
  CommerceProduct,
  GenerationJob,
  LocaleCode,
} from '@/lib/commerce/types.ts';
import { StorefrontView } from './StorefrontView.tsx';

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
  const [products] = useState<CommerceProduct[]>(initialProducts);
  const [job, setJob] = useState<GenerationJob | null>(initialJob);
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [command, setCommand] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [showSteps, setShowSteps] = useState(initialJob?.status === 'failed');

  async function savePatch(patch: Record<string, unknown>, label = 'Saved changes') {
    setBusy(true);
    setFeedback('');
    try {
      const res = await fetch(`/api/commerce/businesses/${biz.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok && data.business) {
        setBiz(data.business);
        setFeedback(data.summary || label);
      } else {
        setFeedback(data.error || 'Could not save changes.');
      }
    } catch {
      setFeedback('Network error.');
    } finally {
      setBusy(false);
    }
  }

  async function runCommand(e: React.FormEvent) {
    e.preventDefault();
    if (!command.trim()) return;
    await savePatch({ action: 'command', command: command.trim() });
    setCommand('');
  }

  async function handleUndo() {
    await savePatch({ action: 'undo' }, 'Reverted to previous version');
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
        setBiz((prev) => ({ ...prev, status: prev.status === 'generating' ? 'draft' : prev.status }));
        setFeedback('Resumed & completed all 12 steps.');
      }
    } finally {
      setBusy(false);
    }
  }

  const activeDir = biz.directions_json[biz.active_direction] || biz.directions_json.minimal;
  const frameWidth = viewport === 'mobile' ? 390 : viewport === 'tablet' ? 780 : '100%';

  return (
    <div style={{ background: '#f8fafc', minHeight: 'calc(100vh - 64px)' }}>
      {/* Top Toolbar */}
      <div style={{ background: '#fff', borderBottom: '1px solid var(--wm-line)', padding: '12px clamp(16px, 3vw, 28px)' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/dashboard" className="wm-btn wm-btn-sm wm-btn-ghost">← Dashboard</Link>
            <strong style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.2rem', color: 'var(--wm-navy)' }}>
              {biz.brand_name}
            </strong>
            <span className={`wm-tag ${biz.ai_provider === 'gemini' ? 'wm-tag-ok' : 'wm-tag-warn'}`}>
              {biz.ai_provider === 'gemini' ? 'Gemini AI' : 'Demo generator'}
            </span>
            <button type="button" className="wm-tag" style={{ cursor: 'pointer' }} onClick={() => setShowSteps((v) => !v)}>
              {job ? `${job.current_step}/${job.total_steps} steps` : 'Build log'}
            </button>
          </div>

          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {(['desktop', 'tablet', 'mobile'] as const).map((v) => (
              <button
                key={v}
                type="button"
                className={`wm-btn wm-btn-sm ${viewport === v ? 'wm-btn-blue' : ''}`}
                onClick={() => setViewport(v)}
                style={{ textTransform: 'capitalize' }}
              >
                {v}
              </button>
            ))}
            <button
              type="button"
              className="wm-btn wm-btn-sm"
              disabled={busy || biz.version_history_json.length < 2}
              onClick={handleUndo}
            >
              Undo
            </button>
            <Link href={`/s/${biz.slug}`} target="_blank" className="wm-btn wm-btn-primary wm-btn-sm">
              <span>Open storefront</span>
              <span className="wm-btn-arrow">→</span>
            </Link>
          </div>
        </div>
      </div>

      {/* 12-Step Resumable Progress Panel */}
      {showSteps && job && (
        <div style={{ background: '#fff', borderBottom: '1px solid var(--wm-line)', padding: '16px clamp(16px, 3vw, 28px)' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div style={{ fontSize: '0.88rem', fontWeight: 600, color: 'var(--wm-navy)' }}>
              12-Step Generation Job · Status: {job.status}
            </div>
            {job.status === 'failed' && (
              <button type="button" className="wm-btn wm-btn-sm wm-btn-blue" onClick={retryJob} disabled={busy}>
                Retry from failed step
              </button>
            )}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 8 }}>
            {job.steps_json.map((s) => (
              <div
                key={s.key}
                style={{
                  padding: '8px 10px',
                  borderRadius: 10,
                  border: '1px solid var(--wm-line)',
                  background: s.status === 'failed' ? '#fff1f2' : s.status === 'done' ? '#f8fafc' : '#fff',
                  fontSize: '0.78rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 600 }}>
                  <span>{s.index}. {s.label}</span>
                  <span style={{ color: s.status === 'failed' ? 'var(--wm-bad)' : 'var(--wm-blue)' }}>
                    {s.status === 'done' ? '✓' : s.status}
                  </span>
                </div>
                {s.detail && <div style={{ color: 'var(--wm-muted)', marginTop: 2 }}>{s.detail}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main Studio Workspace */}
      <div style={{ display: 'grid', gridTemplateColumns: '320px minmax(0, 1fr)', gap: 0, minHeight: 'calc(100vh - 124px)' }}>
        {/* Left Inspector */}
        <aside style={{ background: '#fff', borderRight: '1px solid var(--wm-line)', padding: 20, display: 'flex', flexDirection: 'column', gap: 22 }}>
          {/* Plain-English AI Command Bar */}
          <form onSubmit={runCommand}>
            <label className="wm-label" htmlFor="ai-cmd">Edit by command</label>
            <input
              id="ai-cmd"
              className="wm-input"
              placeholder='e.g. "switch to premium" or "german"'
              value={command}
              onChange={(e) => setCommand(e.target.value)}
            />
            <button type="submit" disabled={busy} className="wm-btn wm-btn-blue wm-btn-sm" style={{ width: '100%', marginTop: 8 }}>
              Apply command
            </button>
          </form>

          {feedback && (
            <div style={{ fontSize: '0.82rem', color: 'var(--wm-blue)', background: 'var(--wm-soft)', border: '1px solid #bfdbfe', borderRadius: 10, padding: '8px 10px' }}>
              {feedback}
            </div>
          )}

          {/* Brand Directions */}
          <div>
            <div className="wm-label">Brand direction</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
              {(['premium', 'playful', 'minimal'] as BrandDirectionKey[]).map((key) => (
                <button
                  key={key}
                  type="button"
                  disabled={busy}
                  onClick={() => savePatch({ active_direction: key }, `Switched to ${key}`)}
                  className={`wm-btn wm-btn-sm ${biz.active_direction === key ? 'wm-btn-blue' : ''}`}
                  style={{ textTransform: 'capitalize', padding: '0 6px', fontSize: '0.78rem' }}
                >
                  {key}
                </button>
              ))}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--wm-muted)', marginTop: 8, lineHeight: 1.45 }}>
              {activeDir.audience}
            </div>
          </div>

          {/* Language Switcher */}
          <div>
            <div className="wm-label">Store language (DE / EN)</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {(['en', 'de'] as LocaleCode[]).map((loc) => (
                <button
                  key={loc}
                  type="button"
                  disabled={busy}
                  onClick={() => savePatch({ active_locale: loc }, `Language: ${loc.toUpperCase()}`)}
                  className={`wm-btn wm-btn-sm ${biz.active_locale === loc ? 'wm-btn-blue' : ''}`}
                >
                  {loc === 'en' ? 'English (EN)' : 'Deutsch (DE)'}
                </button>
              ))}
            </div>
          </div>

          {/* Direct Brand & Hero Copy Edit */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div>
              <label className="wm-label">Brand name</label>
              <input
                className="wm-input"
                value={biz.brand_name}
                onChange={(e) => setBiz({ ...biz, brand_name: e.target.value })}
              />
            </div>
            <div>
              <label className="wm-label">Hero headline ({biz.active_locale.toUpperCase()})</label>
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
            </div>
            <div>
              <label className="wm-label">Accent color</label>
              <div style={{ display: 'flex', gap: 8 }}>
                {['#0B1F3A', '#1D4ED8', '#0F766E', '#334155'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      savePatch(
                        { config_json: { ...biz.config_json, customColors: { accent: hex, accentInk: '#FFFFFF' } } },
                        `Accent color updated`,
                      )
                    }
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 8,
                      background: hex,
                      border: '2px solid #fff',
                      boxShadow: '0 0 0 1px #cbd5e1',
                      cursor: 'pointer',
                    }}
                    aria-label={`Set accent ${hex}`}
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              className="wm-btn wm-btn-primary wm-btn-sm"
              style={{ justifyContent: 'space-between', marginTop: 4 }}
              disabled={busy}
              onClick={() => savePatch({ brand_name: biz.brand_name, directions_json: biz.directions_json })}
            >
              <span>Save copy edits</span>
              <span className="wm-btn-arrow">→</span>
            </button>
          </div>

          {/* Preliminary Domain Note */}
          <div style={{ fontSize: '0.75rem', color: 'var(--wm-muted)', borderTop: '1px solid var(--wm-line)', paddingTop: 14, lineHeight: 1.45 }}>
            {biz.config_json.domainCheckNote}
          </div>
        </aside>

        {/* Live Storefront Preview Frame */}
        <div style={{ padding: 20, display: 'flex', justifyContent: 'center', alignItems: 'flex-start', overflowX: 'auto' }}>
          <div
            style={{
              width: frameWidth,
              maxWidth: '100%',
              borderRadius: 16,
              overflow: 'hidden',
              border: '1px solid #cbd5e1',
              background: '#fff',
              boxShadow: '0 24px 60px -32px rgba(11,31,58,0.28)',
              transition: 'width 200ms ease',
            }}
          >
            <StorefrontView business={biz} products={products} embedded />
          </div>
        </div>
      </div>
    </div>
  );
}
