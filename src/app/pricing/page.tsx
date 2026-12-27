import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { getSubscriptionForUser } from '@/lib/commerce/store.ts';
import { PLANS, formatTrialRemaining } from '@/lib/commerce/types.ts';
import { ButtonRippleMorph, CursorSpotlight } from '@/components/motion/MotionPrimitives.tsx';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Pricing',
  description: 'Start with a 3-day free trial, then $1/month for your first 3 months.',
};

export default async function PricingPage() {
  const owner = await getOwnerContext();
  const billing = await getSubscriptionForUser(owner.userId);
  const trial = formatTrialRemaining(billing.trialEndsAt);

  return (
    <div className="wm-container" style={{ padding: '48px clamp(16px, 3.5vw, 32px) 84px' }}>
      <div className="wm-section-head" style={{ marginBottom: 24 }}>
        <h1 className="wm-page-title" style={{ fontSize: 'clamp(1.85rem, 3.6vw, 2.5rem)', marginBottom: 10 }}>
          Start free. Pay $1 for 3 months.
        </h1>
        <p>Every new account starts with a 3-day free trial automatically. Upgrade for $1/month for your first 3 months.</p>
      </div>

      {/* Active Trial Pill Strip */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          marginBottom: 30,
        }}
      >
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            padding: '8px 16px',
            borderRadius: 999,
            background: '#eff6ff',
            border: '1px solid #bfdbfe',
            fontSize: '0.82rem',
            color: '#1e3a8a',
          }}
        >
          <span
            aria-hidden="true"
            style={{ width: 7, height: 7, borderRadius: 999, background: '#2563eb' }}
          />
          <span>
            {owner.userId && billing.isTrialing
              ? `${trial.label} · Then $1/month for 3 months`
              : '3-day free trial included automatically on signup'}
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 14 }}>
        {PLANS.map((plan) => {
          const checkoutUrl =
            plan.key === 'free' ? '' : billing.checkoutUrls[plan.key as 'starter' | 'growth' | 'agency'];
          const highlight = plan.key === 'starter';
          const hasIntro = Boolean(plan.introPriceUsdMonthly && plan.introMonths);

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
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div style={{ fontSize: '0.82rem', fontWeight: 500, color: highlight ? 'var(--wm-blue)' : 'var(--wm-muted)' }}>
                  {plan.name}
                </div>
                {hasIntro && (
                  <span className="wm-tag wm-tag-blue" style={{ fontSize: '0.68rem' }}>
                    $1 / 3 mo
                  </span>
                )}
              </div>

              {hasIntro ? (
                <div style={{ marginBottom: 6 }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 5 }}>
                    <span style={{ fontSize: '2.1rem', fontWeight: 300, letterSpacing: '-0.03em', color: 'var(--wm-obsidian)' }}>
                      ${plan.introPriceUsdMonthly}
                    </span>
                    <span className="wm-meta">/ mo for {plan.introMonths} months</span>
                  </div>
                  <div className="wm-meta" style={{ fontSize: '0.74rem', marginTop: 2 }}>
                    Then ${plan.priceEurMonthly}/mo · Cancel anytime
                  </div>
                </div>
              ) : (
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
                  <span style={{ fontSize: '2.1rem', fontWeight: 300, letterSpacing: '-0.03em', color: 'var(--wm-obsidian)' }}>
                    ${plan.priceEurMonthly}
                  </span>
                  <span className="wm-meta">/ mo</span>
                </div>
              )}

              <p style={{ fontSize: '0.83rem', color: 'var(--wm-ink-2)', margin: '0 0 18px' }}>{plan.tagline}</p>

              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px', display: 'flex', flexDirection: 'column', gap: 8, fontSize: '0.82rem', color: 'var(--wm-ink-2)', flex: 1 }}>
                {plan.features.map((f) => (
                  <li key={f} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--wm-blue)' }}>✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {plan.key === 'free' ? (
                <ButtonRippleMorph href="/signup" tone="light" className="wm-btn wm-btn-sm" style={{ width: '100%' }}>
                  Start 3-day trial
                </ButtonRippleMorph>
              ) : checkoutUrl ? (
                <a href={checkoutUrl} target="_blank" rel="noreferrer" className="wm-btn wm-btn-blue wm-btn-sm" style={{ width: '100%' }}>
                  Subscribe for ${plan.introPriceUsdMonthly ?? plan.priceEurMonthly}
                </a>
              ) : (
                <ButtonRippleMorph
                  href={owner.userId ? '/dashboard' : '/signup'}
                  tone={highlight ? 'dark' : 'light'}
                  className={`wm-btn wm-btn-sm ${highlight ? 'wm-btn-blue' : ''}`}
                  style={{ width: '100%' }}
                >
                  {hasIntro ? 'Subscribe for $1' : 'Get started'}
                </ButtonRippleMorph>
              )}
            </CursorSpotlight>
          );
        })}
      </div>
    </div>
  );
}
