import Link from 'next/link';

export const metadata = {
  title: 'DE/EU Launch Guide',
  description: 'Plain-English checklist covering Impressum, GDPR, 19% VAT, GPSR, VerpackG, and honest data labels.',
};

const GUIDES = [
  {
    title: 'Reading data labels honestly',
    body: 'Verified facts come from official rules (such as Germany’s 19% standard VAT). Estimated values are benchmark ranges clearly dated. AI hypotheses are ideas to validate with a real sample before investing.',
  },
  {
    title: 'Impressum (§ 5 DDG)',
    body: 'Every commercial German online store must display a reachable legal name, physical street address, email, and applicable tax or commercial register details. Generated text is a draft for review.',
  },
  {
    title: 'GDPR & cookie consent',
    body: 'Storefronts built with Whoismoth gate funnel analytics behind buyer consent. Replace the Datenschutzerklärung draft with your exact processors before launching live.',
  },
  {
    title: 'EU GPSR & VerpackG (LUCID)',
    body: 'Before shipping physical travel accessories to German buyers, register packaging with LUCID (VerpackG) and confirm manufacturer/safety contact labeling under EU GPSR.',
  },
  {
    title: 'Prices & 19% German VAT',
    body: 'Consumer-facing EUR prices in Germany must show final totals inclusive of statutory VAT plus shipping costs. Use the net-margin calculator in Dashboard → Products to avoid underpricing.',
  },
  {
    title: 'Always order a sample first',
    body: 'Never buy paid traffic using unverified supplier photos. Order one unit, inspect stitching and packaging, and approve replacement photos inside your dashboard.',
  },
];

export default function ResourcesPage() {
  return (
    <div className="wm-container" style={{ padding: '56px clamp(18px, 4vw, 36px) 90px', maxWidth: 920 }}>
      <div className="wm-section-head" style={{ textAlign: 'left', margin: '0 0 38px' }}>
        <div className="wm-eyebrow">Resources · Not legal advice</div>
        <h1>Germany & EU launch basics</h1>
        <p>Short plain-English notes before switching a preview storefront live.</p>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
        {GUIDES.map((g) => (
          <div key={g.title} className="wm-card">
            <h2 style={{ fontFamily: 'var(--wm-serif)', fontSize: '1.28rem', fontWeight: 400, color: 'var(--wm-navy)', margin: '0 0 10px' }}>
              {g.title}
            </h2>
            <p style={{ fontSize: '0.88rem', color: 'var(--wm-ink-2)', lineHeight: 1.58, margin: 0 }}>{g.body}</p>
          </div>
        ))}
      </div>

      <div style={{ marginTop: 36 }}>
        <Link href="/discover" className="wm-btn wm-btn-primary">
          <span>Explore Germany markets</span>
          <span className="wm-btn-arrow">→</span>
        </Link>
      </div>
    </div>
  );
}
