'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import type {
  CommerceBusiness,
  CommerceOrder,
  CommerceProduct,
  FulfilmentStatus,
} from '@/lib/commerce/types.ts';
import {
  MAX_PRODUCTS_V1,
  PLANS,
  calcUnitEconomics,
  formatMoney,
  formatTrialRemaining,
} from '@/lib/commerce/types.ts';
import type { ReadinessReport } from '@/lib/commerce/readiness.ts';
import {
  ButtonRippleMorph,
  CounterRoll,
  CursorSpotlight,
  HoldToConfirm,
  SearchExpansion,
  SkeletonHandoff,
  ToastStack,
  ToggleSquash,
} from '@/components/motion/MotionPrimitives.tsx';

type TabKey =
  | 'home'
  | 'orders'
  | 'products'
  | 'inventory'
  | 'customers'
  | 'discounts'
  | 'marketing'
  | 'content'
  | 'markets'
  | 'analytics'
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
  isTrialing?: boolean;
  trialEndsAt?: string | null;
  trialDaysLeft?: number;
  introOfferLabel?: string;
  checkoutUrls: Record<'starter' | 'growth' | 'agency', string>;
}

function NavIcon({ name }: { name: string }) {
  const s = { width: 15, height: 15, viewBox: '0 0 18 18', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'home': return <svg {...s}><path d="M2.5 8.2 9 2.5l6.5 5.7v6.8a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1V8.2Z" /><path d="M6.8 16v-4.8h4.4V16" /></svg>;
    case 'orders': return <svg {...s}><rect x="3" y="2.8" width="12" height="12.4" rx="2" /><path d="M6 6.5h6M6 9.5h6M6 12.5h3.5" /></svg>;
    case 'products': return <svg {...s}><path d="M3 6.2 9 3l6 3.2v5.6L9 15l-6-3.2V6.2Z" /><path d="M3 6.2 9 9.5l6-3.3M9 9.5V15" /></svg>;
    case 'customers': return <svg {...s}><circle cx="9" cy="6.5" r="2.8" /><path d="M3.8 15c.7-2.6 2.8-4 5.2-4s4.5 1.4 5.2 4" /></svg>;
    case 'discounts': return <svg {...s}><path d="M3 9.5V4a1 1 0 0 1 1-1h5.5L15.5 9 9.5 15 3 9.5Z" /><circle cx="6.5" cy="6.5" r="1" /></svg>;
    case 'marketing': return <svg {...s}><path d="M3 10.2V7.8l9-3.8v10l-9-3.8Z" /><path d="M6 11.4l.8 3.1" /></svg>;
    case 'content': return <svg {...s}><rect x="2.8" y="3.5" width="12.4" height="11" rx="2" /><path d="m5.5 11.5 2.5-3 2.5 2.5 2-2 1.8 2.5" /></svg>;
    case 'markets': return <svg {...s}><circle cx="9" cy="9" r="6.2" /><path d="M2.8 9h12.4M9 2.8c2 2 2 10.4 0 12.4M9 2.8c-2 2-2 10.4 0 12.4" /></svg>;
    case 'analytics': return <svg {...s}><path d="M3 14.5h12M5 12V9M9 12V5.5M13 12V7.5" /></svg>;
    case 'store': return <svg {...s}><path d="M3.5 7.5 4.8 3.5h8.4l1.3 4M3.5 7.5h11v7a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-7Z" /></svg>;
    case 'readiness': return <svg {...s}><circle cx="9" cy="9" r="6.2" /><path d="m6.4 9.2 1.8 1.8 3.6-3.8" /></svg>;
    case 'settings': return <svg {...s}><circle cx="9" cy="9" r="2.2" /><path d="M9 2.8v1.6M9 13.6v1.6M2.8 9h1.6M13.6 9h1.6M4.6 4.6l1.1 1.1M12.3 12.3l1.1 1.1M13.4 4.6l-1.1 1.1M5.7 12.3l-1.1 1.1" /></svg>;
    default: return null;
  }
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
  const [tab, setTab] = useState<TabKey>('home');
  const [products, setProducts] = useState<CommerceProduct[]>([]);
  const [orders, setOrders] = useState<CommerceOrder[]>([]);
  const [funnel, setFunnel] = useState<Record<string, number>>({ visit: 0, product_view: 0, add_to_cart: 0, checkout_start: 0, purchase: 0 });
  const [readiness, setReadiness] = useState<ReadinessReport | null>(null);
  const [assets, setAssets] = useState<MarketingAsset[]>([]);
  const [billing] = useState<BillingInfo>(initialBilling);
  const [loading, setLoading] = useState(false);
  const [productQuery, setProductQuery] = useState('');
  const [navQuery, setNavQuery] = useState('');
  const [discounts, setDiscounts] = useState<{ code: string; value: string; active: boolean }[]>([
    { code: 'WELCOME10', value: '10% off first order', active: true },
  ]);
  const [newCode, setNewCode] = useState('');
  const [newDiscountVal, setNewDiscountVal] = useState('15% off');
  const [toasts, setToasts] = useState<{ id: string; text: string }[]>([]);
  const searchRef = useRef<HTMLInputElement>(null);

  const trial = useMemo(
    () => formatTrialRemaining(billing.trialEndsAt || null),
    [billing.trialEndsAt],
  );

  function pushToast(text: string) {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3000);
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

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
      pushToast(successMsg);
    } else {
      pushToast(d.error || 'Could not save.');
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
      pushToast('Store published live');
    } else {
      pushToast(d.error || 'Complete required checks first.');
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
      pushToast('Product updated');
    }
  }

  async function addQuickProduct() {
    if (!activeBiz) return;
    const res = await fetch(`/api/commerce/businesses/${activeBiz.id}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title: 'Everyday Travel Organizer',
        title_de: 'Alltags-Reiseorganizer',
        category: 'Accessories',
        image_url: '/images/travel_tech_organizer.jpg',
        supplier_name: 'Verified Supplier',
        supplier_cost_cents: 650,
        shipping_cost_cents: 320,
        ad_cost_cents: 380,
        retail_price_cents: 2900,
      }),
    });
    const d = await res.json();
    if (res.ok) {
      await loadStoreDetails(activeBiz.id);
      pushToast('Product added');
    } else {
      pushToast(d.error || 'Product limit reached.');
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
      pushToast('Order updated');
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
      pushToast('Draft created');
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
    pushToast('Exported store data');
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
      pushToast('Could not delete store.');
    }
  }

  const totalRevenueCents = orders.reduce((s, o) => s + (o.payment_status === 'refunded' ? 0 : o.total_cents), 0);
  const currency = activeBiz?.currency || 'USD';

  const customers = useMemo(() => {
    const map = new Map<string, { name: string; email: string; orders: number; spent: number; city: string }>();
    for (const o of orders) {
      const cur = map.get(o.customer_email) || {
        name: o.customer_name,
        email: o.customer_email,
        orders: 0,
        spent: 0,
        city: o.shipping_address_json?.city || '',
      };
      cur.orders += 1;
      cur.spent += o.total_cents;
      map.set(o.customer_email, cur);
    }
    return Array.from(map.values());
  }, [orders]);

  const primaryNav: { key: TabKey; label: string; icon: string; count?: number }[] = [
    { key: 'home', label: 'Home', icon: 'home' },
    { key: 'orders', label: 'Orders', icon: 'orders', count: orders.length || undefined },
    { key: 'products', label: 'Products', icon: 'products', count: products.length || undefined },
    { key: 'customers', label: 'Customers', icon: 'customers', count: customers.length || undefined },
    { key: 'discounts', label: 'Discounts', icon: 'discounts' },
    { key: 'marketing', label: 'Marketing', icon: 'marketing' },
    { key: 'content', label: 'Content', icon: 'content' },
    { key: 'markets', label: 'Markets', icon: 'markets' },
    { key: 'analytics', label: 'Analytics', icon: 'analytics' },
  ];

  const filteredNav = navQuery.trim()
    ? primaryNav.filter((item) => item.label.toLowerCase().includes(navQuery.trim().toLowerCase()))
    : primaryNav;

  if (!activeBiz) {
    return (
      <div className="wm-container" style={{ padding: '80px 24px', textAlign: 'center', maxWidth: 520 }}>
        <h1 className="wm-page-title" style={{ marginBottom: 10 }}>No stores yet</h1>
        <p className="wm-meta" style={{ fontSize: '0.92rem', marginBottom: 24 }}>
          Start your 3-day free trial and create a store for any country or niche.
        </p>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, flexWrap: 'wrap' }}>
          <ButtonRippleMorph href="/" tone="dark" className="wm-btn wm-btn-primary">
            <span>Create your first store</span>
            <span className="wm-btn-arrow">→</span>
          </ButtonRippleMorph>
          <Link href="/discover" className="wm-btn">Explore markets</Link>
        </div>
      </div>
    );
  }

  return (
    <div className="wm-admin-shell">
      {/* Dark Shopify + Whop Left Rail */}
      <aside className="wm-admin-sidebar" aria-label="Dashboard navigation">
        <div className="wm-admin-ws-row">
          <div className="wm-admin-ws-badge" aria-hidden="true">
            {activeBiz.brand_name.trim().charAt(0).toUpperCase() || 'W'}
          </div>
          {businesses.length > 1 ? (
            <select
              aria-label="Select store"
              value={activeBiz.id}
              onChange={(e) => setActiveId(e.target.value)}
              style={{
                flex: 1,
                minWidth: 0,
                background: 'rgba(255,255,255,0.06)',
                color: '#fff',
                border: '1px solid rgba(255,255,255,0.1)',
                borderRadius: 8,
                padding: '6px 8px',
                fontSize: '0.78rem',
              }}
            >
              {businesses.map((b) => (
                <option key={b.id} value={b.id} style={{ color: '#0a0f1c' }}>
                  {b.brand_name}
                </option>
              ))}
            </select>
          ) : (
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ color: '#fff', fontSize: '0.84rem', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activeBiz.brand_name}
              </div>
              <div style={{ color: 'rgba(255,255,255,0.45)', fontSize: '0.68rem' }}>
                {activeBiz.market_country} · {currency}
              </div>
            </div>
          )}
          <Link href="/" className="wm-admin-ws-add" title="Create new store" aria-label="Create new store">+</Link>
        </div>

        <div className="wm-admin-search">
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.5" />
            <path d="M10.5 10.5 14 14" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
          <input
            ref={searchRef}
            placeholder="Search"
            value={navQuery}
            onChange={(e) => setNavQuery(e.target.value)}
            aria-label="Search dashboard menu"
          />
          <span className="wm-admin-kbd">⌘K</span>
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1 }}>
          {filteredNav.map((item) => (
            <div key={item.key}>
              <button
                type="button"
                className="wm-admin-nav-item"
                data-active={tab === item.key}
                onClick={() => setTab(item.key)}
              >
                <span className="wm-admin-nav-left">
                  <NavIcon name={item.icon} />
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="wm-admin-nav-count">{item.count}</span>
                )}
              </button>

              {item.key === 'products' && (tab === 'products' || tab === 'inventory') && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 1, marginTop: 1 }}>
                  <button
                    type="button"
                    className="wm-admin-nav-item wm-admin-nav-sub"
                    data-active={tab === 'inventory'}
                    onClick={() => setTab('inventory')}
                  >
                    <span>Inventory</span>
                  </button>
                </div>
              )}
            </div>
          ))}

          <div className="wm-admin-group-label">Sales channels</div>
          <Link href={`/studio/${activeBiz.id}`} className="wm-admin-nav-item">
            <span className="wm-admin-nav-left">
              <NavIcon name="store" />
              <span>Online Store</span>
            </span>
            <span style={{ fontSize: '0.68rem', color: '#b8ff00' }}>Edit</span>
          </Link>
          <button
            type="button"
            className="wm-admin-nav-item"
            data-active={tab === 'readiness'}
            onClick={() => setTab('readiness')}
          >
            <span className="wm-admin-nav-left">
              <NavIcon name="readiness" />
              <span>Launch checklist</span>
            </span>
            <span className="wm-admin-nav-count">{readiness?.scorePct ?? 0}%</span>
          </button>

          <div className="wm-admin-group-label">Account</div>
          <Link href="/profile" className="wm-admin-nav-item">
            <span className="wm-admin-nav-left">
              <NavIcon name="customers" />
              <span>Profile</span>
            </span>
          </Link>
          <button
            type="button"
            className="wm-admin-nav-item"
            data-active={tab === 'settings'}
            onClick={() => setTab('settings')}
          >
            <span className="wm-admin-nav-left">
              <NavIcon name="settings" />
              <span>Settings</span>
            </span>
          </button>
        </nav>

        {/* Bottom Shopify-style 3-Day Free Trial Card */}
        {(billing.isTrialing || billing.plan === 'free') && (
          <div className="wm-admin-trial-card">
            <div style={{ fontSize: '0.78rem', fontWeight: 500, color: '#fff' }}>
              {isSignedIn ? trial.label : '3-day free trial'}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.56)', marginTop: 2 }}>
              Then $1/mo for 3 months
            </div>
            <button
              type="button"
              className="wm-admin-trial-btn"
              onClick={() => setTab('billing')}
            >
              Subscribe for $1
            </button>
          </div>
        )}
        {userEmail && (
          <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.38)', padding: '8px 6px 0', overflowWrap: 'anywhere' }}>
            {userEmail}
          </div>
        )}
      </aside>

      {/* Main Content Workspace */}
      <main className="wm-admin-main">
        {/* Compact Top Bar */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="wm-page-title" style={{ textTransform: 'capitalize' }}>
              {tab === 'home' ? activeBiz.brand_name : tab}
            </h1>
            <span className={`wm-tag ${activeBiz.status === 'published' ? 'wm-tag-ok' : 'wm-tag-warn'}`}>
              {activeBiz.status}
            </span>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Link href={`/studio/${activeBiz.id}`} className="wm-btn wm-btn-sm">
              Edit website
            </Link>
            <ButtonRippleMorph href={`/s/${activeBiz.slug}`} tone="dark" className="wm-btn wm-btn-primary wm-btn-sm">
              <span>View live</span>
              <span className="wm-btn-arrow">↗</span>
            </ButtonRippleMorph>
          </div>
        </div>

        {!isSignedIn && (
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 10, padding: '10px 14px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', fontSize: '0.82rem', color: '#14532d' }}>
            <span>Sign up to automatically start your 3-day free trial and save this store.</span>
            <Link href="/signup" className="wm-btn wm-btn-blue wm-btn-sm">Start 3-day trial</Link>
          </div>
        )}

        <SkeletonHandoff loading={loading} style={{ borderRadius: 12 }}>
          {/* HOME: Whop-Inspired Clean Overview */}
          {tab === 'home' && (
            <div className="wm-admin-overview-grid">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
                <CursorSpotlight tone="light" className="wm-card" style={{ padding: 22 }}>
                  <div className="wm-meta" style={{ marginBottom: 4 }}>Total sales · {activeBiz.brand_name}</div>
                  <div style={{ fontSize: '2.25rem', fontWeight: 300, letterSpacing: '-0.03em', color: 'var(--wm-obsidian)' }}>
                    <CounterRoll value={totalRevenueCents} format={(n) => formatMoney(Math.round(n), currency)} />
                  </div>

                  {/* Clean Area Sparkline */}
                  <div style={{ margin: '18px 0 16px', height: 92, width: '100%' }}>
                    <svg viewBox="0 0 600 100" preserveAspectRatio="none" style={{ width: '100%', height: '100%', display: 'block' }} aria-hidden="true">
                      <defs>
                        <linearGradient id="wmSpark" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#22c55e" stopOpacity="0.24" />
                          <stop offset="100%" stopColor="#22c55e" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0 78 L80 68 L160 72 L240 52 L320 56 L400 38 L480 42 L600 22 L600 100 L0 100 Z"
                        fill="url(#wmSpark)"
                      />
                      <path
                        d="M0 78 L80 68 L160 72 L240 52 L320 56 L400 38 L480 42 L600 22"
                        fill="none"
                        stroke="#16a34a"
                        strokeWidth="1.8"
                      />
                    </svg>
                  </div>

                  <div className="wm-whop-action-row">
                    <button type="button" className="wm-whop-action-btn" onClick={addQuickProduct}>
                      <span>+ Add product</span>
                    </button>
                    <Link href={`/studio/${activeBiz.id}`} className="wm-whop-action-btn">
                      <span>Edit website</span>
                    </Link>
                    <Link href={`/s/${activeBiz.slug}`} target="_blank" className="wm-whop-action-btn">
                      <span>View live ↗</span>
                    </Link>
                  </div>
                </CursorSpotlight>

                {/* Status Banner */}
                <div className="wm-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>
                      {readiness?.canPublish ? 'Ready to go live' : 'Next step'}
                    </div>
                    <div className="wm-meta" style={{ marginTop: 2 }}>
                      {readiness && !readiness.canPublish
                        ? readiness.items.find((i) => i.mandatory && !i.passed)?.fixHint || 'Review your launch checklist.'
                        : 'Your store checks look good. Open your website editor to fine-tune each section.'}
                    </div>
                  </div>
                  <button type="button" className="wm-btn wm-btn-sm wm-btn-blue" onClick={() => setTab('readiness')}>
                    Open checklist
                  </button>
                </div>
              </div>

              {/* Right Rail Balances / Plan Summary */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <CursorSpotlight tone="light" className="wm-card">
                  <div style={{ fontSize: '0.82rem', fontWeight: 500, color: 'var(--wm-obsidian)', marginBottom: 10 }}>
                    Balances & Metrics
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '0.82rem' }}>
                    <span className="wm-meta">{currency}</span>
                    <span className="wm-mono">{formatMoney(totalRevenueCents, currency)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '0.82rem' }}>
                    <span className="wm-meta">Orders</span>
                    <span className="wm-mono">{orders.length}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #f1f5f9', fontSize: '0.82rem' }}>
                    <span className="wm-meta">Products</span>
                    <span className="wm-mono">{products.length}/{MAX_PRODUCTS_V1}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0 0', fontSize: '0.82rem' }}>
                    <span className="wm-meta">Readiness</span>
                    <span className="wm-mono" style={{ color: 'var(--wm-blue)' }}>{readiness?.scorePct ?? 0}%</span>
                  </div>
                </CursorSpotlight>

                <div className="wm-card" style={{ background: '#070d08', color: '#fff', borderColor: 'rgba(184,255,0,0.18)' }}>
                  <div style={{ fontSize: '0.78rem', color: '#b8ff00', marginBottom: 4 }}>Starter Offer</div>
                  <div style={{ fontSize: '1.15rem', fontWeight: 300, letterSpacing: '-0.02em' }}>
                    $1/mo for 3 months
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'rgba(255,255,255,0.6)', margin: '4px 0 12px' }}>
                    {billing.isTrialing ? trial.label : 'Includes custom domain & live orders'}
                  </div>
                  <button type="button" className="wm-admin-trial-btn" onClick={() => setTab('billing')}>
                    View plans
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PRODUCTS & INVENTORY */}
          {(tab === 'products' || tab === 'inventory') && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <SearchExpansion value={productQuery} onChange={setProductQuery} placeholder="Filter products…" />
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  {activeBiz && (
                    <Link href={`/fetcher?businessId=${activeBiz.id}`} className="wm-btn wm-btn-ghost wm-btn-sm">
                      <span>Find & import products →</span>
                    </Link>
                  )}
                  <button type="button" className="wm-btn wm-btn-primary wm-btn-sm" onClick={addQuickProduct} disabled={products.length >= MAX_PRODUCTS_V1}>
                    <span>+ Add product</span>
                  </button>
                </div>
              </div>

              {products.length === 0 ? (
                <div className="wm-card" style={{ padding: '48px 24px', textAlign: 'center' }}>
                  <h2 className="wm-sec-title" style={{ marginBottom: 6 }}>Add your products</h2>
                  <p className="wm-meta" style={{ marginBottom: 18 }}>Start stocking your store with products your customers will love.</p>
                  <button type="button" className="wm-btn wm-btn-primary wm-btn-sm" onClick={addQuickProduct}>
                    + Add product
                  </button>
                </div>
              ) : (
                <div className="wm-table-wrap">
                  <table className="wm-table">
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Retail</th>
                        <th>Net profit</th>
                        <th>Stock</th>
                        <th>Visible</th>
                        <th>Checks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {products
                        .filter((p) => {
                          if (!productQuery.trim()) return true;
                          const q = productQuery.trim().toLowerCase();
                          return p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
                        })
                        .map((p) => {
                          const econ = calcUnitEconomics(p);
                          return (
                            <tr key={p.id}>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                  <img src={p.image_url} alt={p.title} referrerPolicy="no-referrer" style={{ width: 44, height: 34, objectFit: 'cover', borderRadius: 6 }} />
                                  <div>
                                    <div style={{ fontWeight: 500 }}>{p.title}</div>
                                    <div className="wm-meta" style={{ fontSize: '0.72rem' }}>{p.category}</div>
                                  </div>
                                </div>
                              </td>
                              <td className="wm-mono">{formatMoney(p.retail_price_cents, currency)}</td>
                              <td>
                                <span className="wm-mono" style={{ color: econ.netProfitCents >= 0 ? 'var(--wm-ok)' : 'var(--wm-bad)' }}>
                                  {formatMoney(econ.netProfitCents, currency)} ({econ.netMarginPct}%)
                                </span>
                              </td>
                              <td className="wm-mono">{p.stock_qty}</td>
                              <td>
                                <ToggleSquash
                                  checked={p.active === 1}
                                  label={`Toggle ${p.title}`}
                                  onChange={() => toggleProductFlag(p, 'active')}
                                />
                              </td>
                              <td>
                                <button type="button" onClick={() => toggleProductFlag(p, 'image_approved')} className={`wm-tag ${p.image_approved ? 'wm-tag-ok' : ''}`} style={{ cursor: 'pointer' }}>
                                  {p.image_approved ? 'Photo OK' : 'Approve photo'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ORDERS */}
          {tab === 'orders' && (
            <div className="wm-table-wrap">
              {orders.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center' }} className="wm-meta">
                  No orders yet. Open your storefront to test a checkout flow.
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
                        <td className="wm-mono">{o.order_number}</td>
                        <td>
                          <div style={{ fontWeight: 500 }}>{o.customer_name}</div>
                          <div className="wm-meta" style={{ fontSize: '0.72rem' }}>{o.customer_email}</div>
                        </td>
                        <td className="wm-mono">{formatMoney(o.total_cents, currency)}</td>
                        <td>
                          <select
                            className="wm-select"
                            style={{ padding: '4px 8px', fontSize: '0.78rem', minWidth: 120 }}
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
                            style={{ padding: '4px 8px', fontSize: '0.78rem', maxWidth: 140 }}
                            placeholder="Tracking #"
                            defaultValue={o.tracking_number}
                            onBlur={(e) => updateOrder(o.id, o.fulfilment_status, e.target.value, o.carrier || 'Carrier')}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* CUSTOMERS */}
          {tab === 'customers' && (
            <div className="wm-table-wrap">
              {customers.length === 0 ? (
                <div style={{ padding: 40, textAlign: 'center' }} className="wm-meta">
                  Customers will appear automatically when orders arrive.
                </div>
              ) : (
                <table className="wm-table">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>City</th>
                      <th>Orders</th>
                      <th>Total spent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {customers.map((c) => (
                      <tr key={c.email}>
                        <td>
                          <div style={{ fontWeight: 500 }}>{c.name}</div>
                          <div className="wm-meta" style={{ fontSize: '0.72rem' }}>{c.email}</div>
                        </td>
                        <td>{c.city || '—'}</td>
                        <td className="wm-mono">{c.orders}</td>
                        <td className="wm-mono">{formatMoney(c.spent, currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* DISCOUNTS */}
          {tab === 'discounts' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="wm-card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'flex-end' }}>
                <label style={{ flex: '1 1 160px' }}>
                  <span className="wm-label">Promo code</span>
                  <input className="wm-input" placeholder="LAUNCH20" value={newCode} onChange={(e) => setNewCode(e.target.value.toUpperCase())} />
                </label>
                <label style={{ flex: '1 1 180px' }}>
                  <span className="wm-label">Offer</span>
                  <input className="wm-input" placeholder="20% off orders" value={newDiscountVal} onChange={(e) => setNewDiscountVal(e.target.value)} />
                </label>
                <button
                  type="button"
                  className="wm-btn wm-btn-blue"
                  onClick={() => {
                    if (!newCode.trim()) return;
                    setDiscounts((prev) => [{ code: newCode.trim(), value: newDiscountVal.trim() || '10% off', active: true }, ...prev]);
                    setNewCode('');
                    pushToast('Discount created');
                  }}
                >
                  Create discount
                </button>
              </div>
              <div className="wm-table-wrap">
                <table className="wm-table">
                  <thead>
                    <tr><th>Code</th><th>Offer</th><th>Active</th></tr>
                  </thead>
                  <tbody>
                    {discounts.map((d, idx) => (
                      <tr key={`${d.code}-${idx}`}>
                        <td className="wm-mono" style={{ fontWeight: 500 }}>{d.code}</td>
                        <td>{d.value}</td>
                        <td>
                          <ToggleSquash
                            checked={d.active}
                            label={`Toggle ${d.code}`}
                            onChange={(next) => setDiscounts((prev) => prev.map((x, i) => (i === idx ? { ...x, active: next } : x)))}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* MARKETING */}
          {tab === 'marketing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="wm-btn wm-btn-sm" onClick={() => createMarketing('social_post', 'en')}>+ Social post</button>
                <button type="button" className="wm-btn wm-btn-sm" onClick={() => createMarketing('email', 'en')}>+ Welcome email</button>
                <button type="button" className="wm-btn wm-btn-sm" onClick={() => createMarketing('ad_angle', 'en')}>+ Growth angle</button>
              </div>
              {assets.map((a) => (
                <div key={a.id} className="wm-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span style={{ fontWeight: 500, fontSize: '0.9rem' }}>{a.title}</span>
                    <span className="wm-tag">{a.kind}</span>
                  </div>
                  <pre style={{ fontFamily: 'var(--wm-sans)', fontSize: '0.84rem', color: 'var(--wm-ink-2)', whiteSpace: 'pre-wrap', margin: 0, lineHeight: 1.55 }}>
                    {a.content}
                  </pre>
                </div>
              ))}
            </div>
          )}

          {/* CONTENT / SEO */}
          {tab === 'content' && (
            <div className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h2 className="wm-sec-title">Storefront SEO</h2>
                <a href={`/s/${activeBiz.slug}/sitemap.xml`} target="_blank" rel="noreferrer" className="wm-tag wm-tag-blue">sitemap.xml ↗</a>
              </div>
              <label>
                <span className="wm-label">Page title</span>
                <input
                  className="wm-input"
                  value={activeBiz.seo_json.titleEn}
                  onChange={(e) => setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, seo_json: { ...b.seo_json, titleEn: e.target.value } } : b)))}
                />
              </label>
              <label>
                <span className="wm-label">Meta description</span>
                <textarea
                  className="wm-textarea"
                  rows={3}
                  value={activeBiz.seo_json.descriptionEn}
                  onChange={(e) => setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, seo_json: { ...b.seo_json, descriptionEn: e.target.value } } : b)))}
                />
              </label>
              <button type="button" className="wm-btn wm-btn-blue wm-btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => updateBusinessField({ seo_json: activeBiz.seo_json }, 'SEO saved')}>
                Save SEO
              </button>
            </div>
          )}

          {/* MARKETS */}
          {tab === 'markets' && (
            <div className="wm-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <div className="wm-meta">Active store market</div>
                <div style={{ fontSize: '1.15rem', fontWeight: 400, marginTop: 2 }}>
                  {activeBiz.market_city}, {activeBiz.market_country} · {currency}
                </div>
              </div>
              <Link href="/discover" className="wm-btn wm-btn-blue wm-btn-sm">
                Explore global markets →
              </Link>
            </div>
          )}

          {/* ANALYTICS */}
          {tab === 'analytics' && (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
              {Object.entries(funnel).map(([k, v]) => (
                <CursorSpotlight key={k} tone="light" className="wm-card">
                  <div className="wm-meta" style={{ textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}</div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 300, marginTop: 4 }}>
                    <CounterRoll value={v} />
                  </div>
                </CursorSpotlight>
              ))}
            </div>
          )}

          {/* READINESS */}
          {tab === 'readiness' && readiness && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="wm-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                <div>
                  <div className="wm-meta">Checks passed: {readiness.mandatoryPassed}/{readiness.mandatoryTotal}</div>
                  <h2 className="wm-sec-title" style={{ marginTop: 2 }}>{readiness.scorePct}% ready for launch</h2>
                </div>
                <ButtonRippleMorph tone="dark" className="wm-btn wm-btn-primary" onClick={handlePublish}>
                  <span>{activeBiz.status === 'published' ? 'Published live' : 'Approve & publish'}</span>
                  <span className="wm-btn-arrow">→</span>
                </ButtonRippleMorph>
              </div>

              <div className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ fontWeight: 500, fontSize: '0.88rem' }}>Store launch checks</div>
                {(
                  [
                    ['impressumConfirmed', 'Legal notice reviewed'],
                    ['privacyConfirmed', 'Privacy policy reviewed'],
                    ['termsConfirmed', 'Terms of service reviewed'],
                    ['withdrawalConfirmed', 'Return & refund policy reviewed'],
                  ] as const
                ).map(([key, label]) => (
                  <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, fontSize: '0.84rem' }}>
                    <span>{label}</span>
                    <ToggleSquash
                      checked={Boolean(activeBiz.legal_drafts_json[key])}
                      label={label}
                      onChange={(next) =>
                        updateBusinessField({ legal_drafts_json: { ...activeBiz.legal_drafts_json, [key]: next } }, 'Checklist updated')
                      }
                    />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* BILLING: 3-day free trial + $1/month for 3 months */}
          {tab === 'billing' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div className="wm-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div className="wm-meta">Current status</div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 400, marginTop: 2, textTransform: 'capitalize' }}>
                    {billing.isTrialing ? trial.label : billing.plan}
                  </div>
                </div>
                <span className="wm-tag wm-tag-blue">$1/month for 3 months</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                {PLANS.filter((p) => p.key !== 'free').map((p) => {
                  const url = billing.checkoutUrls[p.key as 'starter' | 'growth' | 'agency'];
                  const hasIntro = Boolean(p.introPriceUsdMonthly && p.introMonths);
                  return (
                    <CursorSpotlight key={p.key} tone="light" className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <div style={{ fontWeight: 500 }}>{p.name}</div>
                      <div style={{ fontSize: '1.65rem', fontWeight: 300 }}>
                        {hasIntro ? `$${p.introPriceUsdMonthly}/mo` : `$${p.priceEurMonthly}/mo`}
                      </div>
                      <div className="wm-meta" style={{ fontSize: '0.76rem' }}>{p.estCostPerStoreEur}</div>
                      {url ? (
                        <a href={url} target="_blank" rel="noreferrer" className="wm-btn wm-btn-blue wm-btn-sm">
                          {hasIntro ? 'Subscribe for $1 →' : 'Choose plan →'}
                        </a>
                      ) : (
                        <Link href="/pricing" className="wm-btn wm-btn-sm">
                          {hasIntro ? 'Subscribe for $1' : 'View plan'}
                        </Link>
                      )}
                    </CursorSpotlight>
                  );
                })}
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {tab === 'settings' && (
            <div className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <div style={{ background: 'var(--wm-soft)', border: '1px solid #bbf7d0', borderRadius: 10, padding: 12 }}>
                <div className="wm-meta">Store address</div>
                <div className="wm-mono" style={{ fontSize: '0.86rem', color: 'var(--wm-blue)', marginTop: 2 }}>
                  https://{activeBiz.slug}.whoismoth.com
                </div>
              </div>

              <div>
                <label className="wm-label">Custom domain</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    className="wm-input"
                    placeholder="shop.yourbrand.com"
                    value={activeBiz.custom_domain}
                    onChange={(e) => setBusinesses((prev) => prev.map((b) => (b.id === activeBiz.id ? { ...b, custom_domain: e.target.value } : b)))}
                  />
                  <button type="button" className="wm-btn wm-btn-blue" onClick={() => updateBusinessField({ custom_domain: activeBiz.custom_domain }, 'Domain saved')}>
                    Save
                  </button>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--wm-line)', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 500, fontSize: '0.88rem' }}>Export store data</div>
                  <div className="wm-meta">Download products, orders, and configuration JSON.</div>
                </div>
                <button type="button" className="wm-btn wm-btn-sm" onClick={exportJson}>Download JSON</button>
              </div>

              <div style={{ borderTop: '1px solid #fecdd3', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                <div>
                  <div style={{ fontWeight: 500, fontSize: '0.88rem', color: 'var(--wm-bad)' }}>Delete store</div>
                  <div className="wm-meta">Press and hold to permanently remove this store.</div>
                </div>
                <HoldToConfirm onConfirm={handleDeleteStore} />
              </div>
            </div>
          )}
        </SkeletonHandoff>
      </main>

      <ToastStack items={toasts} />
    </div>
  );
}
