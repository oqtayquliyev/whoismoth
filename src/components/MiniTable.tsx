// A small round table for lists: the seats sit around it in working order, each showing what it pays.
// Neutral by design: filled seats are ink, open seats are dashed outlines, people working now get a green ring.
import { ROLES, type RoleKey } from '@/lib/roles.ts';

export interface MiniSeat {
  role?: RoleKey;
  /** Shown in the accessible label when the seat has its own name. */
  name?: string;
  cents: number;
  open: boolean;
  /** The client put this person to work: drawn with a green ring. */
  working?: boolean;
}

const short = (cents: number) => {
  const d = cents / 100;
  if (d >= 1000) return `$${(d / 1000).toFixed(d % 1000 >= 100 ? 1 : 0)}k`;
  return `$${Number.isInteger(d) ? d : d.toFixed(0)}`;
};

export function MiniTable({ seats, total, size = 132, label, moth: _moth }: { seats: MiniSeat[]; total?: number; size?: number; label?: string; moth?: boolean }) {
  const n = Math.max(1, seats.length);
  const ring = n > 6 ? 76 : 72;
  const r = n > 8 ? 15 : n > 6 ? 18 : n > 4 ? 22 : 25;
  const name = (s: MiniSeat) => s.name ?? (s.role ? ROLES[s.role].name : 'Role');
  return (
    <span className="mini" style={{ width: size, height: size }} role="img" aria-label={label ?? `${seats.length} roles: ${seats.map((s) => `${name(s)} ${short(s.cents)}${s.open ? ' open' : ''}`).join(', ')}`}>
      <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
        <circle cx="100" cy="100" r="47" fill="#f4f2ee" stroke="#e2ded6" strokeWidth="2" />
        {total !== undefined ? (
          <text x="100" y="107" textAnchor="middle" fill="#141416" style={{ fontFamily: 'var(--display)', fontWeight: 600, fontSize: total >= 1_000_000 ? 18 : 22, letterSpacing: '-0.03em' }}>
            {short(total)}
          </text>
        ) : null}
        {seats.map((s, i) => {
          const a = ((-90 + (360 / n) * i) * Math.PI) / 180;
          const x = 100 + ring * Math.cos(a);
          const y = 100 + ring * Math.sin(a);
          return (
            <g key={i}>
              {s.working ? <circle cx={x} cy={y} r={r + 5} fill="none" stroke="#14804a" strokeWidth="3" /> : null}
              <circle cx={x} cy={y} r={r} fill={s.open ? '#fff' : '#141416'} stroke={s.open ? '#a9aab2' : '#141416'} strokeWidth="2" strokeDasharray={s.open ? '4 4' : undefined} />
              <text x={x} y={y + 4.5} textAnchor="middle" fill={s.open ? '#45464d' : '#fff'} style={{ fontWeight: 600, fontSize: r >= 22 ? (s.cents >= 100000 ? 12 : 14) : 10.5 }}>
                {short(s.cents)}
              </text>
            </g>
          );
        })}
      </svg>
    </span>
  );
}
