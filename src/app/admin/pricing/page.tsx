import { getPricing, paymentsReady } from '@/lib/settings.ts';
import { env } from '@/lib/env.ts';
import { savePricingAction } from '@/app/actions/market.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { DEFAULT_PRESETS, HARD_MAX_SEATS, MIN_BUDGET_CENTS, MIN_SEATS } from '@/lib/budget.ts';

export const dynamic = 'force-dynamic';

export default async function AdminPricing() {
  const e = env();
  const r = await getPricing(e);
  const rows = [...r.tiers.map((t) => ({ dollars: String(t.cents / 100), url: t.url, productId: t.productId }))];
  // Offer the default amounts as empty rows to fill in.
  for (const c of DEFAULT_PRESETS) if (!rows.some((x) => Number(x.dollars) * 100 === c)) rows.push({ dollars: String(c / 100), url: '', productId: '' });
  while (rows.length < 8) rows.push({ dollars: '', url: '', productId: '' });
  const ping = `${e.appUrl}/api/webhooks/gumroad?token=${e.gumroad.webhookToken ? '•••• (GUMROAD_WEBHOOK_SECRET)' : '<GUMROAD_WEBHOOK_SECRET>'}`;
  return (
    <div className="stack" style={{ ['--gap' as string]: '24px' }}>
      <div>
        <h1 className="h2">Pricing and Gumroad</h1>
        <p className="muted" style={{ marginTop: 6 }}>
          Clients pick one budget: a fixed amount (a button, each linked to its own Gumroad product), or any other amount from ${MIN_BUDGET_CENTS / 100} through one pay-what-you-want product.
        </p>
      </div>
      <div className="card card-mist small stack" style={{ ['--gap' as string]: '6px' }}>
        <p className="strong">Status: {paymentsReady(r, e) ? <span className="pill pill-ok">Taking payments</span> : <span className="pill pill-warn">Not taking payments yet</span>}</p>
        <p>
          Ping URL (Gumroad → Settings → Advanced → Ping): <code>{ping}</code>
        </p>
        <p>
          API token: {e.gumroad.accessToken ? 'set' : <b>missing (GUMROAD_ACCESS_TOKEN)</b>} · Ping secret: {e.gumroad.webhookToken ? 'set' : <b>missing (GUMROAD_WEBHOOK_SECRET)</b>}
        </p>
        <details>
          <summary className="strong" style={{ cursor: 'pointer' }}>
            How to set up each Gumroad product
          </summary>
          <ol style={{ margin: '8px 0 0', paddingLeft: 18 }}>
            <li>In Gumroad, create a digital product per amount, for example “WhoIsMoth table · $50”, priced exactly $50. Turn off “Pay what you want”.</li>
            <li>For other amounts create one more product, “WhoIsMoth table · custom”, price $25, with “Pay what you want” on (so $25 is the minimum and there is no maximum).</li>
            <li>Copy each product’s link (gumroad.com/l/…) and its product ID (Product → Advanced) into the rows below.</li>
            <li>Test it: as an admin, open one of your own tables and pay. Buying your own product on Gumroad is a test purchase; it is accepted for orders an admin starts. Or use “Admin test: mark as paid”, or the Test lab.</li>
          </ol>
        </details>
      </div>

      <ActionForm action={savePricingAction} className="card stack">
        <h2 className="h3">Fixed price tiers</h2>
        <p className="small muted">Leave a row empty to drop it. Amounts in whole dollars, ${MIN_BUDGET_CENTS / 100} or more. These are the buttons clients see.</p>
        <div className="tier-table">
          <span className="tiny muted">Amount ($)</span>
          <span className="tiny muted">Gumroad product link</span>
          <span className="tiny muted">Product ID</span>
          {rows.map((t, i) => (
            <div key={i} className="tier-row">
              <input className="input" name="tierDollars" defaultValue={t.dollars} inputMode="numeric" placeholder="50" aria-label={`Tier ${i + 1} amount`} />
              <input className="input" name="tierUrl" defaultValue={t.url} placeholder="https://you.gumroad.com/l/table-50" aria-label={`Tier ${i + 1} link`} />
              <input className="input" name="tierProductId" defaultValue={t.productId} placeholder="AbC123==" aria-label={`Tier ${i + 1} product id`} />
            </div>
          ))}
        </div>
        <h2 className="h3" style={{ marginTop: 18 }}>
          Custom amount (pay what you want, minimum ${MIN_BUDGET_CENTS / 100})
        </h2>
        <p className="small muted">Used for amounts that have no tier, deposits and balances. Defaults to GUMROAD_PRODUCT_URL / GUMROAD_PRODUCT_ID.</p>
        <div className="tier-row">
          <input className="input" defaultValue="any" disabled aria-label="Any amount" />
          <input className="input" name="customUrl" defaultValue={r.custom?.url ?? ''} placeholder="https://you.gumroad.com/l/table-custom" aria-label="Custom product link" />
          <input className="input" name="customProductId" defaultValue={r.custom?.productId ?? ''} placeholder="XyZ789==" aria-label="Custom product id" />
        </div>
        <h2 className="h3" style={{ marginTop: 18 }}>
          Deposits for big budgets
        </h2>
        <div className="row row-wrap" style={{ ['--gap' as string]: '12px' }}>
          <label className="field" style={{ width: 220 }}>
            <span className="label small">Deposit when the budget is above ($)</span>
            <input className="input" name="depositAbove" defaultValue={String(r.depositAboveCents / 100)} inputMode="numeric" />
            <span className="hint">0 = always pay in full.</span>
          </label>
          <label className="field" style={{ width: 180 }}>
            <span className="label small">Deposit size (%)</span>
            <input className="input" name="depositPercent" defaultValue={String(r.depositPercent)} inputMode="numeric" />
            <span className="hint">A fixed tier close to this is used when there is one.</span>
          </label>
        </div>
        <h2 className="h3" style={{ marginTop: 18 }}>
          Seats per table
        </h2>
        <label className="field" style={{ width: 220 }}>
          <span className="label small">
            Maximum seats ({MIN_SEATS} to {HARD_MAX_SEATS})
          </span>
          <input className="input" name="maxSeats" type="number" min={MIN_SEATS} max={HARD_MAX_SEATS} defaultValue={r.maxSeats} />
          <span className="hint">Every table has at least {MIN_SEATS}. Default 5.</span>
        </label>
        <label className="check" style={{ marginTop: 12 }}>
          <input type="checkbox" name="adminTestPurchases" defaultChecked={r.adminTestPurchases} />
          <span>Accept Gumroad test purchases on orders an admin starts (for testing with your own account)</span>
        </label>
        <div style={{ marginTop: 18 }}>
          <SubmitButton pendingText="Saving…">Save pricing</SubmitButton>
        </div>
      </ActionForm>
    </div>
  );
}
