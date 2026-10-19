import Link from 'next/link';
import { HeroMoth } from '@/components/Moth.tsx';
import { AnalyzeForm } from '@/components/AnalyzeForm.tsx';
import { SampleReport } from '@/components/SampleReport.tsx';
import { getSettings } from '@/lib/settings.ts';

export const dynamic = 'force-dynamic';

const TRUST = [
  ['No Instagram password', 'WhoIsMoth never asks for your password, cookies or login. You stay signed in to Instagram on your own device.'],
  ['No private following lists', 'WhoIsMoth has no access to anyone’s private following list and makes no claim to.'],
  ['Built from what you capture', 'Reports compare the suggestion lists you capture yourself on Instagram. Nothing is scraped or fetched.'],
  ['Signals, not proof', 'A recommendation is not proof that anyone followed anyone, recently or otherwise.'],
];

const STEPS = [
  ['Enter a username', 'Start a report and open the profile on Instagram from your own account.'],
  ['Capture the suggestions', 'Paste or type the suggested accounts Instagram shows, review the list and save it.'],
  ['Refresh and capture again', 'Each capture is compared with the last: new, gone and moved accounts. Five captures over a few days work best.'],
  ['See what keeps coming back', 'Accounts are ranked by recurring evidence. Two results are free; the full report is a one-time $1.99.'],
];

const FAQ: [string, React.ReactNode][] = [
  [
    'How accurate is it?',
    'Not validated. The Recommendation evidence score is an experimental ranking of the captures you recorded: 40% repeat appearance, 25% consistency, 20% list position and trend, 15% data completeness. Instagram’s suggestions also depend on your own activity, so a high score means “kept appearing in your captures”, nothing more. Treat it as a reason to look closer, never as a conclusion.',
  ],
  [
    'What can WhoIsMoth determine, and what can’t it?',
    'It can tell you which accounts recurred across the suggestion lists you captured, and what appeared, disappeared or moved between captures. It cannot see private profiles, private following lists or messages, confirm who followed whom or when, or establish a relationship of any kind.',
  ],
  [
    'Why can’t it load the profile and suggestions automatically?',
    'From you. Instagram offers no authorized way for another service to read someone’s suggested accounts, so WhoIsMoth does not scrape Instagram, never asks for your login, and fetches nothing. You capture what Instagram shows you, and the analysis uses only those captures.',
  ],
  [
    'What happens to my data?',
    <>
      Reports are tied to your browser, not an account, and are deleted automatically after the retention period (30 days by default). You can delete a report yourself at any time. Details are in the{' '}
      <Link className="link" href="/privacy">
        Privacy Policy
      </Link>
      .
    </>,
  ],
  [
    'How do payments work?',
    'Checkout happens on Gumroad. WhoIsMoth never sees your card details. The report unlocks only after Gumroad confirms the sale to our server, usually within a minute.',
  ],
  [
    'Can I get a refund?',
    <>
      Yes, within 14 days if the report did not work as described. See the{' '}
      <Link className="link" href="/refunds">
        Refund Policy
      </Link>
      .
    </>,
  ],
];

function Constellation() {
  const dots: [number, number, number][] = [
    [28, 372, 0.6],
    [118, 318, 1.0],
    [196, 330, 1.3],
    [262, 252, 1.7],
    [348, 238, 2.1],
  ];
  return (
    <svg viewBox="0 0 520 420" className="absolute inset-0 h-full w-full" aria-hidden="true">
      <path
        className="trace-path"
        pathLength={1}
        d="M28 372 C70 340 92 322 118 318 S170 336 196 330 S236 270 262 252 S318 246 348 238 C380 228 400 196 404 170"
        fill="none"
        stroke="#A79BC6"
        strokeOpacity="0.55"
        strokeWidth="0.9"
      />
      {dots.map(([x, y, delay]) => (
        <g key={x} className="trace-dot" style={{ animationDelay: `${delay}s` }}>
          <circle cx={x} cy={y} r="7" fill="#A79BC6" fillOpacity="0.08" />
          <circle cx={x} cy={y} r="2.2" fill="#EDE6D8" />
        </g>
      ))}
    </svg>
  );
}

export default async function Home() {
  const price = (await getSettings()).priceDisplay;
  return (
    <>
      <section className="relative overflow-hidden">
        <div className="mx-auto grid max-w-page items-center gap-10 px-5 pb-16 pt-14 sm:px-8 md:grid-cols-[1.05fr_1fr] md:pb-24 md:pt-24">
          <div>
            <h1 className="display text-4xl sm:text-5xl md:text-[5.25rem] md:leading-[0.95]">Notice the signals.</h1>
            <p className="mt-6 max-w-prose text-lg text-ivory-muted">
              Explore Instagram recommendation patterns and find the smaller accounts that keep coming back around a profile.
            </p>
            <p className="mt-3 max-w-prose text-sm text-ivory-faint">Enter a username, capture the suggested accounts a few times, and WhoIsMoth ranks the ones that recur. Big accounts are set aside; small, repeated ones rise to the top.</p>
            <div className="mt-9">
              <AnalyzeForm price={price} />
            </div>
          </div>
          <div className="relative mx-auto aspect-[52/42] w-full max-w-[520px]">
            <Constellation />
            <div className="absolute right-[2%] top-[2%] w-[58%]">
              <HeroMoth size={300} />
            </div>
          </div>
        </div>
      </section>

      <section aria-labelledby="trust-heading" className="border-y border-rule">
        <h2 id="trust-heading" className="sr-only">
          What WhoIsMoth does and does not do
        </h2>
        <div className="mx-auto max-w-page sm:px-8">
          <div className="grid gap-px bg-rule sm:grid-cols-2 lg:grid-cols-4">
            {TRUST.map(([title, body]) => (
              <div key={title} className="bg-ink px-5 py-7 sm:px-6">
                <h3 className="font-medium text-ivory">{title}</h3>
                <p className="mt-2 text-sm text-ivory-muted">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section aria-labelledby="sample-heading" className="mx-auto max-w-page px-5 py-20 sm:px-8 md:py-28">
        <div className="grid gap-10 lg:grid-cols-[1fr_2fr]">
          <div className="max-w-sm">
            <h2 id="sample-heading" className="display text-2xl sm:text-3xl">
              What a report looks like
            </h2>
            <p className="mt-4 text-ivory-muted">
              Each recurring account gets a Recommendation evidence score, its position across every capture, and a plain explanation of the evidence and what is missing.
            </p>
            <p className="mt-4 text-ivory-muted">The highest signal stays hidden until you unlock the report. Ranks two and three are always free to see.</p>
          </div>
          <SampleReport />
        </div>
      </section>

      <section id="how-it-works" aria-labelledby="how-heading" className="scroll-mt-8 border-t border-rule">
        <div className="mx-auto max-w-page px-5 py-20 sm:px-8 md:py-28">
          <h2 id="how-heading" className="display text-2xl sm:text-3xl">
            How it works
          </h2>
          <ol className="mt-12 grid gap-10 md:grid-cols-4 md:gap-8">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="relative">
                <div className="flex items-center gap-3">
                  <span className="grid h-9 w-9 place-items-center rounded-full border border-lavender/50 font-display text-base text-lavender">{i + 1}</span>
                  {i < STEPS.length - 1 && <span className="hidden h-px flex-1 bg-rule md:block" aria-hidden="true" />}
                </div>
                <h3 className="mt-5 text-lg font-medium">{title}</h3>
                <p className="mt-2 text-sm text-ivory-muted">{body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-14">
            <Link href="/analyze" className="btn-primary">
              Analyze a profile
            </Link>
          </div>
        </div>
      </section>

      <section aria-labelledby="faq-heading" className="border-t border-rule">
        <div className="mx-auto grid max-w-page gap-10 px-5 py-20 sm:px-8 md:grid-cols-[1fr_2fr] md:py-28">
          <h2 id="faq-heading" className="display text-2xl sm:text-3xl">
            Questions
          </h2>
          <div>
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-t border-rule py-5 last:border-b">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-6 text-lg marker:hidden">
                  {q}
                  <span className="text-ivory-faint transition-transform duration-200 group-open:rotate-45" aria-hidden="true">
                    +
                  </span>
                </summary>
                <div className="mt-3 max-w-prose text-ivory-muted">{a}</div>
              </details>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
