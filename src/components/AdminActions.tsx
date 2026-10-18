'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function DeleteReportButton({ id }: { id: string }) {
  const router = useRouter();
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  async function run() {
    const res = await fetch(`/api/admin/reports/${encodeURIComponent(id)}`, { method: 'DELETE' });
    if (!res.ok) return setError('The report could not be deleted.');
    router.push('/admin/reports');
    router.refresh();
  }
  return (
    <div className="text-right">
      {confirm ? (
        <div className="flex items-center gap-2">
          <span className="text-sm text-ivory-muted">Delete the report, its observations and results?</span>
          <button className="btn-quiet !min-h-[36px] text-alert" onClick={run}>Delete</button>
          <button className="btn-quiet !min-h-[36px]" onClick={() => setConfirm(false)}>Cancel</button>
        </div>
      ) : (
        <button className="btn-quiet !min-h-[36px]" onClick={() => setConfirm(true)}>Delete report data</button>
      )}
      {error && <p role="alert" className="mt-2 text-sm text-alert">{error}</p>}
    </div>
  );
}

export function PurgeButton() {
  const router = useRouter();
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const res = await fetch('/api/admin/purge', { method: 'POST' });
    setBusy(false);
    if (!res.ok) return setMsg('The purge did not run.');
    const d = await res.json();
    setMsg(`Deleted ${d.reports} expired reports and ${d.events} old payment notifications.`);
    router.refresh();
  }
  return (
    <div>
      <button className="btn-quiet" onClick={run} disabled={busy}>{busy ? 'Purging…' : 'Purge expired data now'}</button>
      {msg && <p role="status" className="mt-2 text-sm text-ivory-muted">{msg}</p>}
    </div>
  );
}
