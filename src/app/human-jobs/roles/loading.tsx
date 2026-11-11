// Role Market skeleton for the content area (the menu and filters on the right stay in place).
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" style={{ display: 'grid', gap: 20 }}>
      <div className="nav-progress on" aria-hidden="true" />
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
  );
}
