'use client';
// Pick from a list (roles, languages…) or add your own. Selected items show as removable chips.
// `joined` submits one hidden field (one item per line); otherwise one hidden field per item.
import { useState } from 'react';
import { RoleSearch } from './RoleSearch.tsx';

export function TagPicker({ name, initial, options, max = 12, placeholder, joined = false }: { name: string; initial: string[]; options: string[]; max?: number; placeholder?: string; joined?: boolean }) {
  const [list, setList] = useState<string[]>(initial);
  const add = (t: string) => {
    if (list.length >= max || list.some((x) => x.toLowerCase() === t.toLowerCase())) return;
    setList([...list, t]);
  };
  return (
    <div className="tp">
      {joined ? <input type="hidden" name={name} value={list.join('\n')} /> : list.map((t) => <input key={t} type="hidden" name={name} value={t} />)}
      {list.length ? (
        <ul className="tp-list">
          {list.map((t) => (
            <li key={t}>
              {t}
              <button type="button" onClick={() => setList(list.filter((x) => x !== t))} aria-label={`Remove ${t}`}>
                ×
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      <RoleSearch titles={options} onAdd={add} exclude={list} disabled={list.length >= max} placeholder={placeholder} />
    </div>
  );
}

/** Roles you work as: every core role and Role Market title, or your own. */
export function SpecializationsInput({ name, initial, specs }: { name: string; initial: string[]; specs: string[] }) {
  return <TagPicker name={name} initial={initial} options={specs} max={12} joined placeholder="Search roles, e.g. UI Designer, Translator" />;
}
