import Link from 'next/link';
import { requireAdminPage } from '@/lib/adminPage.ts';
import { listPaymentErrors, listPayments } from '@/lib/admin.ts';
import { env, paymentsConfigured } from '@/lib/env.ts';
import { AdminShell, money, td, th, when } from '@/components/AdminShell.tsx';

export const dynamic = 'force-dynamic';

export default async function AdminPayments() {
  const user = await requireAdminPage();
  const e = env();
  const payments = await listPayments();
  const errors = await listPaymentErrors();
  const verifier = e.gumroad.accessToken ? 'Gumroad Sales API (access token)' : 'Gumroad license verification (license keys must be enabled on the product)';
  return (
    <AdminShell email={user.email} active="/admin/payments">
      <section className="border border-rule p-5 text-sm">
        <p>
          Checkout: <span className={paymentsConfigured(e) ? 'text-lavender' : 'text-alert'}>{paymentsConfigured(e) ? 'configured' : 'not configured'}</span>
        </p>
        <p className="mt-1 text-ivory-muted">Verification route: {verifier}.</p>
        <p className="mt-1 text-ivory-muted">Test purchases: {e.gumroad.allowTestPurchases ? 'accepted (turn off for launch)' : 'rejected'}.</p>
      </section>

      <h2 className="mt-10 font-display text-lg">Verified purchases</h2>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[48rem] border-collapse">
          <thead>
            <tr>
              <th className={th}>Date</th>
              <th className={th}>Gumroad sale</th>
              <th className={th}>Amount</th>
              <th className={th}>Verified via</th>
              <th className={th}>Refund status</th>
              <th className={th}>Report</th>
            </tr>
          </thead>
          <tbody>
            {payments.length === 0 && (
              <tr><td className={`${td} text-ivory-muted`} colSpan={6}>No verified purchases yet.</td></tr>
            )}
            {payments.map((p) => (
              <tr key={p.id}>
                <td className={td}>{when(p.created_at)}</td>
                <td className={`${td} font-mono text-xs`}>{p.external_sale_id}</td>
                <td className={`${td} tabular-nums`}>{money(p.amount_cents, p.currency)}{p.is_test ? ' (test)' : ''}</td>
                <td className={td}>{p.verification_method}</td>
                <td className={td}>{p.refund_status}</td>
                <td className={td}>{p.report_id ? <Link className="link font-mono text-xs" href={`/admin/reports/${p.report_id}`}>{p.report_id}</Link> : <span className="text-ivory-faint">deleted</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2 className="mt-10 font-display text-lg">Verification errors</h2>
      <p className="mt-1 text-sm text-ivory-faint">Payment notifications that did not unlock anything. A buyer whose ping lacked a reference can still unlock by pasting their license key.</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[40rem] border-collapse">
          <thead>
            <tr>
              <th className={th}>Received</th>
              <th className={th}>Sale</th>
              <th className={th}>Outcome</th>
              <th className={th}>Reason</th>
            </tr>
          </thead>
          <tbody>
            {errors.length === 0 && (
              <tr><td className={`${td} text-ivory-muted`} colSpan={4}>No verification errors.</td></tr>
            )}
            {errors.map((x, i) => (
              <tr key={i}>
                <td className={td}>{when(x.received_at)}</td>
                <td className={`${td} font-mono text-xs`}>{x.external_sale_id ?? '—'}</td>
                <td className={td}>{x.outcome}</td>
                <td className={td}>{x.error_code ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AdminShell>
  );
}
