// Role Market skeleton: the same layout as the page (content left, menu and filters right), shown instantly.
import { HxRailNav } from '@/components/human/HxNav.tsx';

export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="nav-progress on" aria-hidden="true" />
      <div className="wrap mk">
        <div className="mk-main">
          <span className="sr-only">Loading…</span>
          <div className="ha-skel" style={{ height: 14, width: 90 }} />
          <div className="ha-skel" style={{ height: 40, width: '42%' }} />
          <div className="ha-skel" style={{ height: 420, borderRadius: 20 }} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            <div className="ha-skel" style={{ height: 220, borderRadius: 20 }} />
            <div className="ha-skel" style={{ height: 220, borderRadius: 20 }} />
          </div>
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="ha-skel" style={{ height: 56 }} />
          ))}
        </div>
        <aside className="mk-rail">
          <HxRailNav active="roles" />
          <div className="ha-skel" style={{ height: 40 }} />
          {Array.from({ length: 6 }, (_, i) => (
            <div key={i} className="ha-skel" style={{ height: 28 }} />
          ))}
        </aside>
      </div>
    </div>
  );
}
