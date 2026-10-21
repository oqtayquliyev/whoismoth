import { payableJudges, payoutHistory } from '@/lib/admin.ts';
import { recordPayoutAction, payoutFailedAction } from '@/app/actions/admin.ts';
import { ActionForm, SubmitButton } from '@/components/FormKit.tsx';
import { money } from '@/lib/roles.ts';
import { shortDate } from '@/components/ui.tsx';

export default async function AdminPayouts() {
  const [judges, history] = await Promise.all([payableJudges(), payoutHistory()]);
  const due = judges.filter((j) => j.availableCents > 0);
  return (
    <div className="stack" style={{ ['--gap' as string]: '36px' }}>
      <section className="stack">
        <h1 className="h2">Payouts</h1>
        <p className="small muted">Payouts are sent by hand (PayPal, Wise, bank), then recorded here. Recording writes a ledger entry; it never moves money by itself.</p>
        {due.length ? (
          due.map((j) => (
            <div key={j.id} className="card stack" style={{ ['--gap' as string]: '10px' }}>
              <div className="row spread row-wrap">
                <p className="strong">
                  {j.name} <span className="muted small">@{j.handle} · {j.email}</span>
                </p>
                <span className="pill pill-ok num">{money(j.availableCents)} payable</span>
              </div>
              <p className="small">
                <b>Method:</b> {j.payout_method ?? 'not set'} · <b>Details:</b> {j.payout_details ?? '—'}
              </p>
              <ActionForm action={recordPayoutAction} className="row row-wrap" >
                <input type="hidden" name="userId" value={j.id} />
                <input className="input" name="amount" defaultValue={(j.availableCents / 100).toFixed(2)} inputMode="decimal" aria-label="Amount in USD" style={{ width: 110, height: 38 }} />
                <input className="input" name="method" defaultValue={j.payout_method ?? ''} placeholder="Method" aria-label="Method" style={{ width: 120, height: 38 }} />
                <input className="input" name="reference" placeholder="Transaction reference" aria-label="Reference" style={{ width: 200, height: 38 }} />
                <input className="input" name="note" placeholder="Note" aria-label="Note" style={{ width: 160, height: 38 }} />
                <SubmitButton className="btn btn-ember btn-sm" pendingText="Recording…">
                  Record payout
                </SubmitButton>
              </ActionForm>
            </div>
          ))
        ) : (
          <p className="empty small">Nobody has a payable balance.</p>
        )}
      </section>
      <section className="stack">
        <h2 className="h3">History</h2>
        <div className="dt-wrap">
          <table className="dt">
            <thead>
              <tr>
                <th>Date</th>
                <th>Reviewer</th>
                <th>Method</th>
                <th>Reference</th>
                <th>Status</th>
                <th className="r">Amount</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {history.map((p) => (
                <tr key={p.id}>
                  <td>{shortDate(p.created_at)}</td>
                  <td>@{p.handle}</td>
                  <td>{p.method}</td>
                  <td>{p.reference || '—'}</td>
                  <td>{p.status}</td>
                  <td className="r num">{money(p.amount_cents)}</td>
                  <td className="r">
                    {p.status === 'sent' ? (
                      <form action={payoutFailedAction}>
                        <input type="hidden" name="payoutId" value={p.id} />
                        <button className="btn btn-sm btn-ghost btn-danger">Mark failed</button>
                      </form>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
