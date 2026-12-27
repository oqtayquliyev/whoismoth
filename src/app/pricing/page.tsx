import Link from 'next/link';
import { getOwnerContext } from '@/lib/commerce/auth.ts';
import { getSubscriptionForUser } from '@/lib/commerce/store.ts';
import { PLANS } from '@/lib/commerce/types.ts';

export const dynamic = 'force-dynamic';

export const metadata = {
  title: 'Pricing',
  description: 'Free store previews with transparent paid publishing plans and cost-per-store notes.',
};

export default async function PricingPage() {
  const owner = await getOwnerContext();
  const billing = await getSubscriptionForUser(owner.userId);

  return (
    <div className="wm-container" style={{ padding: '56px clamp(18px, 4vw, 36px) 90px' }}>
      <div className="wm-section-head" style={{ marginBottom: 44 }}>
        <div className="wm-eyebrow">Transparent pricing</div>
        <h1>Preview free. Pay when you publish.</h1>
        <p>Draft plans with estimated infrastructure and AI cost per store shown clearly.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(245px, 1fr))', gap: 18 }}>
        {PLANS.map((plan) => {
          const checkoutUrl =
            plan.key === 'free' ? '' : billing.checkoutUrls[plan.key as 'starter' | 'growth' | 'agency'];
          const highlight = plan.key === 'starter';
          return (
            <div
              key={plan.key}
              className="wm-card"
              style={{
                display: 'flex',
                flexDirection: 'column',
                borderColor: highlight ? 'var(--wm-blue)' : 'var(--wm-line)',
                background: highlight ? '#f8fbff' : '#fff',
              }}
            >
              <div style={{ fontSize: '0.82rem', fontWeight: 600, color: highlight ? 'var(--wm-blue)' : 'var(--wm-muted)', marginBottom: 6 }}>
                {plan.name}
              </div>
              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4, marginBottom: 6 }}>
                <span className="wm-serif" style={{ fontSize: '2.5rem', color: 'var(--wm-navy)' }}>
                  €{plan.priceEurMonthly}
                </span>
                <span style={{ fontSize: '0.84rem', color: 'var(--wm-muted)' }}>/ mo</span>
              </div>
              <p style={{ fontSize: '0.86rem', color: 'var(--wm-ink-2)', margin: '0 0 14px' }}>{plan.tagline}</p>

              <div style={{ fontSize: '0.74rem', color: 'var(--wm-muted)', background: 'var(--wm-surface)', border: '1px solid #e2e8f0', borderRadius: 8, padding: '6px 10px', marginBottom: 18 }}>
                {plan.estCostPerStoreEur}
              </div>

              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 22px', display: 'flex', flexDirection: 'column', gap: 9, fontSize: '0.86rem', color: 'var(--wm-ink-2)', flex: 1 }}>
                {plan.features.map((f) => (
                  <li key={f} style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                    <span style={{ color: 'var(--wm-blue)', fontWeight: 700 }}>✓</span>
                    <span>{f}</span>
                  </li>
                ))}
              </ul>

              {plan.key === 'free' ? (
                <Link href="/" className="wm-btn" style={{ width: '100%' }}>
                  Start free preview
                </Link>
              ) : checkoutUrl ? (
                <a href={checkoutUrl} target="_blank" rel="noreferrer" className="wm-btn wm-btn-blue" style={{ width: '100%' }}>
                  Checkout via Whop →
                </a>
              ) : (
                <Link href="/dashboard" className="wm-btn" style={{ width: '100%' }}>
                  Awaiting Whop link
                </Link>
              )}
            </div>
          );
        })}
      </div>

      {!billing.whopConfigured && (
        <div className="wm-card" style={{ marginTop: 28, background: 'var(--wm-surface)', fontSize: '0.86rem', color: 'var(--wm-ink-2)', lineHeight: 1.55 }}>
          <strong style={{ color: 'var(--wm-navy)' }}>Billing setup pending:</strong> Create Starter and Growth checkout links inside your Whop dashboard, then set <code>WHOP_CHECKOUT_STARTER_URL</code>, <code>WHOP_CHECKOUT_GROWTH_URL</code>, and <code>WHOP_WEBHOOK_SECRET</code> to activate paid publishing.
        </div>
      )}
    </div>
  );
}
