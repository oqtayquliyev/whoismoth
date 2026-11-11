'use client';
// Add a role to the comparison (searches the role market on the server).
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { HxIcon } from './HxIcon.tsx';

export function ComparePicker({ ids }: { ids: number[] }) {
  const router = useRouter();
  const [q, setQ] = useState('');
  const [items, setItems] = useState<{ id: number; title: string; industry: string }[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) return setItems([]);
    let live = true;
    const t = setTimeout(() => {
      fetch(`/api/human/roles?q=${encodeURIComponent(q.trim())}`)
        .then((r) => r.json())
        .then((j) => live && setItems(j.items ?? []))
        .catch(() => live && setItems([]));
    }, 180);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q]);
  if (ids.length >= 4) return <p className="ha-muted">Up to four roles can be compared.</p>;
  return (
    <div className="rs" style={{ maxWidth: 420 }} onBlur={(e) => !e.currentTarget.contains(e.relatedTarget as Node) && setItems([])}>
      <div className="rs-field">
        <HxIcon name="plus" size={16} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Add a role to compare" aria-label="Add a role to compare" />
      </div>
      {items.length ? (
        <ul className="rs-list" role="listbox">
          {items.filter((i) => !ids.includes(i.id)).map((i) => (
            <li key={i.id} role="option" aria-selected={false}>
              <button type="button" onClick={() => router.push(`/human-jobs/compare?roles=${[...ids, i.id].join(',')}`)}>
                {i.title} <i style={{ marginLeft: 'auto', fontStyle: 'normal', fontSize: '0.75rem', color: 'var(--muted)' }}>{i.industry}</i>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
