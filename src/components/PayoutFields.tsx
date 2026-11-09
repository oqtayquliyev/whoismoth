'use client';
// Payout method with the details each method needs. The fields are joined into one encrypted "payout details" value
// that admins read on the Payouts page. Saved details stay hidden (••••1234); leave the boxes empty to keep them.
import { useState } from 'react';

type Field = { k: string; label: string; ph: string; type?: string; half?: boolean };
const FIELDS: Record<string, Field[]> = {
  paypal: [{ k: 'PayPal email', label: 'PayPal email', ph: 'you@example.com', type: 'email' }],
  wise: [
    { k: 'Wise email', label: 'Wise email', ph: 'you@example.com', type: 'email', half: true },
    { k: 'Currency', label: 'Currency', ph: 'e.g. EUR, USD', half: true },
  ],
  bank: [
    { k: 'Account holder', label: 'Account holder name', ph: 'As shown at your bank' },
    { k: 'IBAN / account number', label: 'IBAN or account number', ph: 'e.g. DE89 3704 0044 0532 0130 00' },
    { k: 'SWIFT / BIC', label: 'SWIFT / BIC', ph: 'e.g. COBADEFFXXX', half: true },
    { k: 'Routing / sort code', label: 'Routing or sort code (US/UK)', ph: 'Optional', half: true },
    { k: 'Bank name', label: 'Bank name', ph: 'e.g. Kapital Bank', half: true },
    { k: 'Bank country', label: 'Bank country', ph: 'e.g. Azerbaijan', half: true },
    { k: 'Currency', label: 'Account currency', ph: 'e.g. USD', half: true },
  ],
  other: [{ k: 'Details', label: 'How should we pay you?', ph: 'e.g. Payoneer email, crypto is not supported' }],
};

export function PayoutFields({ method: initialMethod, saved }: { method: string; saved: string | null }) {
  const [method, setMethod] = useState(initialMethod);
  const [vals, setVals] = useState<Record<string, string>>({});
  const fields = FIELDS[method] ?? [];
  const filled = fields.filter((f) => vals[f.k]?.trim());
  const joined = filled.map((f) => `${f.k}: ${vals[f.k].trim()}`).join('\n');
  // Nothing typed: keep what is saved (the masked value tells the server not to change it).
  const value = joined || (saved && method === initialMethod ? saved : '');
  return (
    <>
      <label className="field">
        <span className="label">Payout method</span>
        <select className="select" name="payoutMethod" value={method} onChange={(e) => (setMethod(e.target.value), setVals({}))}>
          <option value="">Not set</option>
          <option value="paypal">PayPal</option>
          <option value="wise">Wise</option>
          <option value="bank">Bank transfer</option>
          <option value="other">Other</option>
        </select>
      </label>
      <input type="hidden" name="payoutDetails" value={value} />
      {fields.length ? (
        <div className="po-grid">
          {saved && method === initialMethod ? (
            <p className="po-saved">
              Saved details {saved}. Fill the boxes only to replace them.
            </p>
          ) : null}
          {fields.map((f) => (
            <label key={f.k} className={`field${f.half ? '' : ' po-full'}`}>
              <span className="label">{f.label}</span>
              <input className="input" type={f.type ?? 'text'} value={vals[f.k] ?? ''} maxLength={120} placeholder={f.ph} onChange={(e) => setVals({ ...vals, [f.k]: e.target.value })} autoComplete="off" />
            </label>
          ))}
        </div>
      ) : null}
      <span className="hint">Only the WhoIsMoth team sees this, encrypted, and only to send your payouts.</span>
    </>
  );
}
