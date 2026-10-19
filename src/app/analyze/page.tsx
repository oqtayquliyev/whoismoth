import type { Metadata } from 'next';
import { AnalyzeForm } from '@/components/AnalyzeForm.tsx';
import { MothCompanion } from '@/components/Moth.tsx';
import { getSettings } from '@/lib/settings.ts';

export const metadata: Metadata = { title: 'Analyze a profile' };
export const dynamic = 'force-dynamic';

export default async function AnalyzePage() {
  const price = (await getSettings()).priceDisplay;
  return (
    <div className="mx-auto grid max-w-page gap-14 px-5 py-16 sm:px-8 md:grid-cols-[1.2fr_1fr] md:py-24">
      <div>
        <h1 className="display text-3xl sm:text-4xl">Start a report</h1>
        <p className="mt-4 max-w-prose text-ivory-muted">
          Enter the profile you want to understand. Next, you will capture the accounts Instagram suggests around it, a few times over several days. WhoIsMoth compares only what you capture.
        </p>
        <div className="mt-10">
          <AnalyzeForm price={price} size="page" />
        </div>
      </div>
      <aside className="border-l border-rule pl-6 md:pl-10">
        <MothCompanion size={56} still />
        <h2 className="mt-5 font-medium">How a capture works</h2>
        <ol className="mt-3 list-decimal space-y-3 pl-5 text-sm text-ivory-muted">
          <li>Open the profile in Instagram while signed in to your own account.</li>
          <li>Copy the “Suggested for you” row and paste it, or type the usernames in order. You review the list before saving.</li>
          <li>Refresh Instagram later and capture again. Each capture shows what is new, gone or moved. Three to five captures give the steadiest ranking.</li>
        </ol>
        <p className="mt-6 text-sm text-ivory-faint">
          Suggestions are personalized to you as well as to the profile, so they reflect Instagram’s guesses rather than anyone’s confirmed activity.
        </p>
      </aside>
    </div>
  );
}
