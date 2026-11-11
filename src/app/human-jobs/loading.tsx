// Shown instantly while any Human Advantage page loads (navigation never looks frozen).
export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite">
      <div className="nav-progress on" aria-hidden="true" />
      <div className="ha-nav">
        <div className="wrap ha-nav-in">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="ha-skel" style={{ height: 30, width: 120, borderRadius: 999 }} />
          ))}
        </div>
      </div>
      <div className="wrap ha">
        <span className="sr-only">Loading…</span>
        <div className="ha-skel" style={{ height: 34, width: '46%' }} />
        <div className="ha-skel" style={{ height: 18, width: '64%' }} />
        <div className="ha-cards">
          {Array.from({ length: 9 }, (_, i) => (
            <div key={i} className="ha-skel" />
          ))}
        </div>
      </div>
    </div>
  );
}
