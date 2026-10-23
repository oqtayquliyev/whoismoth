'use client';
import dynamic from 'next/dynamic';
import type { CityProps } from './CityGame.tsx';

const CityGame = dynamic(() => import('./CityGame.tsx'), {
  ssr: false,
  loading: () => (
    <div className="city">
      <div className="city-loading">Building the city…</div>
    </div>
  ),
});

export function CityLoader(props: CityProps) {
  return <CityGame key={props.day} {...props} />;
}
