'use client';

import { useState } from 'react';
import type { Sourced, TargetProfileView } from '@/lib/reports.ts';
import { call, errMsg } from './api.ts';
import { fmtCount, fmtTime, Monogram } from './ResultCards.tsx';

const SOURCE_LABEL: Record<string, string> = { user_entered: 'Recorded by you', instagram_business_discovery: 'Instagram (official Business Discovery)' };

function Metric({ label, field }: { label: string; field: Sourced<number> | null }) {
  return (
    <div>
      <dt className="text-xs text-ivory-faint">{label}</dt>
      <dd className={`mt-0.5 font-display text-xl tabular-nums ${field ? 'text-ivory' : 'text-ivory-faint'}`}>{field ? fmtCount(field.value) : 'Unavailable'}</dd>
    </div>
  );
}

export function ProfileCard({ reportId, target, onSaved }: { reportId: string; target: TargetProfileView; onSaved: () => Promise<unknown> }) {
  const [editing, setEditing] = useState(false);
  const fields = [target.displayName, target.bio, target.followerCount, target.followingCount, target.postCount, target.isVerified, target.isPrivate].filter(Boolean) as Sourced<unknown>[];
  const latest = fields.map((f) => f.recordedAt).sort().at(-1);

  return (
    <section aria-labelledby="profile-heading" className="border border-rule bg-ink-raised/50 p-5 sm:p-6">
      <div className="flex items-start gap-4">
        <div className="text-center">
          {target.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={target.photo} alt={`@${target.username} profile photo`} width={72} height={72} className="h-[72px] w-[72px] rounded-full border border-rule object-cover" referrerPolicy="no-referrer" />
          ) : (
            <Monogram name={target.username} size={72} />
          )}
          <p className="mt-1.5 text-[11px] text-ivory-faint">{target.photo ? 'Official photo' : 'Photo unavailable'}</p>
        </div>
        <div className="min-w-0 flex-1">
          <h2 id="profile-heading" className="break-all font-display text-2xl">
            @{target.username}
          </h2>
          <p className={`text-sm ${target.displayName ? 'text-ivory-muted' : 'text-ivory-faint'}`}>{target.displayName?.value ?? 'Display name unavailable'}</p>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            {target.isPrivate?.value && <span className="rounded-full border border-rule px-2 py-0.5 text-ivory-muted">Private account</span>}
            {target.isVerified?.value && <span className="rounded-full border border-lavender/40 px-2 py-0.5 text-lavender">Verified badge recorded</span>}
          </div>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-3 gap-3 border-y border-rule py-4">
        <Metric label="Followers" field={target.followerCount} />
        <Metric label="Following" field={target.followingCount} />
        <Metric label="Posts" field={target.postCount} />
      </dl>
      {target.bio && <p className="mt-4 whitespace-pre-line text-sm text-ivory-muted">{target.bio.value}</p>}
      <p className="mt-3 text-xs text-ivory-faint">
        {latest ? `${SOURCE_LABEL[target.metadataSource ?? fields[0].source] ?? 'Recorded'}, ${fmtTime(latest)}.` : 'No profile details recorded yet.'}
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        <a className="btn-primary !min-h-[40px]" href={target.instagramUrl} target="_blank" rel="noopener noreferrer">
          Open on Instagram
        </a>
        <button className="btn-quiet !min-h-[40px]" onClick={() => setEditing((v) => !v)} aria-expanded={editing}>
          {editing ? 'Close details' : 'Add profile details'}
        </button>
      </div>
      {editing && <ProfileForm reportId={reportId} target={target} onSaved={async () => { await onSaved(); setEditing(false); }} />}
      <p className="mt-4 text-xs text-ivory-faint">
        {target.metadataSource === 'instagram_business_discovery'
          ? 'Profile metadata is from Instagram’s official Business Discovery API (public professional accounts only). Suggested accounts are not available from any API and are captured by you.'
          : 'Profile details come from what you record from the public profile. Official metadata is available only for public professional accounts, and a private account’s details cannot be retrieved.'}
      </p>
    </section>
  );
}

function ProfileForm({ reportId, target, onSaved }: { reportId: string; target: TargetProfileView; onSaved: () => Promise<unknown> }) {
  const [f, setF] = useState({
    displayName: target.displayName?.value ?? '',
    bio: target.bio?.value ?? '',
    followerCount: target.followerCount?.value?.toString() ?? '',
    followingCount: target.followingCount?.value?.toString() ?? '',
    postCount: target.postCount?.value?.toString() ?? '',
    isVerified: target.isVerified?.value ?? false,
    isPrivate: target.isPrivate?.value ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setF({ ...f, [k]: e.target.value });

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await call(`/api/reports/${reportId}/profile`, {
      method: 'PUT',
      body: JSON.stringify({ ...f, isVerified: f.isVerified || null, isPrivate: f.isPrivate || null, followerCount: f.followerCount.replace(/[,\s]/g, ''), followingCount: f.followingCount.replace(/[,\s]/g, ''), postCount: f.postCount.replace(/[,\s]/g, '') }),
    });
    setBusy(false);
    if (!r.ok) return setError(errMsg(r.data, 'The details could not be saved.'));
    await onSaved();
  }

  return (
    <form onSubmit={save} className="appear mt-5 grid gap-3">
      <div>
        <label className="label" htmlFor="p-name">Display name</label>
        <input id="p-name" className="field" value={f.displayName} onChange={set('displayName')} maxLength={80} />
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(['followerCount', 'followingCount', 'postCount'] as const).map((k) => (
          <div key={k}>
            <label className="label" htmlFor={`p-${k}`}>{k === 'followerCount' ? 'Followers' : k === 'followingCount' ? 'Following' : 'Posts'}</label>
            <input id={`p-${k}`} className="field tabular-nums" inputMode="numeric" value={f[k]} onChange={set(k)} placeholder="—" />
          </div>
        ))}
      </div>
      <div>
        <label className="label" htmlFor="p-bio">Bio</label>
        <textarea id="p-bio" className="field min-h-[4.5rem] py-2" value={f.bio} onChange={set('bio')} maxLength={300} />
      </div>
      <div className="flex flex-wrap gap-5 text-sm text-ivory-muted">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-[#A79BC6]" checked={f.isPrivate} onChange={(e) => setF({ ...f, isPrivate: e.target.checked })} /> Private account
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="accent-[#A79BC6]" checked={f.isVerified} onChange={(e) => setF({ ...f, isVerified: e.target.checked })} /> Verified badge shown
        </label>
      </div>
      <p className="text-xs text-ivory-faint">Leave anything you cannot see empty. It will show as Unavailable.</p>
      <div className="flex items-center gap-3">
        <button className="btn-quiet" disabled={busy}>{busy ? 'Saving…' : 'Save details'}</button>
        {error && <p role="alert" className="text-sm text-alert">{error}</p>}
      </div>
    </form>
  );
}
