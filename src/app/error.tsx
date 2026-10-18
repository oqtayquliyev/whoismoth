'use client';

import { MothCompanion } from '@/components/Moth.tsx';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-prose px-5 py-24 text-center">
      <div className="flex justify-center"><MothCompanion size={64} still /></div>
      <h1 className="display mt-6 text-3xl">This page did not load</h1>
      <p className="mt-3 text-ivory-muted">Something went wrong on our side. Your reports and observations are not affected.</p>
      <button onClick={reset} className="btn-quiet mt-8">Try again</button>
    </div>
  );
}
