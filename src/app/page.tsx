import Link from 'next/link';
import { ArrowRight, Check, Compass, Rocket, Store } from 'lucide-react';
import { HeroGenerator } from '@/components/commerce/HeroGenerator.tsx';
import { LandingDataShowcase } from '@/components/charts/LandingDataShowcase.tsx';
import { MotionSection } from '@/components/motion/MotionPrimitives.tsx';

const PROCESS_STEPS = [
  {
    num: '01',
    title: 'Find',
    Icon: Compass,
    auto: 'Filter opportunities by country, city, category, and trend signal.',
    input: 'Pick an opportunity or describe your own product.',
  },
  {
    num: '02',
    title: 'Build',
    Icon: Store,
    auto: 'Products, pricing bands, brand identity, page structure, and SEO generated automatically.',
    input: 'Edit any section with one click before going live.',
  },
  {
    num: '03',
    title: 'Launch',
    Icon: Rocket,
    auto: 'Store policies, sitemap, and analytics setup prepared for review.',
    input: 'Connect payments, shipping, and custom domain when ready.',
  },
];

const FAQS = [
  {
    q: 'Do I have to design the website myself?',
    a: 'No. Whoismoth automatically shapes the layout, colors, and structure around the opportunity you choose. You can still edit any section later.',
  },
  {
    q: 'Which countries are supported?',
    a: 'Explore opportunities worldwide and adapt currency, language, and shipping assumptions for your target market.',
  },
  {
    q: 'Are the demand metrics live sales figures?',
    a: 'No. Every chart labels its exact state—Observed data, Estimated, AI hypothesis, or Insufficient data—and distinguishes relative search interest from actual sales.',
  },
  {
    q: 'How does pricing work?',
    a: 'New accounts start with a 3-day free trial automatically, then $1/month for the first 3 months on Starter or Growth.',
  },
];

export default function HomePage() {
  return (
    <>
      <HeroGenerator />

      <LandingDataShowcase />

      {/* Simplified 3-Step Workflow: Find -> Build -> Launch */}
      <section className="wm-section" id="how">
        <div className="wm-container">
          <MotionSection>
            <div className="wm-section-head" style={{ textAlign: 'left', margin: '0 0 28px', maxWidth: 520 }}>
              <h2>Find. Build. Launch.</h2>
            </div>

            <div className="wm-steps-strip">
              {PROCESS_STEPS.map(({ num, title, Icon, auto, input }) => (
                <div key={num} className="wm-step-item">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span className="wm-mono" style={{ fontSize: '0.78rem', color: 'var(--wm-green)', fontWeight: 500 }}>
                      {num}
                    </span>
                    <Icon size={18} strokeWidth={1.65} color="#15803d" />
                  </div>
                  <h3 style={{ fontSize: '1.15rem', fontWeight: 500, color: 'var(--wm-obsidian)' }}>{title}</h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.84rem', color: 'var(--wm-ink-2)', lineHeight: 1.48 }}>
                    <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                      <Check size={14} color="#15803d" strokeWidth={2.2} style={{ marginTop: 3, flexShrink: 0 }} />
                      <span>{auto}</span>
                    </div>
                    <div style={{ color: 'var(--wm-muted)', fontSize: '0.78rem', paddingLeft: 22 }}>
                      Your input: {input}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </MotionSection>
        </div>
      </section>

      {/* Compact FAQ */}
      <section className="wm-section" id="faq" style={{ paddingTop: 12 }}>
        <div className="wm-container" style={{ maxWidth: 740 }}>
          <div className="wm-section-head" style={{ marginBottom: 24 }}>
            <h2>Questions</h2>
          </div>

          <div style={{ borderTop: '1px solid var(--wm-line)' }}>
            {FAQS.map((f) => (
              <div key={f.q} style={{ borderBottom: '1px solid var(--wm-line)', padding: '18px 0' }}>
                <div style={{ fontWeight: 500, fontSize: '0.95rem', color: 'var(--wm-obsidian)', marginBottom: 4 }}>
                  {f.q}
                </div>
                <div style={{ fontSize: '0.86rem', fontWeight: 400, color: 'var(--wm-muted)', lineHeight: 1.5 }}>
                  {f.a}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Clean Final CTA Banner */}
      <section style={{ padding: '8px 0 44px' }}>
        <div className="wm-container">
          <div className="wm-cta-banner">
            <div>
              <h2>One opportunity. One click. One complete business.</h2>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <Link
                href="/discover"
                className="wm-cta-solid"
                style={{
                  background: 'rgba(5, 22, 11, 0.62)',
                  color: '#ffffff',
                  border: '1px solid rgba(255, 255, 255, 0.45)',
                  boxShadow: 'none',
                }}
              >
                Explore opportunities
              </Link>
              <Link
                href="/signup"
                className="wm-cta-solid wm-cta-lime"
                style={{
                  background: '#b8ff00',
                  color: '#052010',
                  border: '1px solid #d4ff5c',
                }}
              >
                <span>Start 3-day trial</span>
                <ArrowRight size={14} strokeWidth={2} />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
