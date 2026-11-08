import type { Metadata } from 'next';
import { HumanJobsBrowser } from '@/components/HumanJobsBrowser.tsx';

export const metadata: Metadata = {
  title: 'Human Advantage jobs',
  description: 'A filterable database of existing, evolved and new roles where human judgment, trust, verification and accountability matter more as AI does the execution.',
};

export default function HumanJobsPage() {
  return <HumanJobsBrowser />;
}
