'use client';
import dynamic from 'next/dynamic';
import type { CityStore } from '@/lib/city/types.ts';

const CityGame = dynamic(() => import('./CityGame.tsx'), {
  ssr: false,
  loading: () => <div className="city"><div className="city-loading">Building the city…</div></div>,
});

export function CityLoader(props: { stores: CityStore[]; viewer: { name: string; handle: string } | null; start?: string }) {
  return <CityGame {...props} />;
}
