import Link from 'next/link';
import { SEO_RULES, SUPPLIER_SOURCES } from '@/lib/commerce/knowledge.ts';

export const metadata = {
  title: 'Guides',
  description: 'Practical guides for launching and growing an online store in any market.',
};

const GUIDES = [
  { title: 'Pick a clear niche', note: 'Start with a focused collection of up to 10 products before expanding.' },
  { title: 'Check real margins', note: 'Account for product cost, shipping, taxes, fees, returns, and marketing.' },
  { title: 'Order a sample first', note: 'Inspect quality and shoot honest photos before scaling traffic.' },
  { title: 'Localize for your market', note: 'Adapt language, currency, shipping times, and trust signals naturally.' },
  { title: 'Publish required policies', note: 'Add clear contact, shipping, return, and privacy pages before launch.' },
  { title: 'Review search basics', note: 'Keep titles, descriptions, URLs, and image alt text unique and clear.' },
];

export default function ResourcesPage() {
  return (
    <div className="wm-container" style={{ maxWidth: 960, padding: '44px clamp(16px, 3.5vw, 32px) 84px' }}>
      <div style={{ marginBottom: 28 }}>
        <h1 className="wm-page-title" style={{ marginBottom: 6 }}>Launch guides</h1>
        <p className="wm-meta" style={{ fontSize: '0.9rem', margin: 0 }}>
          Short checklists for building and growing a store anywhere.
        </p>
      </div>

      {/* Compact Guide Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 32 }}>
        {GUIDES.map((g, i) => (
          <div key={g.title} className="wm-card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="wm-mono wm-meta" style={{ color: 'var(--wm-blue)' }}>0{i + 1}</div>
            <h2 className="wm-card-title">{g.title}</h2>
            <p className="wm-meta" style={{ margin: 0, lineHeight: 1.5 }}>{g.note}</p>
          </div>
        ))}
      </div>

      {/* Compact SEO Checklist Table */}
      <div style={{ marginBottom: 32 }}>
        <h2 className="wm-sec-title" style={{ marginBottom: 12 }}>Search checklist</h2>
        <div className="wm-table-wrap">
          <table className="wm-table">
            <thead>
              <tr>
                <th>Item</th>
                <th>Priority</th>
                <th>Purpose</th>
              </tr>
            </thead>
            <tbody>
              {SEO_RULES.map((rule) => (
                <tr key={rule.id}>
                  <td style={{ fontWeight: 500, color: 'var(--wm-obsidian)' }}>{rule.label}</td>
                  <td><span className={`wm-tag ${rule.priority === 'P0' ? 'wm-tag-blue' : ''}`}>{rule.priority}</span></td>
                  <td className="wm-meta">{rule.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Compact Sourcing Directory */}
      <div style={{ marginBottom: 28 }}>
        <h2 className="wm-sec-title" style={{ marginBottom: 12 }}>Global sourcing directory</h2>
        <div className="wm-table-wrap">
          <table className="wm-table">
            <thead>
              <tr>
                <th>Source</th>
                <th>Type</th>
                <th>Regions</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {SUPPLIER_SOURCES.map((s) => (
                <tr key={s.name}>
                  <td>
                    <a href={s.url} target="_blank" rel="noreferrer" style={{ color: 'var(--wm-blue)', textDecoration: 'none', fontWeight: 500 }}>
                      {s.name}
                    </a>
                  </td>
                  <td><span className="wm-tag">{s.type}</span></td>
                  <td className="wm-meta">{s.regions}</td>
                  <td className="wm-meta">{s.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Link href="/discover" className="wm-btn wm-btn-primary">
        <span>Explore markets</span>
        <span className="wm-btn-arrow">→</span>
      </Link>
    </div>
  );
}
