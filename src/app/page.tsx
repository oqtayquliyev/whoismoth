import { ArrowRight, Check } from 'lucide-react';
import { HeroGenerator } from '@/components/commerce/HeroGenerator.tsx';
import { LandingDataShowcase } from '@/components/charts/LandingDataShowcase.tsx';
import { Mascot } from '@/components/Mascot.tsx';
import {
  ButtonRippleMorph,
  MotionSection,
  VelocityTilt,
} from '@/components/motion/MotionPrimitives.tsx';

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
    a: 'Yes. Every new account starts with a 3-day free trial automatically, then $1/month for your first 3 months.',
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

      <LandingDataShowcase />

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
                          border: '1px solid #e4e8e4',
                          fontSize: '0.82rem',
                          color: 'var(--wm-obsidian)',
                        }}
                      >
                        {item}
                      </div>
                    ))}
                  </div>
                </div>
                <h3>1. Pick a market &amp; idea</h3>
                <p>Start with your own product or explore opportunities across 50 industries worldwide.</p>
              </div>

              <div className="wm-trio-card">
                <div className="wm-trio-visual">
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
                    {[
                      { label: 'Editorial', bg: '#070d08', fg: '#b8ff00' },
                      { label: 'Organic', bg: '#15803d', fg: '#fff' },
                      { label: 'Minimal', bg: '#fff', fg: '#070d08' },
                    ].map((d) => (
                      <VelocityTilt
                        key={d.label}
                        style={{
                          height: 100,
                          borderRadius: 11,
                          background: d.bg,
                          color: d.fg,
                          border: '1px solid #dce3dc',
                          display: 'flex',
                          alignItems: 'flex-end',
                          padding: 10,
                          fontSize: '0.74rem',
                          fontWeight: 500,
                          boxShadow: '0 6px 18px -10px rgba(7, 13, 8, 0.22)',
                        }}
                      >
                        {d.label}
                      </VelocityTilt>
                    ))}
                  </div>
                </div>
                <h3>2. Shape your store</h3>
                <p>Pick a layout direction and click any section on your live store to edit instantly.</p>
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
                        border: '1px solid #e4e8e4',
                        fontSize: '0.82rem',
                        color: 'var(--wm-obsidian)',
                      }}
                    >
                      <span>{label}</span>
                      <Check size={14} strokeWidth={2.2} color="#15803d" />
                    </div>
                  ))}
                </div>
                <h3>3. Review &amp; publish</h3>
                <p>Complete a short checklist and share your store with customers everywhere.</p>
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

      {/* Clean Dark Green-Glow CTA Banner with Mascot */}
      <section style={{ padding: '8px 0 36px' }}>
        <div className="wm-container">
          <div className="wm-cta-banner">
            <div style={{ display: 'flex', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
              <Mascot pose={8} size={86} float />
              <h2>Start your next store in minutes.</h2>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <ButtonRippleMorph
                href="/discover"
                tone="light"
                className="wm-btn"
                style={{ background: '#fff', borderColor: '#fff', color: 'var(--wm-obsidian)' }}
              >
                Explore markets
              </ButtonRippleMorph>
              <ButtonRippleMorph
                href="/signup"
                tone="dark"
                className="wm-btn wm-btn-primary"
                style={{ background: '#b8ff00', borderColor: '#b8ff00', color: '#050805' }}
              >
                <span>Start 3-day trial</span>
                <span
                  className="wm-btn-arrow"
                  style={{ background: 'rgba(5, 8, 5, 0.14)', color: '#050805' }}
                >
                  <ArrowRight size={13} strokeWidth={2} />
                </span>
              </ButtonRippleMorph>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
