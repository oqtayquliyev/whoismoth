'use client';
// Pick specialisations from the role market or type your own. Submits one hidden field, one title per line.
import { useState } from 'react';

export function SpecializationsInput({ name, initial, specs }: { name: string; initial: string[]; specs: string[] }) {
  const [list, setList] = useState<string[]>(initial);
  const [q, setQ] = useState('');
  const add = () => {
    const t = q.replace(/\s+/g, ' ').trim().slice(0, 70);
    if (t.length < 2 || list.length >= 12 || list.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    setList([...list, t]);
    setQ('');
  };
  return (
    <div className="stack" style={{ ['--gap' as string]: '8px' }}>
      <input type="hidden" name={name} value={list.join('\n')} />
      <div className="spec-add">
        <input
          className="input"
          list={`${name}-list`}
          value={q}
          maxLength={70}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder="e.g. Conversation Designer, Registered Nurse, AI Evaluation Engineer"
          aria-label="Add a specialisation"
        />
        <datalist id={`${name}-list`}>
          {specs.map((t) => (
            <option key={t} value={t} />
          ))}
        </datalist>
        <button type="button" className="btn" onClick={add} disabled={q.trim().length < 2 || list.length >= 12}>
          Add
        </button>
      </div>
      {list.length ? (
        <ul className="chips" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
          {list.map((t) => (
            <li key={t} className="chip">
              {t}{' '}
              <button type="button" className="link" onClick={() => setList(list.filter((x) => x !== t))} aria-label={`Remove ${t}`}>
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
