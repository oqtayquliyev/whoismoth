import { siteInfo } from '@/lib/site.ts';

export function LegalPage({ title, children }: { title: string; children: React.ReactNode }) {
  const s = siteInfo();
  return (
    <article className="mx-auto max-w-prose px-5 py-16 md:py-24">
      <h1 className="display text-3xl sm:text-4xl">{title}</h1>
      <p className="mt-3 text-sm text-ivory-faint">Last updated {s.updated}</p>
      <div className="prose-legal mt-8">{children}</div>
    </article>
  );
}

export function Contact() {
  const s = siteInfo();
  return s.contactEmail ? (
    <a className="link" href={`mailto:${s.contactEmail}`}>{s.contactEmail}</a>
  ) : (
    <span>the contact address on our Contact page</span>
  );
}

export function Operator() {
  const s = siteInfo();
  return <>{s.operator ?? 'the operator of WhoIsMoth'}</>;
}

export function ReviewFlag({ children }: { children: React.ReactNode }) {
  return <p className="flag">{children}</p>;
}
