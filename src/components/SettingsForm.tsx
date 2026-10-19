'use client';

import { useState } from 'react';
import type { Settings } from '@/lib/settings.ts';

type FieldKey = Exclude<keyof Settings, 'weights' | 'priceDisplay'>;

const FIELDS: [FieldKey, string, string][] = [
  ['celebrityFollowerThreshold', 'Popular-account threshold', 'Accounts with at least this many recorded followers are set aside.'],
  ['minAppearances', 'Minimum appearances', 'An account must appear in this many captures to be ranked.'],
  ['maxResults', 'Maximum results per report', ''],
  ['targetCaptures', 'Suggested captures per report', 'Shown as “Capture 1 of 5”. Applies to new reports.'],
  ['minCapturesToFinish', 'Captures needed to finish', 'Finish analysis unlocks at this many captures.'],
  ['analysesPerHour', 'Analyses per hour, per connection', 'Report creation allows twice this.'],
  ['loginRequestsPerHour', 'Sign-in requests per hour', ''],
  ['retentionDays', 'Data retention, days', 'Applies to reports created after saving. Existing reports keep their deletion date.'],
];

export function SettingsForm({ initial }: { initial: Settings }) {
  const [s, setS] = useState<Settings>(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const res = await fetch('/api/admin/settings', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(s) });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) return setMsg({ ok: false, text: data?.error?.message ?? 'Settings were not saved.' });
    setS(data.settings);
    setMsg({ ok: true, text: 'Settings saved.' });
  }

  const num = (v: string) => (v === '' ? NaN : Number(v));

  return (
    <form onSubmit={save} className="max-w-3xl">
      <div className="grid gap-6 sm:grid-cols-2">
        {FIELDS.map(([key, label, help]) => (
          <div key={key}>
            <label className="label" htmlFor={key}>{label}</label>
            <input id={key} type="number" className="field tabular-nums" value={Number.isNaN(s[key]) ? '' : s[key]} onChange={(e) => setS({ ...s, [key]: num(e.target.value) })} />
            {help && <p className="mt-1 text-xs text-ivory-faint">{help}</p>}
          </div>
        ))}
        <div>
          <label className="label" htmlFor="priceDisplay">Price shown on the site</label>
          <input id="priceDisplay" className="field" value={s.priceDisplay} onChange={(e) => setS({ ...s, priceDisplay: e.target.value })} />
          <p className="mt-1 text-xs text-ivory-faint">Display only. The charged amount is set on your Gumroad product; keep them in sync.</p>
        </div>
      </div>

      <fieldset className="mt-10">
        <legend className="font-display text-lg">Evidence score weights</legend>
        <p className="mt-1 text-sm text-ivory-faint">Each from 0 to 1 (default 0.40 / 0.25 / 0.20 / 0.15). Weights are renormalized when a component is unavailable. These are product heuristics, not validated probabilities.</p>
        <div className="mt-4 grid gap-6 sm:grid-cols-4">
          {([['repeat', 'Repeat appearance'], ['consistency', 'Consistency'], ['position', 'Position and trend'], ['quality', 'Data completeness']] as const).map(([k, label]) => (
            <div key={k}>
              <label className="label" htmlFor={`w-${k}`}>{label}</label>
              <input id={`w-${k}`} type="number" step="0.05" min="0" max="1" className="field tabular-nums" value={Number.isNaN(s.weights[k]) ? '' : s.weights[k]} onChange={(e) => setS({ ...s, weights: { ...s.weights, [k]: num(e.target.value) } })} />
            </div>
          ))}
        </div>
      </fieldset>

      <div className="mt-10 flex items-center gap-4">
        <button className="btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save settings'}</button>
        {msg && <p role={msg.ok ? 'status' : 'alert'} className={`text-sm ${msg.ok ? 'text-lavender' : 'text-alert'}`}>{msg.text}</p>}
      </div>
      <p className="mt-4 text-xs text-ivory-faint">Scoring changes apply the next time a report is finished or receives a new capture. Every save is recorded in the audit log.</p>
    </form>
  );
}
