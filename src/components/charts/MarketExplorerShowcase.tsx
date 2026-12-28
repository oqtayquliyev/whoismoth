'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Bookmark,
  Calendar,
  ChevronRight,
  Compass,
  FileSearch,
  Info,
  MoreHorizontal,
  Package,
  Search,
  ShoppingCart,
  Store,
  Tag,
  TrendingUp,
} from 'lucide-react';

type ExplorerTab = 'stores' | 'products' | 'research';

function MiniSparkline({ points, id }: { points: number[]; id: string }) {
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(1, max - min);
  const w = 104;
  const h = 34;
  const coords = points.map((p, i) => {
    const x = (i / Math.max(1, points.length - 1)) * w;
    const y = h - 4 - ((p - min) / span) * (h - 8);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = `M ${coords.join(' L ')}`;
  const area = `${line} L ${w},${h} L 0,${h} Z`;
  const gradId = `sp-${id}`;
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} aria-hidden="true" style={{ overflow: 'visible', display: 'block' }}>
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#16a34a" stopOpacity="0.24" />
          <stop offset="100%" stopColor="#16a34a" stopOpacity="0.01" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${gradId})`} />
      <path d={line} fill="none" stroke="#15803d" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const STORE_ROWS = [
  {
    id: 'home-org',
    name: 'Compact Kitchen Systems',
    domain: 'kitchen-systems · DE',
    initials: 'CK',
    since: 'Berlin · Estimated model',
    thumbs: ['/images/travel_packing_cubes.jpg', '/images/travel_tech_organizer.jpg', '/images/travel_insulated_bottle.jpg'],
    countLabel: '8 concepts',
    subNote: 'Home & Kitchen',
    spark: [34, 42, 38, 56, 62, 58, 70, 68, 78, 84],
    band: '€24–€58',
    margin: '~51% est.',
    score: '80',
    href: '/opportunities/ber-kitchen-storage',
  },
  {
    id: 'pet-gear',
    name: 'Urban Pet Travel Goods',
    domain: 'pet-travel · GB',
    initials: 'PT',
    since: 'London · Estimated model',
    thumbs: ['/images/travel_insulated_bottle.jpg', '/images/travel_backpack.jpg', '/images/travel_packing_cubes.jpg'],
    countLabel: '9 concepts',
    subNote: 'Pet Care',
    spark: [28, 30, 36, 44, 52, 60, 68, 76, 82, 88],
    band: '£18–£52',
    margin: '~58% est.',
    score: '84',
    href: '/opportunities/lon-pet-travel',
  },
  {
    id: 'desk-mod',
    name: 'Commuter Desk Organizers',
    domain: 'desk-systems · CA',
    initials: 'CD',
    since: 'Toronto · Estimated model',
    thumbs: ['/images/travel_tech_organizer.jpg', '/images/travel_rfid_wallet.jpg', '/images/travel_backpack.jpg'],
    countLabel: '7 concepts',
    subNote: 'Desk & Tech',
    spark: [40, 44, 46, 52, 50, 64, 62, 68, 72, 79],
    band: 'C$35–85',
    margin: '~49% est.',
    score: '79',
    href: '/opportunities/tor-desk-organization',
  },
  {
    id: 'travel-pack',
    name: 'Modular Transit Gear',
    domain: 'transit-gear · DE',
    initials: 'MT',
    since: 'Munich · Estimated model',
    thumbs: ['/images/travel_backpack.jpg', '/images/travel_packing_cubes.jpg', '/images/travel_rfid_wallet.jpg'],
    countLabel: '10 concepts',
    subNote: 'Transit & Travel',
    spark: [22, 26, 38, 52, 66, 78, 86, 82, 74, 80],
    band: '€29–€65',
    margin: '~54% est.',
    score: '82',
    href: '/opportunities/muc-travel-accessories',
  },
];

const PRODUCT_ROWS = [
  {
    id: 'p1',
    title: 'Modular Compression Packing Cube Set (4 pcs)',
    source: 'EU benchmark · Travel',
    meta: 'Preview sample · 4–8d ship',
    img: '/images/travel_packing_cubes.jpg',
    price: '€34.90',
    band: '~54% gross est.',
    index: '84',
    spark: [42, 48, 55, 68, 82, 90, 86, 78],
  },
  {
    id: 'p2',
    title: 'Weather-Sealed Tech Organizer Pouch',
    source: 'EU benchmark · Desk & Tech',
    meta: 'Preview sample · 4–8d ship',
    img: '/images/travel_tech_organizer.jpg',
    price: '€29.50',
    band: '~51% gross est.',
    index: '81',
    spark: [38, 42, 46, 54, 62, 68, 76, 81],
  },
  {
    id: 'p3',
    title: 'Double-Wall Insulated Travel Flask (600 ml)',
    source: 'EU benchmark · Hydration',
    meta: 'Preview sample · 4–8d ship',
    img: '/images/travel_insulated_bottle.jpg',
    price: '€26.00',
    band: '~56% gross est.',
    index: '79',
    spark: [30, 34, 48, 58, 66, 70, 74, 79],
  },
];

const SIGNAL_CARDS = [
  {
    initials: 'HK',
    title: 'Home & Kitchen',
    sub: 'Europe & North America',
    metric: '80',
    label: 'Est. opportunity score',
    delta: '+12 pts',
    foot: 'Estimated · ~51% gross band',
    featured: false,
  },
  {
    initials: 'PC',
    title: 'Pet Care Travel',
    sub: 'United Kingdom & EU',
    metric: '84',
    label: 'Est. opportunity score',
    delta: '+18 pts',
    foot: 'Estimated · ~58% gross band',
    featured: true,
  },
  {
    initials: 'TT',
    title: 'Transit & Travel',
    sub: 'Germany & Western EU',
    metric: '82',
    label: 'Est. opportunity score',
    delta: '+14 pts',
    foot: 'Estimated · ~54% gross band',
    featured: false,
  },
];

export function MarketExplorerShowcase() {
  const [activeTab, setActiveTab] = useState<ExplorerTab>('stores');
  const [quickFilter, setQuickFilter] = useState<'all' | 'fast' | 'new' | 'focused'>('fast');
  const [searchText, setSearchText] = useState('');

  const filteredProducts = PRODUCT_ROWS.filter((p) =>
    !searchText.trim() ? true : p.title.toLowerCase().includes(searchText.trim().toLowerCase()),
  );

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28, marginTop: 28 }}>
      {/* Screenshot 1 & 3 Inspired: Dark emerald dotted matrix container around crisp white explorer table */}
      <div
        style={{
          borderRadius: 24,
          padding: 'clamp(16px, 3vw, 28px)',
          background:
            'radial-gradient(640px 260px at 50% 0%, rgba(184,255,0,0.12), transparent 62%), radial-gradient(circle, rgba(34,197,94,0.16) 1px, transparent 1px), #050805',
          backgroundSize: 'auto, 18px 18px, auto',
          boxShadow: '0 24px 60px rgba(5,8,5,0.28)',
        }}
      >
        {/* Top Floating Pill Tab Switcher */}
        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <div
            role="tablist"
            aria-label="Research view switcher"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
              padding: 4,
              borderRadius: 999,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
            }}
          >
            {[
              { key: 'stores' as const, label: 'Storefronts', Icon: Store },
              { key: 'products' as const, label: 'Products', Icon: Package },
              { key: 'research' as const, label: 'Trends', Icon: FileSearch },
            ].map(({ key, label, Icon }) => {
              const isAct = activeTab === key;
              return (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={isAct}
                  onClick={() => setActiveTab(key)}
                  style={{
                    border: 0,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '8px 16px',
                    borderRadius: 999,
                    fontSize: '0.82rem',
                    fontWeight: 500,
                    background: isAct ? '#ffffff' : 'transparent',
                    color: isAct ? '#050805' : 'rgba(255,255,255,0.8)',
                    transition: 'all 160ms ease',
                  }}
                >
                  <Icon size={14} strokeWidth={1.8} color={isAct ? '#15803d' : 'currentColor'} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Crisp White Rounded Explorer Table */}
        <div style={{ background: '#ffffff', borderRadius: 18, overflow: 'hidden', color: '#050805' }}>
          {activeTab === 'products' && (
            <div style={{ padding: '14px 18px', borderBottom: '1px solid #eef2ee', display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, background: '#f5f7f5', borderRadius: 10, padding: '9px 12px' }}>
                <Search size={15} color="#64748b" />
                <input
                  value={searchText}
                  onChange={(e) => setSearchText(e.target.value)}
                  placeholder="Search travel bags, desk trays, pet gear…"
                  style={{ border: 0, background: 'transparent', width: '100%', fontSize: '0.84rem', outline: 'none', color: '#050805' }}
                />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  {[
                    { k: 'all' as const, label: 'All concepts', Icon: Compass },
                    { k: 'fast' as const, label: 'Fast movers', Icon: TrendingUp },
                    { k: 'new' as const, label: 'Recent updates', Icon: Calendar },
                    { k: 'focused' as const, label: 'Focused catalogs', Icon: Store },
                  ].map(({ k, label, Icon }) => {
                    const active = quickFilter === k;
                    return (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setQuickFilter(k)}
                        style={{
                          border: active ? '1px solid rgba(21,128,61,0.3)' : '1px solid transparent',
                          background: active ? 'rgba(21,128,61,0.09)' : 'transparent',
                          color: active ? '#15803d' : '#475569',
                          borderRadius: 8,
                          padding: '5px 10px',
                          fontSize: '0.75rem',
                          fontWeight: active ? 500 : 400,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          cursor: 'pointer',
                        }}
                      >
                        <Icon size={12} />
                        <span>{label}</span>
                      </button>
                    );
                  })}
                </div>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Showing <strong style={{ color: '#050805' }}>{filteredProducts.length}</strong> sample concepts (Estimated)</span>
              </div>
            </div>
          )}

          <div style={{ overflowX: 'auto' }}>
            {activeTab === 'stores' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 740 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #eef2ee', fontSize: '0.73rem', color: '#64748b', textAlign: 'left' }}>
                    <th style={{ padding: '13px 18px', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Store size={12} /> Concept</span></th>
                    <th style={{ padding: '13px 12px', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Package size={12} /> Sample items</span></th>
                    <th style={{ padding: '13px 12px', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><TrendingUp size={12} /> Est. interest</span></th>
                    <th style={{ padding: '13px 12px', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Tag size={12} /> Price band <Info size={11} /></span></th>
                    <th style={{ padding: '13px 12px', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><ShoppingCart size={12} /> Est. margin</span></th>
                    <th style={{ padding: '13px 18px', fontWeight: 500, textAlign: 'right' }}>Score</th>
                  </tr>
                </thead>
                <tbody>
                  {STORE_ROWS.map((row) => (
                    <tr key={row.id} style={{ borderBottom: '1px solid #f2f5f2' }}>
                      <td style={{ padding: '14px 18px' }}>
                        <Link href={row.href} style={{ display: 'flex', alignItems: 'center', gap: 11, textDecoration: 'none', color: '#050805' }}>
                          <span style={{ width: 38, height: 38, borderRadius: 10, border: '1px solid #e4eae4', display: 'grid', placeItems: 'center', fontWeight: 600, fontSize: '0.74rem', background: '#fafcfa', flexShrink: 0 }}>
                            {row.initials}
                          </span>
                          <div>
                            <div style={{ fontWeight: 500, fontSize: '0.86rem' }}>{row.name}</div>
                            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{row.domain} · {row.since}</div>
                          </div>
                        </Link>
                      </td>
                      <td style={{ padding: '14px 12px' }}>
                        <div style={{ display: 'flex', gap: 5, marginBottom: 4 }}>
                          {row.thumbs.map((src, idx) => (
                            <img key={idx} src={src} alt="" style={{ width: 36, height: 36, borderRadius: 7, objectFit: 'cover', background: '#f1f5f1' }} />
                          ))}
                        </div>
                        <div style={{ fontSize: '0.68rem', color: '#64748b' }}><strong style={{ color: '#050805' }}>{row.countLabel}</strong> · {row.subNote}</div>
                      </td>
                      <td style={{ padding: '14px 12px' }}>
                        <MiniSparkline points={row.spark} id={row.id} />
                      </td>
                      <td style={{ padding: '14px 12px', fontSize: '0.83rem', fontWeight: 500 }} className="wm-mono">{row.band}</td>
                      <td style={{ padding: '14px 12px', fontSize: '0.82rem', color: '#15803d', fontWeight: 500 }}>{row.margin}</td>
                      <td style={{ padding: '14px 18px', textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10 }}>
                          <span className="wm-mono" style={{ fontWeight: 600, fontSize: '0.88rem' }}>{row.score}</span>
                          <Bookmark size={14} color="#94a3b8" />
                          <MoreHorizontal size={14} color="#94a3b8" />
                          <Link href={row.href} aria-label={`Inspect ${row.name}`} style={{ color: '#475569', display: 'inline-flex' }}>
                            <ChevronRight size={15} />
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'products' && (
              <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 660 }}>
                <thead>
                  <tr style={{ borderBottom: '1px solid #eef2ee', fontSize: '0.73rem', color: '#64748b', textAlign: 'left' }}>
                    <th style={{ padding: '12px 18px', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Package size={12} /> Product</span></th>
                    <th style={{ padding: '12px 12px', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><Tag size={12} /> Est. retail</span></th>
                    <th style={{ padding: '12px 12px', fontWeight: 500 }}><span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}><TrendingUp size={12} /> Trend shape</span></th>
                    <th style={{ padding: '12px 18px', fontWeight: 500, textAlign: 'right' }}>Margin est.</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredProducts.map((p) => (
                    <tr key={p.id} style={{ borderBottom: '1px solid #f2f5f2' }}>
                      <td style={{ padding: '12px 18px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
                          <img src={p.img} alt={p.title} style={{ width: 46, height: 46, borderRadius: 9, objectFit: 'cover', background: '#f1f5f1' }} />
                          <div>
                            <div style={{ fontWeight: 500, fontSize: '0.86rem' }}>{p.title}</div>
                            <div style={{ fontSize: '0.72rem', color: '#64748b' }}>{p.source} · {p.meta}</div>
                          </div>
                        </div>
                      </td>
                      <td style={{ padding: '12px 12px', fontSize: '0.84rem', fontWeight: 500 }} className="wm-mono">{p.price}</td>
                      <td style={{ padding: '12px 12px' }}><MiniSparkline points={p.spark} id={p.id} /></td>
                      <td style={{ padding: '12px 18px', textAlign: 'right', fontSize: '0.82rem', color: '#15803d', fontWeight: 500 }}>{p.band}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}

            {activeTab === 'research' && (
              <div style={{ padding: '26px 24px', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                {[
                  { title: 'Relative search interest', note: 'Tracked on a normalized 0–100 scale per region, never presented as confirmed sales.' },
                  { title: 'Landed cost modeling', note: 'Blends unit estimate, shipping, duties, tax, and handling buffers before launch.' },
                  { title: 'Design assembly', note: 'Every generated storefront adapts layout, buttons, cards, and copy to the chosen niche.' },
                ].map((c) => (
                  <div key={c.title} style={{ padding: 16, borderRadius: 12, background: '#f6f9f6' }}>
                    <div style={{ fontWeight: 500, fontSize: '0.9rem', marginBottom: 4 }}>{c.title}</div>
                    <div style={{ fontSize: '0.78rem', color: '#475569', lineHeight: 1.5 }}>{c.note}</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginTop: 12, padding: '0 6px', fontSize: '0.73rem', color: 'rgba(230,238,230,0.64)' }}>
          <span>All figures above are <strong style={{ color: '#b8ff00', fontWeight: 500 }}>Estimated benchmarks</strong> — not live sales or verified revenue.</span>
          <Link href="/opportunities" style={{ color: '#b8ff00', textDecoration: 'none', fontWeight: 500 }}>Open full explorer →</Link>
        </div>
      </div>

      {/* Screenshot 2 Inspired: Dark Obsidian 3-Card Signal Spotlight */}
      <div
        style={{
          borderRadius: 24,
          padding: '44px clamp(20px, 4vw, 44px)',
          background:
            'radial-gradient(640px 280px at 50% 42%, rgba(21,128,61,0.34), transparent 68%), #050805',
          color: '#fff',
          textAlign: 'center',
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(255,255,255,0.06)',
            border: '1px solid rgba(255,255,255,0.12)',
            fontSize: '0.73rem',
            marginBottom: 14,
          }}
        >
          <span className="wm-mono" style={{ color: '#b8ff00', fontWeight: 600 }}>02</span>
          <span style={{ color: 'rgba(255,255,255,0.78)' }}>Spot strong niches before you launch</span>
        </div>

        <h3 style={{ fontSize: 'clamp(1.6rem, 3vw, 2.35rem)', fontWeight: 300, letterSpacing: '-0.025em', margin: '0 0 28px' }}>
          Categories with <span style={{ color: '#b8ff00', fontWeight: 400 }}>clear headroom.</span>
        </h3>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 16, maxWidth: 880, margin: '0 auto', alignItems: 'center' }}>
          {SIGNAL_CARDS.map((card) => (
            <div
              key={card.title}
              style={{
                textAlign: 'left',
                borderRadius: 16,
                padding: card.featured ? '24px 22px' : '20px 18px',
                background: card.featured ? 'rgba(18,32,20,0.88)' : 'rgba(255,255,255,0.04)',
                border: card.featured ? '1px solid rgba(184,255,0,0.42)' : '1px solid rgba(255,255,255,0.1)',
                boxShadow: card.featured ? '0 18px 46px rgba(21,128,61,0.28)' : 'none',
                transform: card.featured ? 'scale(1.03)' : 'none',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 11, marginBottom: 16 }}>
                <span style={{ width: 40, height: 40, borderRadius: 999, background: card.featured ? '#b8ff00' : 'rgba(255,255,255,0.12)', color: card.featured ? '#050805' : '#fff', display: 'grid', placeItems: 'center', fontWeight: 600, fontSize: '0.8rem' }}>
                  {card.initials}
                </span>
                <div>
                  <div style={{ fontWeight: 500, fontSize: '0.94rem' }}>{card.title}</div>
                  <div style={{ fontSize: '0.73rem', color: 'rgba(255,255,255,0.58)' }}>{card.sub}</div>
                </div>
              </div>
              <div style={{ borderTop: '1px solid rgba(255,255,255,0.09)', paddingTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <div>
                  <div style={{ fontSize: '0.68rem', color: 'rgba(255,255,255,0.54)' }}>{card.label}</div>
                  <div className="wm-mono" style={{ fontSize: '1.85rem', fontWeight: 500, lineHeight: 1.15 }}>{card.metric}</div>
                </div>
                <div style={{ fontSize: '0.78rem', color: '#4ade80', fontWeight: 500 }}>▲ {card.delta}</div>
              </div>
              <div style={{ fontSize: '0.7rem', color: 'rgba(255,255,255,0.5)', marginTop: 10 }}>{card.foot}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
