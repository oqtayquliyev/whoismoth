import Link from 'next/link';
import type { Metadata } from 'next';
import { requireUser } from '@/lib/session.ts';
import { balances, ledgerFor } from '@/lib/takes.ts';
import { getProfile } from '@/lib/users.ts';
import { payoutHistory } from '@/lib/admin.ts';
import { money } from '@/lib/roles.ts';
import { shortDate } from '@/components/ui.tsx';

export const metadata: Metadata = { title: 'Earnings' };
export const dynamic = 'force-dynamic';

const KIND = { reward: 'Reward', reversal: 'Reversal', payout: 'Payout', payout_return: 'Payout returned' } as Record<string, string>;

export default async function Earnings() {
  const user = await requireUser('/earnings');
  const [b, ledger, profile, payouts] = await Promise.all([balances(user.id), ledgerFor(user.id), getProfile(user.id), payoutHistory(user.id)]);
  return (
    <div className="wrap section stack" style={{ ['--gap' as string]: '28px' }}>
      <h1 className="h2">Earnings</h1>
      <div className="stats">
        <div className="stat">
          <b>{money(b.availableCents)}</b>
          <span>Payable now</span>
        </div>
        <div className="stat">
          <b>{money(b.pendingCents)}</b>
          <span>Pending creator approval</span>
        </div>
        <div className="stat">
          <b>{money(b.earnedCents)}</b>
          <span>Total earned</span>
        </div>
        <div className="stat">
          <b>{money(b.paidCents)}</b>
          <span>Total paid out</span>
        </div>
      </div>
      <div className="notice small">
        Payouts are sent by the WHOISMOTH team, usually weekly, to the method in your settings.{' '}
        {profile?.payout_method ? (
          <>
            Current method: <b>{profile.payout_method}</b>.
          </>
        ) : (
          <>You have not added a payout method yet.</>
        )}{' '}
        <Link className="link" href="/settings#payout">
          {profile?.payout_method ? 'Change it' : 'Add one'}
        </Link>
      </div>
      <section>
        <h2 className="h3" style={{ marginBottom: 12 }}>
          Ledger
        </h2>
        {ledger.length ? (
          <div className="dt-wrap">
            <table className="dt">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Type</th>
                  <th>Detail</th>
                  <th className="r">Amount</th>
                </tr>
              </thead>
              <tbody>
                {ledger.map((l) => (
                  <tr key={l.id}>
                    <td className="num">{shortDate(l.created_at)}</td>
                    <td>{KIND[l.kind] ?? l.kind}</td>
                    <td>
                      {l.seat_id ? (
                        <Link className="link" href={`/seat/${l.seat_id}`}>
                          {l.memo}
                        </Link>
                      ) : (
                        l.memo
                      )}
                    </td>
                    <td className="r num" style={{ color: l.amount_cents < 0 ? 'var(--ink-2)' : 'var(--ok)' }}>
                      {l.amount_cents < 0 ? '−' : '+'}
                      {money(Math.abs(l.amount_cents))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="empty small">No money has moved yet. Approved takes on funded tables show up here.</p>
        )}
      </section>
      {payouts.length ? (
        <section>
          <h2 className="h3" style={{ marginBottom: 12 }}>
            Payouts
          </h2>
          <div className="dt-wrap">
            <table className="dt">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Reference</th>
                  <th>Status</th>
                  <th className="r">Amount</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td>{shortDate(p.created_at)}</td>
                    <td>{p.method}</td>
                    <td>{p.reference || '—'}</td>
                    <td>{p.status === 'sent' ? <span className="pill pill-ok">Sent</span> : <span className="pill pill-bad">Failed, returned</span>}</td>
                    <td className="r num">{money(p.amount_cents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </div>
  );
}
