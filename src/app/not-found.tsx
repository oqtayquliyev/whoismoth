import Link from 'next/link';
import { MothCompanion } from '@/components/Moth.tsx';

export default function NotFound() {
  return (
    <div className="mx-auto max-w-prose px-5 py-24 text-center">
      <div className="flex justify-center"><MothCompanion size={64} still /></div>
      <h1 className="display mt-6 text-3xl">Nothing here</h1>
      <p className="mt-3 text-ivory-muted">This page does not exist or has been removed.</p>
      <Link href="/" className="btn-quiet mt-8">Back to WhoIsMoth</Link>
    </div>
  );
}
