'use client';
// Upwork-style search: one field with a Projects / Professionals switch on the right.
// Without JavaScript the form still searches projects.
import { useState } from 'react';
import { ISearch } from './Icons.tsx';

export function HeaderSearch({ defaultScope = 'projects' }: { defaultScope?: 'projects' | 'pros' }) {
  const [scope, setScope] = useState<'projects' | 'pros'>(defaultScope);
  return (
    <form className="hsearch" action={scope === 'pros' ? '/pros' : '/tables'} method="get" role="search">
      <ISearch size={17} />
      <label className="sr-only" htmlFor="hq">
        Search {scope === 'pros' ? 'professionals' : 'projects'}
      </label>
      <input id="hq" name="q" placeholder="Search" autoComplete="off" maxLength={60} />
      <span className="hsearch-sep" aria-hidden="true" />
      <label className="sr-only" htmlFor="hscope">
        Search in
      </label>
      <select id="hscope" value={scope} onChange={(e) => setScope(e.target.value === 'pros' ? 'pros' : 'projects')}>
        <option value="projects">Projects</option>
        <option value="pros">Professionals</option>
      </select>
    </form>
  );
}
