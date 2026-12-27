'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import type {
  CommerceBusiness,
  CommerceOrder,
  CommerceProduct,
  FulfilmentStatus,
} from '@/lib/commerce/types.ts';
import { MAX_PRODUCTS_V1, PLANS, calcUnitEconomics, formatMoney } from '@/lib/commerce/types.ts';
import type { ReadinessReport } from '@/lib/commerce/readiness.ts';
import {
  CounterRoll,
  CursorSpotlight,
  HoldToConfirm,
  SearchExpansion,
  ToastStack,
} from '@/components/motion/MotionPrimitives.tsx';

type TabKey =
  | 'overview'
  | 'products'
  | 'orders'
  | 'marketing'
  | 'seo'
  | 'readiness'
  | 'billing'
  | 'settings';

interface MarketingAsset {
  id: string;
  kind: string;
  title: string;
  locale: string;
  content: string;
  status: string;
  created_at: string;
}

interface BillingInfo {
  plan: string;
  status: string;
  storeLimit: number;
  aiBudgetMonthly: number;
  aiUsedMonthly: number;
  canPublish: boolean;
  whopConfigured: boolean;
  checkoutUrls: Record<'starter' | 'growth' | 'agency', string>;
}

export function SellerDashboard({
  initialBusinesses,
  initialBilling,
  isSignedIn,
  userEmail,
}: {
  initialBusinesses: CommerceBusiness[];
  initialBilling: BillingInfo;
  isSignedIn: boolean;
  userEmail?: string;
}) {
  const [businesses, setBusinesses] = useState<CommerceBusiness[]>(initialBusinesses);
  const [activeId, setActiveId] = useState<string>(initialBusinesses[0]?.id || '');
  const [tab, setTab] = useState<TabKey>('overview');
  const [products, setProducts] = useState<CommerceProduct[]>([]);
  const [orders, setOrders] = useState<CommerceOrder[]>([]);
  const [funnel, setFunnel] = useState<Record<string, number>>({ visit: 0, product_view: 0, add_to_cart: 0, checkout_start: 0, purchase: 0 });
  const [readiness, setReadiness] = useState<ReadinessReport | null>(null);
  const [assets, setAssets] = useState<MarketingAsset[]>([]);
  const [billing] = useState<BillingInfo>(initialBilling);
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);

  function pushToast(text: string) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3200);
  }

  const activeBiz = businesses.find((b) => b.id === activeId) || businesses[0] || null;

  async function loadStoreDetails(id: string) {
    if (!id) return;
    setLoading(true);
    try {
      const [bizRes, ordRes, mktRes] = await Promise.all([
        fetch(`/api/commerce/businesses/${id}`),
        fetch(`/api/commerce/businesses/${id}/orders`),
        fetch(`/api/commerce/businesses/${id}/marketing`),
      ]);
      if (bizRes.ok) {
        const d = await bizRes.json();
        setProducts(d.products || []);
        setFunnel(d.funnel || { visit: 0, product_view: 0, add_to_cart: 0, checkout_start: 0, purchase: 0 });
        setReadiness(d.readiness || null);
        if (d.business) {
          setBusinesses((prev) => prev.map((b) => (b.id === id ? d.business : b)));
        }
      }
      if (ordRes.ok) {
        const d = await ordRes.json();
        setOrders(d.orders || []);
      }
      if (mktRes.ok) {
        const d = await mktRes.json();
        setAssets(d.assets || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (activeBiz?.id) loadStoreDetails(activeBiz.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeBiz?.id]);

  async function updateBusinessField(patch: Record<string, unknown>, successMsg = 'Saved') {
    if (!activeBiz) return;
    const res = await fetch(`/api/commerce/businesses/${activeBiz.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
    const d = await res.json();
    if (res.ok && d.business) {
      setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? d.business : b)));
      if (d.readiness) setReadiness(d.readiness);
      setMsg(successMsg);
    } else {
      setMsg(d.error || 'Could not save.');
    }
  }

  async function handlePublish() {
    if (!activeBiz) return;
    const res = await fetch(`/api/commerce/businesses/${activeBiz.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'publish' }),
    });
    const d = await res.json();
    if (res.ok && d.business) {
      setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? d.business : b)));
      setReadiness(d.report || readiness);
      setMsg('Store published live.');
    } else {
      setMsg(d.error || 'Complete mandatory checks before publishing.');
    }
  }

  async function toggleProductFlag(p: CommerceProduct, field: 'image_approved' | 'sample_ordered' | 'active') {
    if (!activeBiz) return;
    const nextVal = p[field] === 1 ? 0 : 1;
    const res = await fetch(`/api/commerce/businesses/${activeBiz.id}/products`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: p.id, [field]: nextVal }),
    });
    if (res.ok) {
      await loadStoreDetails(activeBiz.id);
    }
  }

  async function addQuickProduct() {
    if (!activeBiz) return;
    const res = await fetch(`/api/commerce/businesses/${activeBiz.id}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Minimal Luggage Tag (Leather)',
        title_de: 'Minimalistischer Kofferanhänger',
        category: 'Accessories',
        image_url: '/images/travel_rfid_wallet.jpg',
        supplier_name: 'EU Demo Wholesaler',
        supplier_cost_cents: 650,
        shipping_cost_cents: 320,
        ad_cost_cents: 380,
        retail_price_cents: 2400,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      await loadStoreDetails(activeBiz.id);
      setMsg('Product added.');
    } else {
      setMsg(d.error || 'Product limit reached.');
    }
  }

  async function updateOrder(orderId: string, fulfilment_status: FulfilmentStatus, tracking_number: string, carrier: string) {
    if (!activeBiz) return;
    const res = await fetch(`/api/commerce/businesses/${activeBiz.id}/orders`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, fulfilment_status, tracking_number, carrier }),
    });
    if (res.ok) {
      const d = await res.json();
      setOrders((prev) => prev.map((o) => (o.id === orderId ? d.order : o)));
      setMsg('Order updated.');
    }
  }

  async function createMarketing(kind: 'social_post' | 'email' | 'ad_angle' | 'seo_meta', locale: 'en' | 'de') {
    if (!activeBiz) return;
    const res = await fetch(`/api/commerce/businesses/${activeBiz.id}/marketing`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ kind, locale }),
    });
    if (res.ok) {
      const d = await res.json();
      setAssets((prev) => [d.asset, ...prev]);
      setMsg('Draft generated.');
    }
  }

  function exportJson() {
    if (!activeBiz) return;
    const payload = { business: activeBiz, products, orders, funnel };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBiz.slug}-export.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('Exported store JSON');
  }

  async function handleDeleteStore() {
    if (!activeBiz) return;
    const res = await fetch(`/api/commerce/businesses/${activeBiz.id}`, { method: 'DELETE' });
    if (res.ok) {
      const remaining = businesses.filter((b) => b.id !== activeBiz.id);
      setBusinesses(remaining);
      setActiveId(remaining[0]?.id || '');
      pushToast(`Deleted ${activeBiz.brand_name}`);
    } else {
      setMsg('Could not delete store.');
    }
  }

  const totalRevenueCents = orders.reduce((s, o) => s + (o.payment_status === 'refunded' ? 0 : o.total_cents), 0);
  const demoOrderCount = orders.filter((o) => o.is_demo === 1).length;

  const navItems: { key: TabKey; label: string }[] = [
    { key: 'overview', label: 'Overview' },
    { key: 'products', label: `Products (${products.length}/${MAX_PRODUCTS_V1})` },
    { key: 'orders', label: `Orders (${orders.length})` },
    { key: 'marketing', label: 'Marketing' },
    { key: 'seo', label: 'SEO & Analytics' },
    { key: 'readiness', label: `Readiness (${readiness?.scorePct ?? 0}%)` },
    { key: 'billing', label: 'Billing (Whop)' },
    { key: 'settings', label: 'Settings & Export' },
  ];

  if (!activeBiz) {
    return (
      <div className="wm-container" style={{ padding: '72px 24px', textAlign: 'center', maxWidth: 560 }}>
        <h1 className="wm-serif" style={{ fontSize: '2.4rem', color: 'var(--wm-navy)', marginBottom: 12 }}>
          No stores yet
        </h1>
        <p style={{ color: 'var(--wm-muted)', fontSize: '0.96rem', marginBottom: 24 }}>
          Start with one sentence or pick a German travel-accessories niche to generate your first preview.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10 }}>
          <Link href="/" className="wm-btn wm-btn-primary">
            <span>Create your first store</span>
            <span className="wm-btn-arrow">→</span>
          </Link>
          <Link href="/discover" className="wm-btn">Explore markets</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="wm-container" style={{ padding: '32px clamp(16px, 3.5vw, 32px) 72px' }}>
      {!isSignedIn && (
        <div style={{ background: 'var(--wm-soft)', border: '1px solid #bfdbfe', borderRadius: 12, padding: '12px 16px', marginBottom: 20, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: '0.88rem' }}>
          <span>You are viewing a guest preview. Create an account to save your store permanently across devices.</span>
          <Link href="/signup" className="wm-btn wm-btn-blue wm-btn-sm">Save account</Link>
        </div>
      )}

      {/* Header Row */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginBottom: 24 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h1 className="wm-serif" style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.4rem)', color: 'var(--wm-navy)', margin: 0 }}>
            {activeBiz.brand_name}
          </h1>
          <span className={`wm-tag ${activeBiz.status === 'published' ? 'wm-tag-ok' : 'wm-tag-warn'}`}>
            {activeBiz.status}
          </span>
          {businesses.length > 1 && (
            <select className="wm-select" style={{ width: 'auto' }} value={activeBiz.id} onChange={(e) => setActiveId(e.target.value)}>
              {businesses.map((b) => (
                <option key={b.id} value={b.id}>{b.brand_name}</option>
              ))}
            </select>
          )}
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <Link href={`/studio/${activeBiz.id}`} className="wm-btn wm-btn-sm">Open Studio</Link>
          <Link href={`/s/${activeBiz.slug}`} target="_blank" className="wm-btn wm-btn-primary wm-btn-sm">
            <span>View storefront</span>
            <span className="wm-btn-arrow">→</span>
          </Link>
        </div>
      </div>

      {msg && (
        <div style={{ background: 'var(--wm-soft)', border: '1px solid #bfdbfe', color: 'var(--wm-navy)', padding: '10px 14px', borderRadius: 10, fontSize: '0.86rem', marginBottom: 18 }}>
          {msg}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '210px minmax(0, 1fr)', gap: 24, alignItems: 'start' }}>
        {/* Sidebar */}
        <nav style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          {navItems.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              style={{
                textAlign: 'left',
                border: 0,
                background: tab === item.key ? 'var(--wm-soft)' : 'transparent',
                color: tab === item.key ? 'var(--wm-blue)' : 'var(--wm-ink-2)',
                fontWeight: tab === item.key ? 600 : 500,
                fontSize: '0.88rem',
                padding: '9px 12px',
                borderRadius: 9,
                cursor: 'pointer',
              }}
            >
              {item.label}
            </button>
          ))}
          <div style={{ borderTop: '1px solid var(--wm-line)', margin: '12px 0', paddingTop: 12 }}>
            <Link href="/" style={{ display: 'block', fontSize: '0.84rem', color: 'var(--wm-muted)', padding: '4px 12px' }}>
              + New store preview
            </Link>
            {userEmail && (
              <div style={{ fontSize: '0.75rem', color: 'var(--wm-muted)', padding: '8px 12px 0', overflowWrap: 'anywhere' }}>
                {userEmail}
              </div>
            )}
          </div>
        </nav>

        {/* Main Workspace */}
        <div style={{ minWidth: 0 }}>
          {loading && <p style={{ fontSize: '0.84rem', color: 'var(--wm-muted)' }}>Syncing store data…</p>}

          {tab === 'overview' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
                <CursorSpotlight className="wm-card">
                  <div style={{ fontSize: '0.76rem', color: 'var(--wm-muted)' }}>Order volume {demoOrderCount > 0 ? '(incl. Demo)' : ''}</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--wm-obsidian)', marginTop: 4 }}>
                    <CounterRoll value={totalRevenueCents} format={(n) => formatMoney(Math.round(n))} />
                  </div>
                </CursorSpotlight>
                <CursorSpotlight className="wm-card">
                  <div style={{ fontSize: '0.76rem', color: 'var(--wm-muted)' }}>Orders</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--wm-obsidian)', marginTop: 4 }}>
                    <CounterRoll value={orders.length} />
                  </div>
                </CursorSpotlight>
                <CursorSpotlight className="wm-card">
                  <div style={{ fontSize: '0.76rem', color: 'var(--wm-muted)' }}>Readiness score</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--wm-blue)', marginTop: 4 }}>
                    <CounterRoll value={readiness?.scorePct ?? 0} format={(n) => `${Math.round(n)}%`} />
                  </div>
                </CursorSpotlight>
                <CursorSpotlight className="wm-card">
                  <div style={{ fontSize: '0.76rem', color: 'var(--wm-muted)' }}>Active products</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 600, color: 'var(--wm-obsidian)', marginTop: 4 }}>
                    <CounterRoll
                      value={products.filter((p) => p.active === 1).length}
                      format={(n) => `${Math.round(n)}/${MAX_PRODUCTS_V1}`}
                    />
                  </div>
                </CursorSpotlight>
              </div>

              <div className="wm-card">
                <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.35rem', fontWeight: 400, margin: '0 0 12px' }}>
                  Next recommended step
                </h2>
                <p style={{ fontSize: '0.9rem', color: 'var(--wm-ink-2)', margin: '0 0 14px', lineHeight: 1.55 }}>
                  {readiness && !readiness.canPublish
                    ? readiness.items.find((i) => i.mandatory && !i.passed)?.fixHint || 'Review your DE/EU launch checklist.'
                    : 'Your mandatory checks are ready. Connect Whop billing and run one test order from checkout to refund.'}
                </p>
                <button type="button" className="wm-btn wm-btn-blue wm-btn-sm" onClick={() => setTab('readiness')}>
                  Open readiness checklist
                </button>
              </div>
            </div>
          )}

          {tab === 'products' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ fontSize: '0.88rem', color: 'var(--wm-muted)' }}>
                  Order a physical sample and approve every product image before publishing.
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <SearchExpansion value={productQuery} onChange={setProductQuery} placeholder="Filter products…" />
                  <button type="button" className="wm-btn wm-btn-primary wm-btn-sm" onClick={addQuickProduct} disabled={products.length >= MAX_PRODUCTS_V1}>
                    <span>+ Add product</span>
                    <span className="wm-btn-arrow">→</span>
                  </button>
                </div>
              </div>

              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>Product</th>
                      <th>Retail</th>
                      <th>Net profit (after 19% VAT)</th>
                      <th>Stock</th>
                      <th>Checks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {products
                      .filter((p) => {
                        if (!productQuery.trim()) return true;
                        const q = productQuery.trim().toLowerCase();
                        return p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.supplier_name.toLowerCase().includes(q);
                      })
                      .map((p) => {
                      const econ = calcUnitEconomics(p);
                      return (
                        <tr key={p.id}>
                          <td>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                              <img src={p.image_url} alt={p.title} referrerPolicy="no-referrer" style={{ width: 48, height: 36, objectFit: 'cover', borderRadius: 6 }} />
                              <div>
                                <div style={{ fontWeight: 600 }}>{p.title}</div>
                                <div style={{ fontSize: '0.74rem', color: 'var(--wm-muted)' }}>{p.supplier_name || 'No supplier set'}</div>
                              </div>
                            </div>
                          </td>
                          <td className="wm-mono">{formatMoney(p.retail_price_cents)}</td>
                          <td>
                            <div className="wm-mono" style={{ fontWeight: 600, color: econ.netProfitCents >= 0 ? 'var(--wm-ok)' : 'var(--wm-bad)' }}>
                              {formatMoney(econ.netProfitCents)} ({econ.netMarginPct}%)
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--wm-muted)' }}>
                              VAT {formatMoney(econ.vatCents)} · Cost {formatMoney(econ.totalCostCents)}
                            </div>
                          </td>
                          <td className="wm-mono">{p.stock_qty}</td>
                          <td>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                              <button type="button" onClick={() => toggleProductFlag(p, 'image_approved')} className={`wm-tag ${p.image_approved ? 'wm-tag-ok' : ''}`} style={{ cursor: 'pointer' }}>
                                {p.image_approved ? 'Photo OK' : 'Approve photo'}
                              </button>
                              <button type="button" onClick={() => toggleProductFlag(p, 'sample_ordered')} className={`wm-tag ${p.sample_ordered ? 'wm-tag-blue' : ''}`} style={{ cursor: 'pointer' }}>
                                {p.sample_ordered ? 'Sample ordered' : 'Mark sample'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="wm-table-wrap">
              {orders.length === 0 ? (
                <div style={{ padding: 36, textAlign: 'center', color: 'var(--wm-muted)', fontSize: '0.9rem' }}>
                  No orders yet. Open your storefront and run a Demo checkout to test fulfilment.
                </div>
              ) : (
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Customer</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Tracking</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <div className="wm-mono" style={{ fontWeight: 600 }}>{o.order_number}</div>
                          {o.is_demo === 1 && <span className="wm-tag wm-tag-warn">Demo</span>}
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{o.customer_name}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--wm-muted)' }}>{o.customer_email}</div>
                        </td>
                        <td className="wm-mono">{formatMoney(o.total_cents)}</td>
                        <td>
                          <select
                            className="wm-select"
                            style={{ padding: '5px 8px', fontSize: '0.8rem', minWidth: 130 }}
                            value={o.fulfilment_status}
                            onChange={(e) => updateOrder(o.id, e.target.value as FulfilmentStatus, o.tracking_number, o.carrier)}
                          >
                            {['unfulfilled', 'processing', 'shipped', 'delivered', 'returned', 'cancelled'].map((s) => (
                              <option key={s} value={s}>{s}</option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <input
                            className="wm-input"
                            style={{ padding: '5px 8px', fontSize: '0.8rem', maxWidth: 145 }}
                            placeholder="DHL tracking #"
                            defaultValue={o.tracking_number}
                            onBlur={(e) => updateOrder(o.id, o.fulfilment_status, e.target.value, 'DHL')}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {tab === 'marketing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="wm-btn wm-btn-sm" onClick={() => createMarketing('social_post', 'en')}>+ Social post (EN)</button>
                <button type="button" className="wm-btn wm-btn-sm" onClick={() => createMarketing('social_post', 'de')}>+ Social post (DE)</button>
                <button type="button" className="wm-btn wm-btn-sm" onClick={() => createMarketing('email', 'en')}>+ Welcome email</button>
                <button type="button" className="wm-btn wm-btn-sm" onClick={() => createMarketing('ad_angle', 'en')}>+ One-change hypothesis</button>
              </div>
              {assets.map((a) => (
                <div key={a.id} className="wm-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                    <strong>{a.title}</strong>
                    <span className="wm-tag">{a.kind} · {a.locale.toUpperCase()}</span>
                  </div>
                  <pre style={{ fontFamily: 'var(--wm-sans)', fontSize: '0.86rem', color: 'var(--wm-ink-2)', whiteSpace: 'pre-wrap', margin: 0, lineHeight: 1.55 }}>
                    {a.content}
                  </pre>
                </div>
              ))}
            </div>
          )}

          {tab === 'seo' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="wm-card">
                <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.3rem', fontWeight: 400, margin: '0 0 14px' }}>
                  Consent-aware storefront funnel
                </h2>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 10 }}>
                  {Object.entries(funnel).map(([k, v]) => (
                    <div key={k} style={{ padding: 12, borderRadius: 10, background: 'var(--wm-surface)', border: '1px solid var(--wm-line)' }}>
                      <div style={{ fontSize: '0.72rem', color: 'var(--wm-muted)', textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</div>
                      <div className="wm-mono" style={{ fontSize: '1.3rem', fontWeight: 600 }}>{v}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <strong>SEO metadata (EN / DE)</strong>
                  <a href={`/s/${activeBiz.slug}/sitemap.xml`} target="_blank" rel="noreferrer" className="wm-tag wm-tag-blue">
                    sitemap.xml ↗
                  </a>
                </div>
                <input
                  className="wm-input"
                  value={activeBiz.seo_json.titleEn}
                  onChange={(e) =>
                    setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, seo_json: { ...b.seo_json, titleEn: e.target.value } } : b)))
                  }
                  placeholder="English SEO title"
                />
                <input
                  className="wm-input"
                  value={activeBiz.seo_json.titleDe}
                  onChange={(e) =>
                    setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, seo_json: { ...b.seo_json, titleDe: e.target.value } } : b)))
                  }
                  placeholder="German SEO title"
                />
                <button type="button" className="wm-btn wm-btn-blue wm-btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => updateBusinessField({ seo_json: activeBiz.seo_json }, 'SEO metadata saved')}>
                  Save SEO metadata
                </button>
              </div>
            </div>
          )}

          {tab === 'readiness' && readiness && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="wm-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--wm-muted)' }}>
                    Mandatory checks: {readiness.mandatoryPassed}/{readiness.mandatoryTotal} · Drafts require legal review
                  </div>
                  <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.65rem', fontWeight: 400, margin: '4px 0 0' }}>
                    {readiness.scorePct}% ready for launch
                  </h2>
                </div>
                <button type="button" className="wm-btn wm-btn-primary" onClick={handlePublish}>
                  <span>{activeBiz.status === 'published' ? 'Published live' : 'Approve & publish'}</span>
                  <span className="wm-btn-arrow">→</span>
                </button>
              </div>

              <div className="wm-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10 }}>
                <input
                  className="wm-input"
                  placeholder="Legal entity name"
                  value={activeBiz.identity_json.legalName}
                  onChange={(e) =>
                    setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, identity_json: { ...b.identity_json, legalName: e.target.value } } : b)))
                  }
                />
                <input
                  className="wm-input"
                  placeholder="Owner full name"
                  value={activeBiz.identity_json.ownerName}
                  onChange={(e) =>
                    setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, identity_json: { ...b.identity_json, ownerName: e.target.value } } : b)))
                  }
                />
                <input
                  className="wm-input"
                  placeholder="German street & city address"
                  value={activeBiz.identity_json.address}
                  onChange={(e) =>
                    setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, identity_json: { ...b.identity_json, address: e.target.value } } : b)))
                  }
                />
                <input
                  className="wm-input"
                  placeholder="Business email"
                  value={activeBiz.identity_json.email}
                  onChange={(e) =>
                    setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, identity_json: { ...b.identity_json, email: e.target.value } } : b)))
                  }
                />
                <button type="button" className="wm-btn wm-btn-blue wm-btn-sm" onClick={() => updateBusinessField({ identity_json: activeBiz.identity_json }, 'Business identity saved')}>
                  Save identity
                </button>
              </div>

              <div className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <strong>Legal drafts & DE/EU obligations (check once reviewed)</strong>
                {(
                  [
                    ['impressumConfirmed', 'Impressum (§ 5 DDG) draft reviewed'],
                    ['privacyConfirmed', 'GDPR / Datenschutzerklärung draft reviewed'],
                    ['termsConfirmed', 'AGB (Terms) draft reviewed'],
                    ['withdrawalConfirmed', '14-day EU Widerrufsbelehrung reviewed'],
                    ['gpsrChecked', 'EU GPSR product safety labeling checked'],
                    ['verpackgChecked', 'VerpackG / LUCID packaging registration checked'],
                  ] as const
                ).map(([key, label]) => (
                  <label key={key} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.88rem', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(activeBiz.legal_drafts_json[key])}
                      onChange={(e) =>
                        updateBusinessField({ legal_drafts_json: { ...activeBiz.legal_drafts_json, [key]: e.target.checked } }, 'Checklist updated')
                      }
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="wm-table-wrap">
                <table className="wm-table">
                  <tbody>
                    {readiness.items.map((item) => (
                      <tr key={item.id}>
                        <td style={{ fontWeight: 600 }}>{item.label}</td>
                        <td><span className="wm-tag">{item.mandatory ? 'Required' : 'Optional'}</span></td>
                        <td>
                          <span className={`wm-tag ${item.passed ? 'wm-tag-ok' : 'wm-tag-warn'}`}>
                            {item.passed ? 'Passed' : 'Needs action'}
                          </span>
                        </td>
                        <td style={{ fontSize: '0.8rem', color: 'var(--wm-muted)' }}>{item.passed ? '—' : item.fixHint}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === 'billing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="wm-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--wm-muted)' }}>Current plan</div>
                    <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.6rem', fontWeight: 400, margin: '4px 0 0', textTransform: 'capitalize' }}>
                      {billing.plan}
                    </h2>
                  </div>
                  <span className={`wm-tag ${billing.whopConfigured ? 'wm-tag-ok' : 'wm-tag-warn'}`}>
                    {billing.whopConfigured ? 'Whop connected' : 'Awaiting Whop checkout links'}
                  </span>
                </div>
                {!billing.whopConfigured && (
                  <p style={{ fontSize: '0.84rem', color: 'var(--wm-muted)', marginTop: 12, lineHeight: 1.5 }}>
                    Create Starter / Growth checkout links inside your Whop dashboard, then set <code>WHOP_CHECKOUT_STARTER_URL</code>, <code>WHOP_CHECKOUT_GROWTH_URL</code>, and <code>WHOP_WEBHOOK_SECRET</code> to enable live publishing upgrades.
                  </p>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                {PLANS.filter((p) => p.key !== 'free').map((p) => {
                  const url = billing.checkoutUrls[p.key as 'starter' | 'growth' | 'agency'];
                  return (
                    <div key={p.key} className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                      <div style={{ fontWeight: 600 }}>{p.name}</div>
                      <div className="wm-mono" style={{ fontSize: '1.45rem', fontWeight: 600 }}>€{p.priceEurMonthly}/mo</div>
                      <div style={{ fontSize: '0.78rem', color: 'var(--wm-muted)' }}>{p.estCostPerStoreEur}</div>
                      {url ? (
                        <a href={url} target="_blank" rel="noreferrer" className="wm-btn wm-btn-blue wm-btn-sm">
                          Upgrade via Whop →
                        </a>
                      ) : (
                        <button type="button" disabled className="wm-btn wm-btn-sm">
                          Awaiting Whop link
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'settings' && (
            <div className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
              <div style={{ background: 'var(--wm-soft)', border: '1px solid #bfdbfe', borderRadius: 12, padding: 14 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 600, color: 'var(--wm-obsidian)', marginBottom: 4 }}>
                  Automatic wildcard subdomain
                </div>
                <div className="wm-mono" style={{ fontSize: '0.86rem', color: 'var(--wm-blue)', marginBottom: 6 }}>
                  https://{activeBiz.slug}.whoismoth.com
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--wm-ink-2)', lineHeight: 1.5 }}>
                  Middleware routes <code>*.whoismoth.com</code> (and <code>*.localhost:3000</code> in dev) directly to <code>/s/{activeBiz.slug}</code>. To activate live wildcard routing on your host, add a wildcard DNS record: <code>CNAME * → cname.vercel-dns.com</code> (or your host’s wildcard target).
                </div>
              </div>

              <div>
                <label className="wm-label">Custom domain (connect on Starter/Growth)</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="wm-input"
                    placeholder="e.g. shop.isarline.de"
                    value={activeBiz.custom_domain}
                    onChange={(e) =>
                      setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, custom_domain: e.target.value } : b)))
                    }
                  />
                  <button
                    type="button"
                    className="wm-btn wm-btn-blue"
                    onClick={() => {
                      updateBusinessField({ custom_domain: activeBiz.custom_domain }, 'Domain saved');
                      pushToast('Custom domain saved');
                    }}
                  >
                    Save
                  </button>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--wm-line)', paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Export store data</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--wm-muted)' }}>Download business config, products, orders, and funnel JSON.</div>
                </div>
                <button type="button" className="wm-btn wm-btn-sm" onClick={exportJson}>
                  Download JSON
                </button>
              </div>

              <div style={{ borderTop: '1px solid #fecdd3', paddingTop: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 600, fontSize: '0.92rem', color: 'var(--wm-bad)' }}>Delete store</div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--wm-muted)' }}>Press and hold to permanently remove this store and its products.</div>
                </div>
                <HoldToConfirm onConfirm={handleDeleteStore} />
              </div>
            </div>
          )}
        </div>
      </div>

      <ToastStack items={toasts} />
    </div>
  );
}
