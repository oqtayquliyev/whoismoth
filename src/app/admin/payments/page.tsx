import Link from 'next/link';
import { paymentLog } from '@/lib/admin.ts';
import { confirmSaleAction, resolveRefundAction } from '@/app/actions/admin.ts';
import { openRefundRequests } from '@/lib/settlement.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { money } from '@/lib/roles.ts';
import { ago } from '@/components/ui.tsx';

export default async function AdminPayments() {
  const { orders, events } = await paymentLog();
  const refunds = await openRefundRequests();
  return (
    <div className="stack" style={{ ['--gap' as string]: '36px' }}>
      {refunds.length ? (
        <section className="stack">
          <h1 className="h2">Credit refund requests</h1>
          <p className="small muted">Send the money back from Gumroad (or your provider) first, then mark it refunded here. That removes the amount from the creator’s credit.</p>
          {refunds.map((r) => (
            <div key={r.id} className="card stack" style={{ ['--gap' as string]: '10px' }}>
              <p className="strong">
                {money(r.amount_cents)} to {r.name} <span className="muted small">· {r.email} · {ago(r.created_at)}</span>
              </p>
              {r.note ? <p className="small">{r.note}</p> : null}
              <ActionForm action={resolveRefundAction} className="row row-wrap">
                <input type="hidden" name="id" value={r.id} />
                <input className="input" name="resolution" placeholder="Reference or reason" aria-label="Reference or reason" style={{ width: 280, height: 38 }} />
                <SubmitButton name="approve" value="1" className="btn btn-ember btn-sm">
                  Mark refunded
                </SubmitButton>
                <SubmitButton name="approve" value="0" className="btn btn-sm btn-danger">
                  Decline
                </SubmitButton>
              </ActionForm>
            </div>
          ))}
        </section>
      ) : null}
      <section className="stack">
        <h1 className="h2">Orders</h1>
        <div className="dt-wrap">
          <table className="dt">
            <thead>
              <tr>
                <th>Table</th>
                <th>Ref</th>
                <th className="r">Amount</th>
                <th>Status</th>
                <th>Sale</th>
                <th>Created</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td>
                    <Link className="link" href={`/p/${o.product_slug}`}>
                      {o.product_name}
                    </Link>
                  </td>
                  <td className="tiny">{o.ref}</td>
                  <td className="r num">{money(o.amount_cents)}</td>
                  <td>
                    <span className={`pill ${o.status === 'paid' ? 'pill-ok' : o.status === 'refunded' ? 'pill-bad' : 'pill-warn'}`}>{o.status}</span>
                    {o.is_test ? <span className="pill" style={{ marginLeft: 4 }}>test</span> : null}
                  </td>
                  <td className="tiny">{o.external_sale_id ?? '—'}</td>
                  <td className="small">{ago(o.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section className="card stack">
        <h2 className="h3">Confirm a sale by hand</h2>
        <p className="small muted">If a creator paid but the ping never arrived, paste the order ref and the Gumroad sale id. The sale is re-checked with Gumroad before anything opens.</p>
        <ActionForm action={confirmSaleAction} className="row row-wrap">
          <input className="input" name="ref" placeholder="Order ref" aria-label="Order ref" style={{ width: 240, height: 38 }} />
          <input className="input" name="saleId" placeholder="Gumroad sale id" aria-label="Gumroad sale id" style={{ width: 240, height: 38 }} />
          <SubmitButton className="btn btn-sm btn-ink" pendingText="Checking…">
            Verify and fund
          </SubmitButton>
        </ActionForm>
      </section>
      <section className="stack">
        <h2 className="h3">Gumroad pings</h2>
        <div className="dt-wrap">
          <table className="dt">
            <thead>
              <tr>
                <th>Received</th>
                <th>Sale</th>
                <th>Outcome</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {events.map((e) => (
                <tr key={e.id}>
                  <td className="small">{ago(e.received_at)}</td>
                  <td className="tiny">{e.external_sale_id ?? '—'}</td>
                  <td>{e.outcome}</td>
                  <td className="small">{e.error_code ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
