import Link from 'next/link';
import { HeroGenerator } from '@/components/commerce/HeroGenerator.tsx';
import { HowItWorksAccordion } from '@/components/commerce/HowItWorksAccordion.tsx';

function ArrowIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8h9m0 0-3.5-3.5M12.5 8 9 11.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

const FAQS = [
  {
    q: 'What does the first release cover?',
    a: 'Germany in English and German, priced in EUR, focused on travel accessories with up to 10 products per store.',
  },
  {
    q: 'Are market numbers guaranteed?',
    a: 'No. Every value is labeled Verified, Estimated, or AI hypothesis with its source and date.',
  },
  {
    q: 'Can I preview before paying?',
    a: 'Yes. Generate and customize a full storefront preview for free. Paid plans unlock publishing.',
  },
  {
    q: 'Are the generated legal pages ready to publish?',
    a: 'No. Impressum, GDPR, AGB, and withdrawal texts are drafts to review with a legal professional.',
  },
];

export default function HomePage() {
  return (
    <>
      <HeroGenerator />

      {/* Quiet scope / ecosystem row */}
      <div className="wm-scope-strip">
        <div className="wm-container wm-scope-row">
          <span>Germany (DE)</span>
          <span>EUR · 19% VAT</span>
          <span>DE / EN Stores</span>
          <span>Travel Accessories</span>
          <span>Whop Ready</span>
          <span>Draft Legal Checks</span>
        </div>
      </div>

      {/* Section 2: 3-column clarity row */}
      <section className="wm-section" id="product">
        <div className="wm-container">
          <div className="wm-section-head">
            <div className="wm-eyebrow">Built for clarity</div>
            <h2>The way launching a store should’ve worked</h2>
            <p>One focused workspace from first idea to buyer checkout.</p>
          </div>

          <div className="wm-trio">
            <div className="wm-trio-card">
              <div className="wm-trio-visual">
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {['Munich · Cabin Sets', 'Berlin · Daypacks', 'Cologne · Cube Bundles'].map((item, i) => (
                    <div
                      key={item}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '10px 12px',
                        borderRadius: 11,
                        background: '#fff',
                        border: '1px solid #e2e8f0',
                        fontSize: '0.84rem',
                        fontWeight: 600,
                        color: 'var(--wm-navy)',
                      }}
                    >
                      <span>{item}</span>
                      <span className="wm-mono" style={{ color: i === 2 ? 'var(--wm-blue)' : 'var(--wm-muted)', fontSize: '0.78rem' }}>
                        {i === 2 ? '83' : i === 0 ? '81' : '78'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <h3>Pick a market</h3>
              <p>Compare German city niches with honest Verified and Estimated labels.</p>
            </div>

            <div className="wm-trio-card">
              <div className="wm-trio-visual" style={{ alignItems: 'center' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, width: '100%' }}>
                  {[
                    { name: 'Premium', bg: '#0B1F3A', fg: '#fff' },
                    { name: 'Playful', bg: '#1D4ED8', fg: '#fff' },
                    { name: 'Minimal', bg: '#fff', fg: '#0B1F3A' },
                  ].map((d) => (
                    <div
                      key={d.name}
                      style={{
                        height: 112,
                        borderRadius: 14,
                        background: d.bg,
                        color: d.fg,
                        border: '1px solid #cbd5e1',
                        display: 'flex',
                        flexDirection: 'column',
                        justifyContent: 'flex-end',
                        padding: 10,
                        fontSize: '0.76rem',
                        fontWeight: 600,
                      }}
                    >
                      {d.name}
                    </div>
                  ))}
                </div>
              </div>
              <h3>Choose a style</h3>
              <p>Switch instantly between three distinct storefront directions.</p>
            </div>

            <div className="wm-trio-card">
              <div className="wm-trio-visual" style={{ gap: 8 }}>
                {[
                  { label: 'Catalog & sample check', ok: true },
                  { label: '19% VAT net margin', ok: true },
                  { label: 'Impressum & GDPR draft', ok: false },
                ].map((row) => (
                  <div
                    key={row.label}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '10px 12px',
                      borderRadius: 11,
                      background: row.ok ? 'var(--wm-soft)' : '#fff',
                      border: `1px solid ${row.ok ? '#bfdbfe' : '#e2e8f0'}`,
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      color: 'var(--wm-navy)',
                    }}
                  >
                    <span>{row.label}</span>
                    <span style={{ color: row.ok ? 'var(--wm-blue)' : 'var(--wm-muted)' }}>{row.ok ? '✓' : 'Draft'}</span>
                  </div>
                ))}
              </div>
              <h3>Approve & launch</h3>
              <p>Complete one short readiness checklist before going live.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Alternating feature rows (matching Cliento rhythm) */}
      <section className="wm-section" style={{ paddingTop: 24 }}>
        <div className="wm-container">
          <div className="wm-section-head">
            <div className="wm-eyebrow">Core features</div>
            <h2>Built for sellers, not developers</h2>
            <p>Clear structure for products, margins, localization, and orders.</p>
          </div>

          <div className="wm-alt-list">
            <div className="wm-alt-row">
              <div className="wm-alt-visual dark">
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#94a3b8', marginBottom: 16 }}>
                  <span>Store styles</span>
                  <span>Ready to switch</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {[
                    { name: 'Isarline Atelier', bg: '#1e293b', fg: '#fff' },
                    { name: 'Isarline Go', bg: '#1d4ed8', fg: '#fff' },
                    { name: 'Isarline Minimal', bg: '#fff', fg: '#0b1f3a' },
                  ].map((s) => (
                    <div
                      key={s.name}
                      style={{
                        padding: '16px 18px',
                        borderRadius: 14,
                        background: s.bg,
                        color: s.fg,
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        fontFamily: 'var(--wm-serif)',
                        fontSize: '1.25rem',
                      }}
                    >
                      <span>{s.name}</span>
                      <ArrowIcon />
                    </div>
                  ))}
                </div>
              </div>
              <div className="wm-alt-copy">
                <h3>Three distinct brand directions</h3>
                <p>Every prompt builds three complete looks with separate palettes, typography, and audience positioning.</p>
                <div className="wm-big-metric">3</div>
                <div className="wm-big-metric-label">Store styles generated per idea</div>
              </div>
            </div>

            <div className="wm-alt-row rev">
              <div className="wm-alt-visual blue">
                <div style={{ background: '#0a1424', borderRadius: 16, padding: 18, marginBottom: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#93c5fd', marginBottom: 10 }}>
                    <span>Build progress</span>
                    <span className="wm-mono">12 / 12</span>
                  </div>
                  <div style={{ height: 6, background: '#1e3a5f', borderRadius: 99, overflow: 'hidden' }}>
                    <div style={{ width: '100%', height: '100%', background: '#60a5fa' }} />
                  </div>
                </div>
                <div style={{ background: '#fff', color: 'var(--wm-navy)', borderRadius: 16, padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {['Regional check saved', 'DE & EN copy localized', 'SEO sitemap generated'].map((line) => (
                    <div key={line} style={{ fontSize: '0.88rem', fontWeight: 600, display: 'flex', justifyContent: 'space-between' }}>
                      <span>{line}</span>
                      <span style={{ color: 'var(--wm-blue)' }}>Done</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="wm-alt-copy">
                <h3>Resumable step-by-step build</h3>
                <p>No fake spinners. Each of the twelve steps saves to your database and resumes if interrupted.</p>
                <div className="wm-big-metric">12</div>
                <div className="wm-big-metric-label">Saved checkpoints per store</div>
              </div>
            </div>

            <div className="wm-alt-row">
              <div className="wm-alt-visual">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 16 }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--wm-muted)' }}>Weekender Cabin Bag</span>
                  <span className="wm-mono" style={{ fontSize: '1.35rem', fontWeight: 600, color: 'var(--wm-navy)' }}>€79.00</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.86rem' }}>
                  {[
                    ['VAT (19% DE)', '− €12.61'],
                    ['Supplier + shipping', '− €30.40'],
                    ['Fees + returns + ads', '− €15.20'],
                    ['Net profit', '€20.79 (26.3%)'],
                  ].map(([k, v], idx) => (
                    <div
                      key={k}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        paddingTop: idx === 3 ? 10 : 0,
                        borderTop: idx === 3 ? '1px solid var(--wm-line)' : '0',
                        fontWeight: idx === 3 ? 700 : 500,
                        color: idx === 3 ? 'var(--wm-blue)' : 'var(--wm-ink-2)',
                      }}
                    >
                      <span>{k}</span>
                      <span className="wm-mono">{v}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="wm-alt-copy">
                <h3>Honest net margins after VAT</h3>
                <p>See real profit after supplier cost, shipping, German VAT, payment fees, returns, and ads.</p>
                <div className="wm-big-metric">10</div>
                <div className="wm-big-metric-label">Focused products per v1 store</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Dark Navy Bento Band */}
      <section className="wm-dark-band">
        <div className="wm-container">
          <div className="wm-section-head">
            <div className="wm-eyebrow">Store essentials</div>
            <h2>Everything your store needs — in one place</h2>
            <p>Designed from reusable blocks so every storefront stays fast and reliable.</p>
          </div>

          <div className="wm-bento">
            <div className="wm-bento-card photo">
              <img
                src="/images/travel_weekender_bag.jpg"
                alt="Studio photo of a navy weekender cabin bag"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="wm-bento-card white">
              <div>
                <h3>Culturally localized</h3>
                <p>Native German and English storefront copy, EUR pricing, and EU delivery notes.</p>
              </div>
              <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--wm-blue)' }}>DE · EN · EUR</div>
            </div>

            <div className="wm-bento-card blue">
              <div className="wm-bento-num">19%</div>
              <div>
                <h3>German VAT aware</h3>
                <p>End prices show statutory VAT cleanly in cart, checkout, and margin math.</p>
              </div>
            </div>

            <div className="wm-bento-card white">
              <div>
                <h3>Manual fulfilment</h3>
                <p>Track stock, orders, carriers, tracking numbers, and refunds from one table.</p>
              </div>
            </div>

            <div className="wm-bento-card blue">
              <div>
                <h3>Draft legal suite</h3>
                <p>Impressum, GDPR, AGB, Widerrufsbelehrung, GPSR, and VerpackG checklist items.</p>
              </div>
            </div>

            <div className="wm-bento-card white">
              <div>
                <h3>Consent-aware funnel</h3>
                <p>Visit, product view, add to cart, and purchase tracked only with buyer consent.</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Before -> After Hub Diagram */}
      <section className="wm-section">
        <div className="wm-container">
          <div className="wm-section-head">
            <div className="wm-eyebrow">Before → After</div>
            <h2>From scattered tools to one clean store</h2>
            <p>Replace disconnected spreadsheets and guesswork with one structured flow.</p>
          </div>

          <div className="wm-hub-grid">
            <div className="wm-hub-chaos">
              {['Spreadsheets', 'Theme fixes', 'Suppliers', 'VAT math', 'SEO tags', 'Legal drafts'].map((t) => (
                <span key={t} className="wm-hub-chip">
                  {t}
                </span>
              ))}
            </div>

            <div className="wm-hub-center">
              <span>whoismoth</span>
            </div>

            <div className="wm-hub-outputs">
              {['Storefront & cart', 'Unit economics', 'DE / EN copy', 'Orders & tracking', 'Readiness checklist'].map((t) => (
                <div key={t} className="wm-hub-out">
                  <span className="wm-hub-dot" />
                  <span>{t}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Mobile Storefront Showcase */}
      <section className="wm-mobile-band">
        <div className="wm-container">
          <div className="wm-section-head" style={{ marginBottom: 42 }}>
            <div className="wm-eyebrow">Mobile-ready</div>
            <h2>Your storefront, ready on every phone</h2>
            <p>Fast checkout and clean product photography out of the box.</p>
          </div>

          <div className="wm-phone-wrap">
            <span className="wm-float-tag" style={{ top: 44, left: 10 }}>
              3 brand directions
            </span>
            <span className="wm-float-tag" style={{ top: 132, left: -12 }}>
              DE / EN switcher
            </span>
            <span className="wm-float-tag" style={{ top: 68, right: 12 }}>
              Cart & Demo checkout
            </span>
            <span className="wm-float-tag" style={{ top: 170, right: -8 }}>
              19% VAT included
            </span>

            <div className="wm-phone-frame">
              <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid #f1f5f9', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.05rem', color: 'var(--wm-navy)' }}>Isarline</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 600, color: 'var(--wm-muted)' }}>Bag (1)</span>
              </div>
              <img
                src="/images/travel_packing_cubes.jpg"
                alt="Compression packing cubes travel set preview"
                referrerPolicy="no-referrer"
                style={{ width: '100%', aspectRatio: '4 / 3', objectFit: 'cover', display: 'block' }}
              />
              <div style={{ padding: '16px 16px 26px', textAlign: 'left' }}>
                <div style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.22rem', color: 'var(--wm-navy)', marginBottom: 4 }}>
                  Compression Packing Cubes
                </div>
                <div className="wm-mono" style={{ fontSize: '0.92rem', color: 'var(--wm-blue)', fontWeight: 600, marginBottom: 14 }}>
                  €34.00 · incl. VAT
                </div>
                <div style={{ background: 'var(--wm-navy)', color: '#fff', textAlign: 'center', padding: '10px', borderRadius: 10, fontSize: '0.84rem', fontWeight: 600 }}>
                  Add to bag
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 7: How it works accordion */}
      <section className="wm-section" id="how-it-works">
        <div className="wm-container">
          <div className="wm-section-head">
            <div className="wm-eyebrow">How it works</div>
            <h2>Simple workflow built for clarity</h2>
            <p>Go from a single sentence to a reviewable storefront.</p>
          </div>

          <HowItWorksAccordion />
        </div>
      </section>

      {/* Compact FAQ */}
      <section className="wm-section" id="faq" style={{ paddingTop: 12 }}>
        <div className="wm-container" style={{ maxWidth: 780 }}>
          <div className="wm-section-head" style={{ marginBottom: 32 }}>
            <div className="wm-eyebrow">FAQ</div>
            <h2>Short answers</h2>
          </div>

          <div style={{ borderTop: '1px solid var(--wm-line)' }}>
            {FAQS.map((f) => (
              <div key={f.q} style={{ borderBottom: '1px solid var(--wm-line)', padding: '20px 0' }}>
                <div style={{ fontWeight: 600, fontSize: '1rem', color: 'var(--wm-navy)', marginBottom: 6 }}>
                  {f.q}
                </div>
                <div style={{ fontSize: '0.92rem', color: 'var(--wm-muted)', lineHeight: 1.55 }}>{f.a}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Final Dark CTA Banner */}
      <section style={{ padding: '16px 0 12px' }}>
        <div className="wm-container">
          <div className="wm-cta-banner">
            <h2>Launch your first store in minutes</h2>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <Link href="/discover" className="wm-btn" style={{ background: '#fff', borderColor: '#fff', color: 'var(--wm-navy)' }}>
                Explore markets
              </Link>
              <Link href="/signup" className="wm-btn wm-btn-primary" style={{ background: 'var(--wm-blue)', borderColor: 'var(--wm-blue)' }}>
                <span>Start free preview</span>
                <span className="wm-btn-arrow" style={{ background: 'var(--wm-navy)' }}>
                  <ArrowIcon />
                </span>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
