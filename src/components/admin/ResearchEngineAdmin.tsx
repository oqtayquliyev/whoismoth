'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Activity,
  ArrowLeft,
  Clock,
  Database,
  Globe,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Tag,
} from 'lucide-react';
import type { ResearchRunRecord, ResearchSourceState } from '@/lib/commerce/researchEngine.ts';

function statusBadge(label: ResearchSourceState['statusLabel']) {
  if (label === 'Configured') return { bg: 'rgba(21,128,61,0.12)', color: '#166534', border: 'rgba(21,128,61,0.28)' };
  if (label === 'Ready (public/manual)') return { bg: 'rgba(5,150,105,0.1)', color: '#065f46', border: 'rgba(5,150,105,0.24)' };
  if (label === 'Disabled') return { bg: 'rgba(185,28,28,0.1)', color: '#991b1b', border: 'rgba(185,28,28,0.24)' };
  return { bg: '#f1f5f1', color: '#475569', border: '#dbe4db' };
}

function taskStateColor(state: string) {
  if (state === 'completed') return '#15803d';
  if (state === 'partially_completed' || state === 'requires_approval') return '#b45309';
  if (state === 'failed' || state === 'retry_available') return '#b91c1c';
  return '#64748b';
}

export function ResearchEngineAdmin({
  initialSources,
  initialRuns,
}: {
  initialSources: ResearchSourceState[];
  initialRuns: ResearchRunRecord[];
}) {
  const [sources, setSources] = useState(initialSources);
  const [runs, setRuns] = useState(initialRuns);
  const [tab, setTab] = useState<'product' | 'market' | 'runs' | 'trigger'>('product');
  const [q, setQ] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [runPrompt, setRunPrompt] = useState('Minimal travel accessories for EU commuters');
  const [runCategory, setRunCategory] = useState('Travel accessories');
  const [runCountry, setRunCountry] = useState('DE');
  const [running, setRunning] = useState(false);
  const [selectedRunId, setSelectedRunId] = useState(initialRuns[0]?.id || '');
  const [toast, setToast] = useState<string | null>(null);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast((p) => (p === msg ? null : p)), 4000);
  }

  const productSources = useMemo(() => sources.filter((s) => s.domain === 'product_discovery'), [sources]);
  const marketSources = useMemo(() => sources.filter((s) => s.domain === 'market_research'), [sources]);
  const configuredCount = useMemo(() => sources.filter((s) => s.statusLabel === 'Configured').length, [sources]);
  const readyCount = useMemo(() => sources.filter((s) => s.statusLabel === 'Ready (public/manual)').length, [sources]);

  const activeList = useMemo(() => {
    const base = tab === 'market' ? marketSources : productSources;
    if (!q.trim()) return base;
    const qq = q.trim().toLowerCase();
    return base.filter(
      (s) =>
        s.name.toLowerCase().includes(qq) ||
        s.group.toLowerCase().includes(qq) ||
        s.envLabel.toLowerCase().includes(qq) ||
        s.regionScope.toLowerCase().includes(qq),
    );
  }, [tab, productSources, marketSources, q]);

  const selectedRun = useMemo(() => runs.find((r) => r.id === selectedRunId) || runs[0] || null, [runs, selectedRunId]);

  async function patchSource(sourceId: string, patch: { enabled?: boolean; priority?: number; rateLimitPerMin?: number }) {
    setSavingId(sourceId);
    try {
      const res = await fetch('/api/admin/research/sources', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sourceId, ...patch }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Could not update source.');
        return;
      }
      setSources((prev) => prev.map((s) => (s.id === sourceId ? data.source : s)));
      notify(`Updated ${data.source.name}.`);
    } catch {
      notify('Network error updating source.');
    } finally {
      setSavingId(null);
    }
  }

  async function triggerManualRun(triggerType: 'manual_admin' | 'retry' = 'manual_admin') {
    setRunning(true);
    try {
      const res = await fetch('/api/admin/research/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: runPrompt,
          category: runCategory,
          targetCountry: runCountry,
          triggerType,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Research run failed.');
        return;
      }
      setRuns((prev) => [data.run, ...prev]);
      setSelectedRunId(data.run.id);
      setTab('runs');
      notify(`Research run completed (${data.run.activatedSources.length} sources scoped).`);
    } catch {
      notify('Network error starting research run.');
    } finally {
      setRunning(false);
    }
  }

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '250px minmax(0, 1fr)', minHeight: 'calc(100vh - 68px)', background: '#f5f7f5' }} className="wm-admin-shell">
      {/* Dark Obsidian Forest Sidebar (Screenshot 4 style) */}
      <aside style={{ background: '#050805', color: '#e6eee6', padding: '20px 14px', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <Link href="/admin" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'rgba(230,238,230,0.68)', fontSize: '0.78rem', textDecoration: 'none', padding: '0 8px' }}>
            <ArrowLeft size={14} />
            <span>Back to Admin</span>
          </Link>
          <div style={{ padding: '4px 8px' }}>
            <div style={{ fontSize: '0.68rem', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#b8ff00' }}>Internal System</div>
            <div style={{ fontSize: '1.08rem', fontWeight: 500, color: '#fff', marginTop: 2 }}>Research Engine</div>
          </div>
        </div>

        <div style={{ position: 'relative' }}>
          <Search size={14} color="rgba(255,255,255,0.45)" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }} />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Filter sources…"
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

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <div style={{ fontSize: '0.65rem', letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(230,238,230,0.48)', padding: '6px 10px 4px' }}>
            Sources
          </div>
          {[
            { key: 'product' as const, label: 'Product Fetchers', count: productSources.length, Icon: Database },
            { key: 'market' as const, label: 'Market Research', count: marketSources.length, Icon: Globe },
            { key: 'runs' as const, label: 'Generation Logs', count: runs.length, Icon: Activity },
            { key: 'trigger' as const, label: 'Run Manual Task', count: 0, Icon: Play },
          ].map(({ key, label, count, Icon }) => {
            const active = tab === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  padding: '9px 10px',
                  borderRadius: 9,
                  border: 0,
                  cursor: 'pointer',
                  fontSize: '0.82rem',
                  fontWeight: active ? 500 : 400,
                  background: active ? 'rgba(184,255,0,0.14)' : 'transparent',
                  color: active ? '#b8ff00' : 'rgba(230,238,230,0.8)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 9 }}>
                  <Icon size={15} strokeWidth={1.6} />
                  <span>{label}</span>
                </span>
                {count > 0 && <span style={{ fontSize: '0.72rem', opacity: 0.7 }}>{count}</span>}
              </button>
            );
          })}
        </nav>

        <div style={{ marginTop: 'auto', padding: 12, borderRadius: 11, background: 'rgba(255,255,255,0.05)', fontSize: '0.72rem', color: 'rgba(230,238,230,0.72)', lineHeight: 1.45 }}>
          <div style={{ color: '#b8ff00', fontWeight: 500, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 5 }}>
            <ShieldCheck size={13} />
            Hidden from public users
          </div>
          Research fetchers never run while browsing. They activate only on store generation or explicit admin runs.
        </div>
      </aside>

      {/* Main White Workspace */}
      <main style={{ padding: '28px clamp(18px, 3.2vw, 38px) 64px', minWidth: 0 }}>
        {toast && (
          <div style={{ position: 'fixed', right: 24, bottom: 24, zIndex: 70, background: '#052e16', color: '#fff', padding: '11px 16px', borderRadius: 10, fontSize: '0.82rem', boxShadow: '0 12px 30px rgba(0,0,0,0.2)' }}>
            {toast}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12, marginBottom: 22 }}>
          {[
            ['Total adapters', sources.length],
            ['Product fetchers', productSources.length],
            ['Market research', marketSources.length],
            ['Live APIs configured', configuredCount],
            ['Public / manual ready', readyCount],
            ['Logged runs', runs.length],
          ].map(([label, val]) => (
            <div key={String(label)} className="wm-card" style={{ padding: '14px 16px' }}>
              <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{label}</div>
              <div className="wm-mono" style={{ fontSize: '1.45rem', fontWeight: 500, color: '#050805', marginTop: 3 }}>{val}</div>
            </div>
          ))}
        </div>

        {(tab === 'product' || tab === 'market') && (
          <section className="wm-card" style={{ padding: 0, overflow: 'hidden' }}>
            <div style={{ padding: '16px 20px', borderBottom: '1px solid #e6ece6', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h1 style={{ fontSize: '1.08rem', fontWeight: 500, margin: 0, color: '#050805' }}>
                  {tab === 'product' ? 'Product Discovery Fetchers (20)' : 'Market Research Fetchers (16)'}
                </h1>
                <p style={{ fontSize: '0.76rem', color: '#64748b', margin: '3px 0 0' }}>
                  Configure priorities, rate limits, and enabled state. API keys stay strictly on the server.
                </p>
              </div>
              <span className="wm-mono" style={{ fontSize: '0.76rem', color: '#475569' }}>Showing {activeList.length} adapters</span>
            </div>

            <div className="wm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
              <table className="wm-table">
                <thead>
                  <tr>
                    <th><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Database size={12} /> Source</span></th>
                    <th><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Tag size={12} /> Access</span></th>
                    <th><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Globe size={12} /> Scope</span></th>
                    <th>Status</th>
                    <th><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Sliders size={12} /> Priority</span></th>
                    <th><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Clock size={12} /> Rate/m</span></th>
                    <th>Env var</th>
                    <th>Enabled</th>
                  </tr>
                </thead>
                <tbody>
                  {activeList.map((s) => {
                    const badge = statusBadge(s.statusLabel);
                    return (
                      <tr key={s.id}>
                        <td>
                          <div style={{ fontWeight: 500, color: '#050805' }}>{s.name}</div>
                          <div style={{ fontSize: '0.71rem', color: '#64748b' }}>{s.group} · {s.imagePolicy}</div>
                        </td>
                        <td style={{ fontSize: '0.76rem', color: '#475569' }}>{s.accessMethod.replace(/_/g, ' ')}</td>
                        <td style={{ fontSize: '0.76rem', color: '#475569' }}>{s.regionScope}</td>
                        <td>
                          <span style={{ fontSize: '0.7rem', padding: '3px 8px', borderRadius: 999, background: badge.bg, color: badge.color, border: `1px solid ${badge.border}`, whiteSpace: 'nowrap' }}>
                            {s.statusLabel}
                          </span>
                        </td>
                        <td>
                          <input
                            type="number"
                            min={1}
                            max={100}
                            defaultValue={s.priority}
                            onBlur={(e) => {
                              const v = Number(e.target.value);
                              if (v !== s.priority && v >= 1 && v <= 100) void patchSource(s.id, { priority: v });
                            }}
                            style={{ width: 58, padding: '4px 6px', borderRadius: 6, border: '1px solid #dbe4db', fontSize: '0.76rem' }}
                          />
                        </td>
                        <td>
                          <input
                            type="number"
                            min={1}
                            max={600}
                            defaultValue={s.rateLimitPerMin}
                            onBlur={(e) => {
                              const v = Number(e.target.value);
                              if (v !== s.rateLimitPerMin && v >= 1 && v <= 600) void patchSource(s.id, { rateLimitPerMin: v });
                            }}
                            style={{ width: 58, padding: '4px 6px', borderRadius: 6, border: '1px solid #dbe4db', fontSize: '0.76rem' }}
                          />
                        </td>
                        <td className="wm-mono" style={{ fontSize: '0.7rem', color: '#475569' }}>{s.envLabel}</td>
                        <td>
                          <button
                            type="button"
                            disabled={savingId === s.id}
                            onClick={() => void patchSource(s.id, { enabled: !s.enabled })}
                            style={{
                              padding: '5px 10px',
                              borderRadius: 999,
                              border: '1px solid',
                              borderColor: s.enabled ? '#15803d' : '#cbd5e1',
                              background: s.enabled ? '#15803d' : '#fff',
                              color: s.enabled ? '#fff' : '#475569',
                              fontSize: '0.72rem',
                              cursor: 'pointer',
                            }}
                          >
                            {s.enabled ? 'On' : 'Off'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'runs' && (
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1.15fr) minmax(300px, 0.85fr)', gap: 16 }} className="wm-runs-split">
            <section className="wm-card" style={{ padding: 0, overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid #e6ece6', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h1 style={{ fontSize: '1.05rem', fontWeight: 500, margin: 0 }}>Generation &amp; Research Logs</h1>
                <button type="button" className="wm-btn wm-btn-ghost wm-btn-sm" onClick={() => setTab('trigger')}>
                  <Play size={13} />
                  <span>New test run</span>
                </button>
              </div>
              {runs.length === 0 ? (
                <div style={{ padding: '40px 20px', textAlign: 'center', color: '#64748b', fontSize: '0.84rem' }}>
                  No research runs logged yet. Generate a store or run a manual admin task.
                </div>
              ) : (
                <div className="wm-table-wrap" style={{ border: 0 }}>
                  <table className="wm-table">
                    <thead>
                      <tr>
                        <th>Run / Idea</th>
                        <th>Market</th>
                        <th>Status</th>
                        <th>Products</th>
                        <th>Errors</th>
                        <th>Duration</th>
                      </tr>
                    </thead>
                    <tbody>
                      {runs.map((r) => (
                        <tr
                          key={r.id}
                          onClick={() => setSelectedRunId(r.id)}
                          style={{ cursor: 'pointer', background: selectedRun?.id === r.id ? 'rgba(21,128,61,0.06)' : undefined }}
                        >
                          <td>
                            <div style={{ fontWeight: 500, fontSize: '0.82rem' }}>{r.prompt || r.category}</div>
                            <div className="wm-mono" style={{ fontSize: '0.68rem', color: '#64748b' }}>
                              {r.id} · {r.triggerType}
                            </div>
                          </td>
                          <td>{r.targetCountry}</td>
                          <td>
                            <span style={{ fontSize: '0.7rem', color: taskStateColor(r.status), fontWeight: 500 }}>
                              {r.status.replace(/_/g, ' ')}
                            </span>
                          </td>
                          <td className="wm-mono">{r.productsFound} / {r.imagesRetrieved} img</td>
                          <td className="wm-mono" style={{ color: r.failedRequests > 0 ? '#b91c1c' : '#64748b' }}>{r.failedRequests}</td>
                          <td className="wm-mono">{r.durationMs}ms</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="wm-card" style={{ padding: 18 }}>
              {!selectedRun ? (
                <div style={{ color: '#64748b', fontSize: '0.84rem' }}>Select a research run to inspect its 15 workflow tasks.</div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '0.72rem', color: '#15803d', fontWeight: 500 }}>{selectedRun.id}</div>
                      <h2 style={{ fontSize: '0.96rem', fontWeight: 500, margin: '2px 0 0' }}>{selectedRun.prompt}</h2>
                    </div>
                    <button
                      type="button"
                      className="wm-btn wm-btn-ghost wm-btn-sm"
                      disabled={running}
                      onClick={() => {
                        setRunPrompt(selectedRun.prompt);
                        setRunCategory(selectedRun.category);
                        setRunCountry(selectedRun.targetCountry);
                        void triggerManualRun('retry');
                      }}
                    >
                      <RefreshCw size={12} />
                      <span>Retry</span>
                    </button>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: '0.75rem', background: '#f6f9f6', padding: 10, borderRadius: 9 }}>
                    <div><span style={{ color: '#64748b' }}>Sources scoped:</span> <strong>{selectedRun.activatedSources.length}</strong></div>
                    <div><span style={{ color: '#64748b' }}>Est. API cost:</span> <strong>€{(selectedRun.estApiCostCents / 100).toFixed(2)}</strong></div>
                    <div><span style={{ color: '#64748b' }}>Images tracked:</span> <strong>{selectedRun.imagesRetrieved}</strong></div>
                    <div><span style={{ color: '#64748b' }}>Imported:</span> <strong>{selectedRun.productsImported}</strong></div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, maxHeight: 420, overflowY: 'auto' }}>
                    {selectedRun.tasks.map((t) => (
                      <div key={t.key} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, padding: '8px 10px', borderRadius: 8, background: '#fafcfa', border: '1px solid #e6ece6' }}>
                        <div>
                          <div style={{ fontSize: '0.78rem', fontWeight: 500, color: '#050805' }}>
                            {String(t.index).padStart(2, '0')} · {t.label}
                          </div>
                          <div style={{ fontSize: '0.71rem', color: '#64748b', marginTop: 1 }}>{t.detail}</div>
                        </div>
                        <span style={{ fontSize: '0.67rem', fontWeight: 500, color: taskStateColor(t.state), whiteSpace: 'nowrap' }}>
                          {t.state.replace(/_/g, ' ')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        {tab === 'trigger' && (
          <section className="wm-card" style={{ maxWidth: 580, padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <Sparkles size={16} color="#15803d" />
              <h1 style={{ fontSize: '1.1rem', fontWeight: 500, margin: 0 }}>Start Manual Research Task</h1>
            </div>
            <p style={{ fontSize: '0.82rem', color: '#64748b', margin: '0 0 18px' }}>
              Runs the relevance-filtered 15-step workflow using only enabled sources and configured server credentials.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.78rem', color: '#334155' }}>
                <span>Business idea / prompt</span>
                <input className="wm-input" value={runPrompt} onChange={(e) => setRunPrompt(e.target.value)} />
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px', gap: 10 }}>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.78rem', color: '#334155' }}>
                  <span>Category</span>
                  <input className="wm-input" value={runCategory} onChange={(e) => setRunCategory(e.target.value)} />
                </label>
                <label style={{ display: 'flex', flexDirection: 'column', gap: 5, fontSize: '0.78rem', color: '#334155' }}>
                  <span>Country</span>
                  <input className="wm-input" maxLength={4} value={runCountry} onChange={(e) => setRunCountry(e.target.value.toUpperCase())} />
                </label>
              </div>
              <button type="button" className="wm-btn wm-btn-luminous" disabled={running} onClick={() => void triggerManualRun('manual_admin')}>
                {running ? 'Running workflow…' : 'Run 15-step research workflow'}
              </button>
            </div>
          </section>
        )}
      </main>

      <style>{`
        @media (max-width: 960px) {
          .wm-admin-shell, .wm-runs-split { grid-template-columns: 1fr !important; }
        }
      `}</style>
    </div>
  );
}
