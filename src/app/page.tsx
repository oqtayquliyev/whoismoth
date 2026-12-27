import Link from 'next/link';
import { HeroGenerator } from '@/components/commerce/HeroGenerator.tsx';
import {
  ButtonRippleMorph,
  CursorSpotlight,
  MotionSection,
  VelocityTilt,
} from '@/components/motion/MotionPrimitives.tsx';

function ArrowIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const SHOWCASE_STORES = [
  {
    name: 'Northline Carry',
    sub: 'Travel goods · Worldwide',
    img: '/images/travel_weekender_bag.jpg',
    alt: 'Minimal navy weekender bag on clean studio backdrop',
    href: '/discover',
  },
  {
    name: 'Fold & Pack',
    sub: 'Everyday organizers · Europe',
    img: '/images/travel_packing_cubes.jpg',
    alt: 'Compact compression packing cubes set',
    href: '/discover',
  },
  {
    name: 'Desk & Transit',
    sub: 'Portable essentials · North America',
    img: '/images/travel_tech_organizer.jpg',
    alt: 'Structured organizer pouch for daily essentials',
    href: '/discover',
  },
];

const FAQS = [
  {
    q: 'Can I build a store for any country?',
    a: 'Yes. Choose any target market, language, and currency to shape your store from the start.',
  },
  {
    q: 'What can I sell?',
    a: 'Physical goods, digital products, niche collections, local crafts, or a single flagship item.',
  },
  {
    q: 'Can I try it before paying?',
    a: 'Yes. Create and edit your full store preview for free before choosing a plan to publish.',
  },
  {
    q: 'Can I change everything later?',
    a: 'Yes. Update your name, pages, products, pricing, and layout anytime inside the visual editor.',
  },
];

export default function HomePage() {
  return (
    <>
      <HeroGenerator />

      {/* Store Showcase Gallery */}
      <section className="wm-showcase-strip" aria-label="Example stores">
        <div className="wm-container">
          <div className="wm-showcase-head">
            <h2>Every idea deserves its own look.</h2>
            <p>Each store is built around your product, audience, and market—not a cookie-cutter shell.</p>
          </div>

          <div className="wm-gallery-grid">
            {SHOWCASE_STORES.map((store) => (
              <Link key={store.name} href={store.href} className="wm-gallery-card">
                <div className="wm-gallery-img-wrap">
                  <img src={store.img} alt={store.alt} referrerPolicy="no-referrer" />
                </div>
                <div className="wm-gallery-meta">
                  <div>
                    <div className="wm-gallery-title">{store.name}</div>
                    <div className="wm-gallery-sub">{store.sub}</div>
                  </div>
                  <span style={{ color: 'rgba(255,255,255,0.6)' }}>
                    <ArrowIcon />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Dark 3-Column Feature Trio */}
      <section className="wm-shopify-band" id="how">
        <div className="wm-container">
          <div className="wm-shopify-band-head">
            <h2>Launch everywhere. Manage in one place.</h2>
            <p>From first idea to live customer orders without switching between disconnected tools.</p>
          </div>

          <div className="wm-shopify-trio">
            <CursorSpotlight className="wm-shopify-card">
              <div className="wm-shopify-card-visual" style={{ padding: 0 }}>
                <img
                  src="/images/travel_rfid_wallet.jpg"
                  alt="Minimal leather wallet product preview"
                  referrerPolicy="no-referrer"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div className="wm-shopify-card-body">
                <h3>Built for your brand</h3>
                <p>Compare three distinct store directions and customize every section live.</p>
              </div>
            </CursorSpotlight>

            <CursorSpotlight className="wm-shopify-card">
              <div className="wm-shopify-card-visual">
                <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    { step: '01', label: 'Describe your business', state: 'Done' },
                    { step: '02', label: 'Preview & refine live', state: 'Live' },
                    { step: '03', label: 'Publish & manage orders', state: 'Ready' },
                  ].map((row) => (
                    <div
                      key={row.step}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 14px',
                        borderRadius: 10,
                        background: 'rgba(255,255,255,0.05)',
                        border: '1px solid rgba(255,255,255,0.09)',
                        fontSize: '0.82rem',
                      }}
                    >
                      <span style={{ color: 'rgba(255,255,255,0.82)', fontWeight: 400 }}>
                        <span className="wm-mono" style={{ color: '#60a5fa', marginRight: 10 }}>{row.step}</span>
                        {row.label}
                      </span>
                      <span style={{ color: 'rgba(255,255,255,0.48)', fontSize: '0.74rem' }}>{row.state}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="wm-shopify-card-body">
                <h3>Simple from day one</h3>
                <p>Edit products, pricing, orders, and store pages in one calm workspace.</p>
              </div>
            </CursorSpotlight>

            <CursorSpotlight className="wm-shopify-card">
              <div className="wm-shopify-card-visual" style={{ padding: 0 }}>
                <img
                  src="/images/travel_insulated_bottle.jpg"
                  alt="Matte insulated bottle product preview"
                  referrerPolicy="no-referrer"
                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                />
              </div>
              <div className="wm-shopify-card-body">
                <h3>Ready for any market</h3>
                <p>Adapt language, currency, and local storefront details for customers anywhere.</p>
              </div>
            </CursorSpotlight>
          </div>
        </div>
      </section>

      {/* Clean White 3-Step Flow */}
      <section className="wm-section">
        <div className="wm-container">
          <MotionSection>
            <div className="wm-section-head">
              <h2>Three quiet steps to go live</h2>
              <p>Clear structure so you always know what comes next.</p>
            </div>

            <div className="wm-trio">
              <div className="wm-trio-card">
                <div className="wm-trio-visual">
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {['New York · Home goods', 'London · Pet care', 'Tokyo · Desk essentials'].map((item) => (
                      <div
                        key={item}
                        style={{
                          padding: '9px 12px',
                          borderRadius: 9,
                          background: '#fff',
                          border: '1px solid #eceef2',
                          fontSize: '0.82rem',
                          color: 'var(--wm-obsidian)',
                        }}
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
                <h3>1. Pick a market & idea</h3>
                <p>Start with your own product or explore opportunities across regions.</p>
              </div>

              <div className="wm-trio-card">
                <div className="wm-trio-visual">
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {[
                      { label: 'Editorial', bg: '#0a0f1c', fg: '#fff' },
                      { label: 'Playful', bg: '#2563eb', fg: '#fff' },
                      { label: 'Minimal', bg: '#fff', fg: '#0a0f1c' },
                    ].map((d) => (
                      <VelocityTilt
                        key={d.label}
                        style={{
                          height: 100,
                          borderRadius: 11,
                          background: d.bg,
                          color: d.fg,
                          border: '1px solid #e5e7eb',
                          display: 'flex',
                          alignItems: 'flex-end',
                          padding: 10,
                          fontSize: '0.74rem',
                          boxShadow: '0 6px 18px -10px rgba(15, 23, 42, 0.2)',
                        }}
                      >
                        {d.label}
                      </VelocityTilt>
                    ))}
                  </div>
                </div>
                <h3>2. Shape your store</h3>
                <p>See your full store live while adjusting layout, copy, and products.</p>
              </div>

              <div className="wm-trio-card">
                <div className="wm-trio-visual" style={{ gap: 8 }}>
                  {['Products ready', 'Store checked', 'Open for customers'].map((label) => (
                    <div
                      key={label}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '9px 12px',
                        borderRadius: 9,
                        background: '#fff',
                        border: '1px solid #eceef2',
                        fontSize: '0.82rem',
                        color: 'var(--wm-obsidian)',
                      }}
                    >
                      <span>{label}</span>
                      <span style={{ color: 'var(--wm-blue)' }}>✓</span>
                    </div>
                  ))}
                </div>
                <h3>3. Review & publish</h3>
                <p>Complete a short checklist and share your store with the world.</p>
              </div>
            </div>
          </MotionSection>
        </div>
      </section>

      {/* Compact FAQ */}
      <section className="wm-section" id="faq" style={{ paddingTop: 12 }}>
        <div className="wm-container" style={{ maxWidth: 720 }}>
          <div className="wm-section-head" style={{ marginBottom: 26 }}>
            <h2>Questions</h2>
          </div>

          <div style={{ borderTop: '1px solid var(--wm-line)' }}>
            {FAQS.map((f) => (
              <div key={f.q} style={{ borderBottom: '1px solid var(--wm-line)', padding: '18px 0' }}>
                <div style={{ fontWeight: 500, fontSize: '0.95rem', color: 'var(--wm-obsidian)', marginBottom: 4 }}>
                  {f.q}
                </div>
                <div style={{ fontSize: '0.88rem', fontWeight: 400, color: 'var(--wm-muted)', lineHeight: 1.5 }}>
                  {f.a}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Clean Dark CTA Banner */}
      <section style={{ padding: '8px 0 36px' }}>
        <div className="wm-container">
          <div className="wm-cta-banner">
            <h2>Start your next store in minutes.</h2>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <ButtonRippleMorph href="/discover" tone="light" className="wm-btn" style={{ background: '#fff', borderColor: '#fff', color: 'var(--wm-obsidian)' }}>
                Explore ideas
              </ButtonRippleMorph>
              <ButtonRippleMorph href="/signup" tone="dark" className="wm-btn wm-btn-primary">
                <span>Get started free</span>
                <span className="wm-btn-arrow">
                  <ArrowIcon />
                </span>
              </ButtonRippleMorph>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
