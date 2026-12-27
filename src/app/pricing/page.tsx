import Link from 'next/link';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { getSubscriptionForUser } from '@/lib/commerce/store.ts';
import { PLANS } from '@/lib/commerce/types.ts';
import { ButtonRippleMorph, CursorSpotlight } from '@/components/motion/MotionPrimitives.tsx';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Pricing',
  description: 'Simple, transparent plans for launching and running your online store.',
};

export default async function PricingPage() {
  const owner = await getOwnerContext();
  const billing = await getSubscriptionForUser(owner.userId);

  return (
    <div className="wm-container" style={{ padding: '48px clamp(16px, 3.5vw, 32px) 84px' }}>
      <div className="wm-section-head" style={{ marginBottom: 36 }}>
        <h1 className="wm-page-title" style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.5rem)', marginBottom: 10 }}>
          Simple pricing
        </h1>
        <p>Preview free. Choose a plan when you are ready to publish.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
        {PLANS.map((plan) => {
          const checkoutUrl =
            plan.key === 'free' ? '' : billing.checkoutUrls[plan.key as 'starter' | 'growth' | 'agency'];
          const highlight = plan.key === 'starter';
          return (
            <CursorSpotlight
              key={plan.key}
              tone="light"
              className="wm-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                borderColor: highlight ? 'var(--wm-blue)' : 'var(--wm-line)',
                background: highlight ? '#f8fbff' : '#fff',
              }}
            >
              <div style={{ fontSize: '0.8rem', fontWeight: 500, color: highlight ? 'var(--wm-blue)' : 'var(--wm-muted)', marginBottom: 6 }}>
                {plan.name}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
                <span style={{ fontSize: '2rem', fontWeight: 300, letterSpacing: '-0.03em', color: 'var(--wm-obsidian)' }}>
                  €{plan.priceEurMonthly}
                </span>
                <span className="wm-meta">/ mo</span>
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--wm-ink-2)', margin: '0 0 18px' }}>{plan.tagline}</p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px', display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.82rem', color: 'var(--wm-ink-2)', flex: 1 }}>
                {plan.features.map((f) => (
                  <li key={f} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--wm-blue)' }}>✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {plan.key === 'free' ? (
                <ButtonRippleMorph href="/" tone="light" className="wm-btn wm-btn-sm" style={{ width: '100%' }}>
                  Start free
                </ButtonRippleMorph>
              ) : checkoutUrl ? (
                <a href={checkoutUrl} target="_blank" rel="noreferrer" className="wm-btn wm-btn-blue wm-btn-sm" style={{ width: '100%' }}>
                  Choose {plan.name}
                </a>
              ) : (
                <ButtonRippleMorph href="/signup" tone="light" className="wm-btn wm-btn-sm" style={{ width: '100%' }}>
                  Get started
                </ButtonRippleMorph>
              )}
            </CursorSpotlight>
          );
        })}
      </div>
    </div>
  );
}
