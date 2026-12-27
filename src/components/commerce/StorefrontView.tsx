'use client';

import { useEffect, useMemo, useState } from 'react';
import type { CommerceBusiness, CommerceOrder, CommerceProduct } from '@/lib/commerce/types.ts';
import { formatMoney } from '@/lib/commerce/types.ts';
import { InteractivePlaceholder } from '@/components/motion/MotionPrimitives.tsx';

interface CartLine {
  product: CommerceProduct;
  qty: number;
}

export type StoreSectionId = 'announcement' | 'header' | 'hero' | 'collection' | 'story' | 'footer';

export function StorefrontView({
  business,
  products,
  embedded = false,
  editorMode = false,
  activeSection,
  onSelectSection,
  onApproveProductPhoto,
}: {
  business: CommerceBusiness;
  products: CommerceProduct[];
  embedded?: boolean;
  editorMode?: boolean;
  activeSection?: StoreSectionId;
  onSelectSection?: (section: StoreSectionId) => void;
  onApproveProductPhoto?: (productId: string) => void;
}) {
  function sectionWrap(id: StoreSectionId, label: string, node: React.ReactNode) {
    if (!editorMode || !onSelectSection) return node;
    const selected = activeSection === id;
    return (
      <div
        className="wm-editor-section-wrap"
        data-selected={selected}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest('button, a, input, select, textarea')) return;
          onSelectSection(id);
        }}
        style={{ cursor: 'pointer' }}
      >
        <span className="wm-editor-section-tag">{label}</span>
        {node}
      </div>
    );
  }

  const locale = business.active_locale || 'en';
  const isDe = locale === 'de';
  const dir = business.directions_json[business.active_direction] || business.directions_json.minimal;
  const palette = {
    ...dir.palette,
    ...(business.config_json.customColors || {}),
  };

  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<CommerceProduct | null>(null);
  const [infoModal, setInfoModal] = useState<null | 'about' | 'contact' | 'faq' | 'impressum' | 'privacy' | 'terms' | 'withdrawal'>(null);
  const [consent, setConsent] = useState<'unknown' | 'granted' | 'denied'>('unknown');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderDone, setOrderDone] = useState<CommerceOrder | null>(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', street: '', city: 'Munich', postalCode: '80331', country: 'DE' });

  function track(eventType: string, productId = '') {
    if (embedded || consent !== 'granted') return;
    fetch(`/api/commerce/businesses/${business.slug}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ eventType, productId, consentGranted: true }),
    }).catch(() => {});
  }

  useEffect(() => {
    if (!embedded && consent === 'granted') {
      track('visit');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [consent, embedded]);

  const categories = useMemo(
    () => ['All', ...Array.from(new Set(products.map((p) => p.category)))],
    [products],
  );

  const visibleProducts = useMemo(() => {
    return products.filter((p) => {
      if (p.active !== 1) return false;
      if (category !== 'All' && p.category !== category) return false;
      if (search.trim()) {
        const needle = search.trim().toLowerCase();
        const t = (isDe ? p.title_de || p.title : p.title).toLowerCase();
        const d = (isDe ? p.description_de || p.description : p.description).toLowerCase();
        if (!t.includes(needle) && !d.includes(needle)) return false;
      }
      return true;
    });
  }, [products, category, search, isDe]);

  const subtotalCents = cart.reduce((sum, l) => sum + l.product.retail_price_cents * l.qty, 0);
  const freeAboveCents = Math.round((business.identity_json.freeShippingAboveEur || 65) * 100);
  const shippingCents = cart.length === 0 ? 0 : subtotalCents >= freeAboveCents ? 0 : Math.round((business.identity_json.shippingFlatEur || 4.9) * 100);
  const totalCents = subtotalCents + shippingCents;
  const vatIncludedCents = Math.round(totalCents - totalCents / 1.19);
  const cartCount = cart.reduce((n, l) => n + l.qty, 0);

  function addToCart(product: CommerceProduct) {
    setCart((prev) => {
      const idx = prev.findIndex((x) => x.product.id === product.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: Math.min(20, copy[idx].qty + 1) };
        return copy;
      }
      return [...prev, { product, qty: 1 }];
    });
    track('add_to_cart', product.id);
    setCartOpen(true);
  }

  function updateQty(productId: string, delta: number) {
    setCart((prev) =>
      prev
        .map((l) => (l.product.id === productId ? { ...l, qty: l.qty + delta } : l))
        .filter((l) => l.qty > 0),
    );
  }

  async function submitCheckout(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setCheckoutError('');
    try {
      const res = await fetch(`/api/commerce/businesses/${business.slug}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName: form.name,
          customerEmail: form.email,
          address: {
            street: form.street,
            city: form.city,
            postalCode: form.postalCode,
            country: form.country,
          },
          items: cart.map((l) => ({ product_id: l.product.id, qty: l.qty })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.order) {
        setCheckoutError(data.error || 'Could not place order.');
        setSubmitting(false);
        return;
      }
      setOrderDone(data.order);
      setCart([]);
      setCheckoutOpen(false);
    } catch {
      setCheckoutError('Network error. Please retry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      style={{
        background: palette.bg,
        color: palette.ink,
        fontFamily: dir.typography.bodyFont,
        minHeight: embedded ? 600 : '100vh',
      }}
    >
      {/* Announcement Bar */}
      {business.config_json.showAnnouncement &&
        sectionWrap(
          'announcement',
          'Announcement bar',
          <div
            style={{
              background: palette.accent,
              color: palette.accentInk,
              fontSize: '0.78rem',
              fontWeight: 500,
              textAlign: 'center',
              padding: '8px 16px',
            }}
          >
            {isDe ? business.config_json.announcementDe : business.config_json.announcementEn}
          </div>,
        )}

      {/* Store Header */}
      {sectionWrap(
        'header',
        'Header',
        <header
        style={{
          borderBottom: `1px solid ${palette.border}`,
          background: palette.surface,
          position: embedded ? 'relative' : 'sticky',
          top: 0,
          zIndex: 20,
        }}
      >
        <div
          style={{
            maxWidth: 1120,
            margin: '0 auto',
            padding: '16px 24px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
          }}
        >
          {embedded ? (
            <InteractivePlaceholder
              title="Brand mark slot"
              reason="A custom SVG wordmark and monogram built by a brand designer improves trust and memorability."
              role="Brand designer"
              effort="1–2 days"
              deliverable="SVG + dark/light logo pack"
            >
              <span
                style={{
                  fontFamily: dir.typography.displayFont,
                  fontSize: '1.35rem',
                  fontWeight: dir.layoutStyle === 'bold-cards' ? 700 : 600,
                  letterSpacing: '-0.03em',
                  color: palette.ink,
                  display: 'inline-block',
                  padding: '2px 6px',
                }}
              >
                {dir.name}
              </span>
            </InteractivePlaceholder>
          ) : (
            <span
              style={{
                fontFamily: dir.typography.displayFont,
                fontSize: '1.35rem',
                fontWeight: dir.layoutStyle === 'bold-cards' ? 700 : 600,
                letterSpacing: '-0.03em',
                color: palette.ink,
              }}
            >
              {dir.name}
            </span>
          )}

          <nav style={{ display: 'flex', gap: 18, fontSize: '0.88rem', alignItems: 'center' }}>
            <button type="button" onClick={() => setInfoModal('about')} style={linkBtn(palette.muted)}>
              {isDe ? 'Über uns' : 'About'}
            </button>
            <button type="button" onClick={() => setInfoModal('faq')} style={linkBtn(palette.muted)}>
              FAQ
            </button>
            <button type="button" onClick={() => setInfoModal('contact')} style={linkBtn(palette.muted)}>
              {isDe ? 'Kontakt' : 'Contact'}
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              style={{
                background: palette.accent,
                color: palette.accentInk,
                border: 0,
                borderRadius: dir.typography.radius,
                padding: '8px 14px',
                fontSize: '0.84rem',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {isDe ? 'Warenkorb' : 'Bag'} ({cartCount})
            </button>
          </nav>
        </div>
      </header>,
      )}

      {/* Store Hero */}
      {sectionWrap(
        'hero',
        'Hero',
        <section style={{ maxWidth: 1120, margin: '0 auto', padding: 'clamp(44px, 6vw, 72px) 24px 36px' }}>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: dir.layoutStyle === 'editorial' ? '1.15fr 0.85fr' : '1fr',
            gap: 32,
            alignItems: 'center',
            textAlign: dir.layoutStyle === 'editorial' ? 'left' : 'center',
          }}
        >
          <div>
            {!business.payments_json.connected && (
              <div
                style={{
                  display: 'inline-block',
                  fontSize: '0.72rem',
                  fontWeight: 600,
                  padding: '4px 10px',
                  borderRadius: 99,
                  background: '#fffbeb',
                  color: '#92400e',
                  border: '1px solid #fde68a',
                  marginBottom: 14,
                }}
              >
                {isDe ? 'Demo-Vorschau · Keine echte Zahlung' : 'Demo Store Preview · No live payment'}
              </div>
            )}
            <h1
              style={{
                fontFamily: dir.typography.displayFont,
                fontSize: 'clamp(2.2rem, 5vw, 3.6rem)',
                fontWeight: dir.layoutStyle === 'bold-cards' ? 700 : 400,
                lineHeight: 1.05,
                letterSpacing: '-0.03em',
                margin: '0 0 14px',
                maxWidth: dir.layoutStyle === 'editorial' ? 600 : 680,
                marginLeft: dir.layoutStyle === 'editorial' ? 0 : 'auto',
                marginRight: dir.layoutStyle === 'editorial' ? 0 : 'auto',
              }}
            >
              {isDe ? dir.heroTitleDe : dir.heroTitle}
            </h1>
            <p
              style={{
                color: palette.muted,
                fontSize: '1.02rem',
                lineHeight: 1.55,
                maxWidth: 500,
                margin: dir.layoutStyle === 'editorial' ? '0 0 24px' : '0 auto 24px',
              }}
            >
              {isDe ? dir.heroSubtitleDe : dir.heroSubtitle}
            </p>
            <a
              href="#catalog"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                background: palette.accent,
                color: palette.accentInk,
                padding: '12px 22px',
                borderRadius: dir.typography.radius,
                fontWeight: 600,
                fontSize: '0.92rem',
                textDecoration: 'none',
              }}
            >
              {isDe ? dir.ctaLabelDe : dir.ctaLabel} →
            </a>
          </div>

          {dir.layoutStyle === 'editorial' && products[0] && (
            <div style={{ borderRadius: dir.typography.radius, overflow: 'hidden', border: `1px solid ${palette.border}` }}>
              <img
                src={products[0].image_url}
                alt={products[0].title}
                referrerPolicy="no-referrer"
                style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }}
              />
            </div>
          )}
        </div>
      </section>,
      )}

      {/* Catalog */}
      {sectionWrap(
        'collection',
        'Featured collection',
        <section id="catalog" style={{ maxWidth: 1120, margin: '0 auto', padding: '16px 24px 64px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 22 }}>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                style={{
                  border: `1px solid ${category === cat ? palette.accent : palette.border}`,
                  background: category === cat ? palette.accent : palette.surface,
                  color: category === cat ? palette.accentInk : palette.ink,
                  borderRadius: dir.typography.radius,
                  padding: '6px 14px',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {cat}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isDe ? 'Produkte suchen…' : 'Search products…'}
            style={{
              padding: '8px 12px',
              borderRadius: dir.typography.radius,
              border: `1px solid ${palette.border}`,
              background: palette.surface,
              fontSize: '0.86rem',
              color: palette.ink,
              minWidth: 200,
            }}
          />
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 22 }}>
          {visibleProducts.map((p) => {
            const title = isDe ? p.title_de || p.title : p.title;
            const desc = isDe ? p.description_de || p.description : p.description;
            return (
              <article
                key={p.id}
                style={{
                  background: palette.surface,
                  border: `1px solid ${palette.border}`,
                  borderRadius: dir.typography.radius,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {embedded && p.image_is_ai === 1 && p.image_approved === 0 ? (
                  <InteractivePlaceholder
                    title="AI preview photo"
                    reason="Replace preview imagery with real product photography or confirm this matches your physical sample."
                    role="Product photographer"
                    effort="1 day"
                    deliverable="High-res studio pack"
                    onApprove={onApproveProductPhoto ? () => onApproveProductPhoto(p.id) : undefined}
                  >
                    <div
                      onClick={() => {
                        setSelectedProduct(p);
                        track('product_view', p.id);
                      }}
                      style={{ cursor: 'pointer', position: 'relative' }}
                    >
                      <img
                        src={p.image_url || '/images/travel_weekender_bag.jpg'}
                        alt={title}
                        referrerPolicy="no-referrer"
                        style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }}
                      />
                    </div>
                  </InteractivePlaceholder>
                ) : (
                  <div
                    onClick={() => {
                      setSelectedProduct(p);
                      track('product_view', p.id);
                    }}
                    style={{ cursor: 'pointer', position: 'relative' }}
                  >
                    <img
                      src={p.image_url || '/images/travel_weekender_bag.jpg'}
                      alt={title}
                      referrerPolicy="no-referrer"
                      style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }}
                    />
                    {p.image_is_ai === 1 && p.image_approved === 0 && (
                      <span
                        style={{
                          position: 'absolute',
                          bottom: 8,
                          left: 8,
                          fontSize: '0.66rem',
                          fontWeight: 600,
                          padding: '2px 7px',
                          borderRadius: 4,
                          background: 'rgba(15,23,42,0.72)',
                          color: '#fff',
                        }}
                      >
                        AI preview photo
                      </span>
                    )}
                  </div>
                )}

                <div style={{ padding: 16, flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <h3
                    onClick={() => setSelectedProduct(p)}
                    style={{
                      fontFamily: dir.typography.displayFont,
                      fontSize: '1.16rem',
                      fontWeight: dir.layoutStyle === 'bold-cards' ? 700 : 400,
                      margin: 0,
                      cursor: 'pointer',
                    }}
                  >
                    {title}
                  </h3>
                  <p style={{ fontSize: '0.84rem', color: palette.muted, lineHeight: 1.48, margin: 0, flex: 1 }}>
                    {desc}
                  </p>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, gap: 10 }}>
                    <div>
                      <div className="wm-mono" style={{ fontWeight: 600, fontSize: '1rem' }}>
                        {formatMoney(p.retail_price_cents, 'EUR', locale)}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: palette.muted }}>
                        {isDe ? 'inkl. 19 % MwSt.' : 'incl. 19% VAT'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => addToCart(p)}
                      style={{
                        background: palette.accent,
                        color: palette.accentInk,
                        border: 0,
                        borderRadius: dir.typography.radius,
                        padding: '9px 14px',
                        fontSize: '0.82rem',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {isDe ? 'In den Korb' : 'Add to bag'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>,
      )}

      {/* Story / About Band */}
      {sectionWrap(
        'story',
        'Story & FAQ',
        <section style={{ borderTop: `1px solid ${palette.border}`, maxWidth: 1120, margin: '0 auto', padding: '36px 24px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28, alignItems: 'start' }}>
            <div>
              <h2 style={{ fontFamily: dir.typography.displayFont, fontSize: '1.35rem', fontWeight: 400, margin: '0 0 8px' }}>
                {isDe ? 'Über uns' : 'About our store'}
              </h2>
              <p style={{ fontSize: '0.88rem', color: palette.muted, lineHeight: 1.55, margin: 0 }}>
                {isDe ? business.config_json.aboutDe : business.config_json.aboutEn}
              </p>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {business.config_json.faqs.slice(0, 2).map((f) => (
                <div key={f.q} style={{ borderBottom: `1px solid ${palette.border}`, paddingBottom: 10 }}>
                  <div style={{ fontSize: '0.86rem', fontWeight: 500, color: palette.ink }}>{isDe ? f.qDe : f.q}</div>
                  <div style={{ fontSize: '0.8rem', color: palette.muted, marginTop: 2 }}>{isDe ? f.aDe : f.a}</div>
                </div>
              ))}
            </div>
          </div>
        </section>,
      )}

      {/* Store Footer */}
      {sectionWrap(
        'footer',
        'Footer',
        <footer style={{ borderTop: `1px solid ${palette.border}`, background: palette.surface, padding: '28px 24px' }}>
          <div style={{ maxWidth: 1120, margin: '0 auto', display: 'flex', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap', fontSize: '0.82rem', color: palette.muted }}>
            <span>{dir.name} · {business.market_city}, {business.market_country} · {business.identity_json.deliveryWindow}</span>
            <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
              <button type="button" onClick={() => setInfoModal('impressum')} style={linkBtn(palette.muted)}>Legal notice</button>
              <button type="button" onClick={() => setInfoModal('privacy')} style={linkBtn(palette.muted)}>Privacy</button>
              <button type="button" onClick={() => setInfoModal('terms')} style={linkBtn(palette.muted)}>Terms</button>
              <button type="button" onClick={() => setInfoModal('withdrawal')} style={linkBtn(palette.muted)}>Returns</button>
            </div>
          </div>
        </footer>,
      )}

      {/* Cookie Consent Banner */}
      {!embedded && consent === 'unknown' && business.legal_drafts_json.cookieBannerEnabled && (
        <div
          style={{
            position: 'fixed',
            bottom: 16,
            left: 16,
            right: 16,
            maxWidth: 520,
            background: '#fff',
            color: '#0f172a',
            border: '1px solid #cbd5e1',
            borderRadius: 14,
            padding: 16,
            boxShadow: '0 20px 50px -18px rgba(15,23,42,0.3)',
            zIndex: 60,
          }}
        >
          <p style={{ fontSize: '0.84rem', margin: '0 0 12px', lineHeight: 1.45 }}>
            {isDe
              ? 'Wir messen Seitenaufrufe nur mit Ihrer Einwilligung.'
              : 'We only record anonymous store funnel analytics with your consent.'}
          </p>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => setConsent('granted')}
              style={{ background: '#0b1f3a', color: '#fff', border: 0, borderRadius: 8, padding: '7px 14px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' }}
            >
              {isDe ? 'Akzeptieren' : 'Accept'}
            </button>
            <button
              type="button"
              onClick={() => setConsent('denied')}
              style={{ background: '#f8fafc', color: '#334155', border: '1px solid #e2e8f0', borderRadius: 8, padding: '7px 14px', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer' }}
            >
              {isDe ? 'Ablehnen' : 'Decline'}
            </button>
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {cartOpen && (
        <div style={backdropStyle} onClick={() => setCartOpen(false)}>
          <div style={drawerStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 }}>
              <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.45rem', margin: 0 }}>
                {isDe ? 'Warenkorb' : 'Your bag'}
              </h2>
              <button type="button" onClick={() => setCartOpen(false)} style={linkBtn('#64748b')}>Close</button>
            </div>

            {cart.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: '0.9rem' }}>
                {isDe ? 'Ihr Warenkorb ist leer.' : 'Your bag is empty.'}
              </p>
            ) : (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14, flex: 1 }}>
                  {cart.map((l) => (
                    <div key={l.product.id} style={{ display: 'flex', gap: 12, alignItems: 'center', borderBottom: '1px solid #f1f5f9', paddingBottom: 12 }}>
                      <img src={l.product.image_url} alt={l.product.title} referrerPolicy="no-referrer" style={{ width: 62, height: 48, objectFit: 'cover', borderRadius: 8 }} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 600, fontSize: '0.88rem' }}>{isDe ? l.product.title_de || l.product.title : l.product.title}</div>
                        <div className="wm-mono" style={{ fontSize: '0.8rem', color: '#64748b' }}>
                          {formatMoney(l.product.retail_price_cents, 'EUR', locale)}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <button type="button" onClick={() => updateQty(l.product.id, -1)} style={qtyBtn}>−</button>
                        <span className="wm-mono" style={{ fontSize: '0.85rem', width: 20, textAlign: 'center' }}>{l.qty}</span>
                        <button type="button" onClick={() => updateQty(l.product.id, 1)} style={qtyBtn}>+</button>
                      </div>
                    </div>
                  ))}
                </div>

                <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: 14, fontSize: '0.88rem', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>{isDe ? 'Zwischensumme' : 'Subtotal'}</span>
                    <span className="wm-mono">{formatMoney(subtotalCents, 'EUR', locale)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#64748b' }}>
                    <span>{isDe ? 'Versand' : 'Shipping'}</span>
                    <span className="wm-mono">{shippingCents === 0 ? (isDe ? 'Kostenlos' : 'Free') : formatMoney(shippingCents, 'EUR', locale)}</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: '1rem', paddingTop: 6 }}>
                    <span>{isDe ? 'Gesamt' : 'Total'}</span>
                    <span className="wm-mono">{formatMoney(totalCents, 'EUR', locale)}</span>
                  </div>
                  <div style={{ fontSize: '0.75rem', color: '#64748b', marginBottom: 10 }}>
                    {isDe ? `Enthält ${formatMoney(vatIncludedCents, 'EUR', locale)} MwSt. (19 %)` : `Includes ${formatMoney(vatIncludedCents, 'EUR', locale)} VAT (19%)`}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      setCheckoutOpen(true);
                      track('checkout_start');
                    }}
                    className="wm-btn wm-btn-blue"
                    style={{ width: '100%' }}
                  >
                    {business.payments_json.connected
                      ? isDe ? 'Zur Kasse' : 'Proceed to checkout'
                      : isDe ? 'Demo-Bestellung fortsetzen' : 'Continue to Demo checkout'}
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {checkoutOpen && (
        <div style={backdropStyle} onClick={() => setCheckoutOpen(false)}>
          <form style={modalStyle} onSubmit={submitCheckout} onClick={(e) => e.stopPropagation()}>
            <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.6rem', margin: '0 0 6px' }}>
              {business.payments_json.connected ? 'Checkout' : 'Demo Checkout'}
            </h2>
            {!business.payments_json.connected && (
              <p style={{ fontSize: '0.82rem', color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '8px 10px', margin: '0 0 14px' }}>
                No card is charged. This order is saved directly into the seller’s Orders table marked Demo.
              </p>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <input className="wm-input" required placeholder="Full name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              <input className="wm-input" required type="email" placeholder="Email address" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              <input className="wm-input" required placeholder="Street & house number" value={form.street} onChange={(e) => setForm({ ...form, street: e.target.value })} />
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                <input className="wm-input" required placeholder="Postal code" value={form.postalCode} onChange={(e) => setForm({ ...form, postalCode: e.target.value })} />
                <input className="wm-input" required placeholder="City" value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} />
              </div>
            </div>
            {checkoutError && <p style={{ color: '#be123c', fontSize: '0.84rem', marginTop: 10 }}>{checkoutError}</p>}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 18 }}>
              <strong className="wm-mono">{formatMoney(totalCents, 'EUR', locale)}</strong>
              <button type="submit" disabled={submitting} className="wm-btn wm-btn-blue">
                {submitting ? 'Placing order…' : 'Confirm order'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Order Confirmation */}
      {orderDone && (
        <div style={backdropStyle} onClick={() => setOrderDone(null)}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div className="wm-tag wm-tag-ok" style={{ marginBottom: 10 }}>
              {orderDone.is_demo ? 'Demo order recorded' : 'Order confirmed'}
            </div>
            <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.65rem', margin: '0 0 8px' }}>
              Order {orderDone.order_number}
            </h2>
            <p style={{ fontSize: '0.9rem', color: '#475569', lineHeight: 1.5, margin: '0 0 18px' }}>
              Saved for {orderDone.customer_name} ({formatMoney(orderDone.total_cents, 'EUR', locale)} incl. 19% VAT). The seller can now manage fulfilment and tracking inside their dashboard.
            </p>
            <button type="button" onClick={() => setOrderDone(null)} className="wm-btn wm-btn-primary">
              Done
            </button>
          </div>
        </div>
      )}

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div style={backdropStyle} onClick={() => setSelectedProduct(null)}>
          <div style={{ ...modalStyle, maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 20 }}>
              <img
                src={selectedProduct.image_url}
                alt={selectedProduct.title}
                referrerPolicy="no-referrer"
                style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', borderRadius: 12 }}
              />
              <div>
                <h2 style={{ fontFamily: dir.typography.displayFont, fontSize: '1.5rem', margin: '0 0 8px' }}>
                  {isDe ? selectedProduct.title_de || selectedProduct.title : selectedProduct.title}
                </h2>
                <div className="wm-mono" style={{ fontSize: '1.2rem', fontWeight: 600, color: palette.accent, marginBottom: 12 }}>
                  {formatMoney(selectedProduct.retail_price_cents, 'EUR', locale)}
                </div>
                <p style={{ fontSize: '0.88rem', color: '#475569', lineHeight: 1.55, margin: '0 0 14px' }}>
                  {isDe ? selectedProduct.description_de || selectedProduct.description : selectedProduct.description}
                </p>
                <div style={{ fontSize: '0.78rem', color: '#64748b', marginBottom: 16 }}>
                  Est. delivery: {selectedProduct.delivery_days_min}–{selectedProduct.delivery_days_max} business days · incl. 19% VAT
                </div>
                <button
                  type="button"
                  onClick={() => {
                    addToCart(selectedProduct);
                    setSelectedProduct(null);
                  }}
                  className="wm-btn wm-btn-blue"
                  style={{ width: '100%' }}
                >
                  {isDe ? 'In den Warenkorb' : 'Add to bag'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Info / Legal Draft Modal */}
      {infoModal && (
        <div style={backdropStyle} onClick={() => setInfoModal(null)}>
          <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.45rem', margin: 0, textTransform: 'capitalize' }}>
                {infoModal}
              </h2>
              <button type="button" onClick={() => setInfoModal(null)} style={linkBtn('#64748b')}>Close</button>
            </div>
            {infoModal === 'about' && <p style={bodyText}>{isDe ? business.config_json.aboutDe : business.config_json.aboutEn}</p>}
            {infoModal === 'contact' && (
              <p style={bodyText}>
                {isDe ? business.config_json.contactNoteDe : business.config_json.contactNoteEn}
                {business.identity_json.email ? `\n\nEmail: ${business.identity_json.email}` : ''}
              </p>
            )}
            {infoModal === 'faq' && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {business.config_json.faqs.map((f) => (
                  <div key={f.q}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{isDe ? f.qDe : f.q}</div>
                    <div style={{ fontSize: '0.86rem', color: '#475569', lineHeight: 1.5 }}>{isDe ? f.aDe : f.a}</div>
                  </div>
                ))}
              </div>
            )}
            {infoModal === 'impressum' && <pre style={draftPre}>{business.legal_drafts_json.impressumText}</pre>}
            {infoModal === 'privacy' && <pre style={draftPre}>{business.legal_drafts_json.privacyText}</pre>}
            {infoModal === 'terms' && <pre style={draftPre}>{business.legal_drafts_json.termsText}</pre>}
            {infoModal === 'withdrawal' && <pre style={draftPre}>{business.legal_drafts_json.withdrawalText}</pre>}
          </div>
        </div>
      )}
    </div>
  );
}

const linkBtn = (color: string): React.CSSProperties => ({
  border: 0,
  background: 'transparent',
  color,
  fontSize: '0.86rem',
  fontWeight: 500,
  cursor: 'pointer',
  padding: 0,
});

const backdropStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(15, 23, 42, 0.45)',
  zIndex: 70,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
};

const drawerStyle: React.CSSProperties = {
  position: 'fixed',
  top: 0,
  right: 0,
  bottom: 0,
  width: 'min(420px, 100vw)',
  background: '#fff',
  color: '#0f172a',
  padding: 24,
  display: 'flex',
  flexDirection: 'column',
  boxShadow: '-12px 0 40px -20px rgba(15,23,42,0.35)',
};

const modalStyle: React.CSSProperties = {
  background: '#fff',
  color: '#0f172a',
  borderRadius: 18,
  padding: 26,
  width: 'min(520px, 96vw)',
  maxHeight: '86vh',
  overflowY: 'auto',
};

const qtyBtn: React.CSSProperties = {
  width: 26,
  height: 26,
  borderRadius: 6,
  border: '1px solid #cbd5e1',
  background: '#fff',
  cursor: 'pointer',
  fontWeight: 600,
};

const bodyText: React.CSSProperties = {
  fontSize: '0.9rem',
  lineHeight: 1.6,
  color: '#334155',
  whiteSpace: 'pre-wrap',
  margin: 0,
};

const draftPre: React.CSSProperties = {
  fontFamily: 'var(--wm-sans)',
  fontSize: '0.84rem',
  lineHeight: 1.55,
  color: '#334155',
  whiteSpace: 'pre-wrap',
  background: '#f8fafc',
  border: '1px solid #e2e8f0',
  borderRadius: 10,
  padding: 14,
  margin: 0,
};
