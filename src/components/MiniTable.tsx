// A small round table for lists: the seats sit around it in working order, each showing what it pays,
// coloured by profession; open seats are dashed. A moth rests on the table.
import { ROLES, type RoleKey } from '@/lib/roles.ts';
import { MothSvg } from './Moth.tsx';

export interface MiniSeat {
  role: RoleKey;
  cents: number;
  open: boolean;
  /** The client put this person to work: drawn with a green ring. */
  working?: boolean;
}

const short = (cents: number) => {
  const d = cents / 100;
  if (d >= 1000) return `$${(d / 1000).toFixed(d % 1000 ? 1 : 0)}k`;
  return `$${Number.isInteger(d) ? d : d.toFixed(0)}`;
};

export function MiniTable({ seats, total, size = 132, label, moth = true }: { seats: MiniSeat[]; total?: number; size?: number; label?: string; moth?: boolean }) {
  const n = Math.max(1, seats.length);
  const ring = n > 6 ? 78 : 72;
  const r = n > 6 ? 19 : n > 4 ? 24 : 26;
  return (
    <span className="mini" style={{ width: size, height: size }} role="img" aria-label={label ?? `${seats.length} seats: ${seats.map((s) => `${ROLES[s.role].name} ${short(s.cents)}${s.open ? ' open' : ''}`).join(', ')}`}>
      <svg viewBox="0 0 200 200" width={size} height={size} aria-hidden="true">
        <circle cx="100" cy="104" r="46" fill="rgba(60,28,6,.18)" />
        <circle cx="100" cy="100" r="46" fill="#6b3f1c" />
        <circle cx="100" cy="100" r="41" fill="#c98a50" />
        <circle cx="94" cy="93" r="25" fill="#dba468" opacity=".55" />
        <circle cx="100" cy="100" r="33" fill="none" stroke="rgba(70,34,8,.25)" strokeWidth="2" />
        {total !== undefined ? (
          <text x="100" y="108" textAnchor="middle" fill="#fff" style={{ fontFamily: 'var(--display)', fontWeight: 800, fontSize: total >= 100000 ? 19 : 23, paintOrder: 'stroke', stroke: 'rgba(60,28,6,.45)', strokeWidth: 3 }}>
            {short(total)}
          </text>
        ) : null}
        {seats.map((s, i) => {
          const a = ((-90 + (360 / n) * i) * Math.PI) / 180;
          const x = 100 + ring * Math.cos(a);
          const y = 100 + ring * Math.sin(a);
          const c = ROLES[s.role].color;
          return (
            <g key={i}>
              {s.working ? <circle cx={x} cy={y} r={r + 6} fill="none" stroke="#2f9e6a" strokeWidth="3.5" /> : null}
              <circle cx={x} cy={y} r={r} fill={s.open ? '#fff' : c} stroke={c} strokeWidth="3" strokeDasharray={s.open ? '5 4' : undefined} />
              <text x={x} y={y + 5} textAnchor="middle" fill={s.open ? c : '#fff'} style={{ fontWeight: 800, fontSize: r >= 24 ? (s.cents >= 100000 ? 13 : 16) : 12 }}>
                {short(s.cents)}
              </text>
            </g>
          );
        })}
      </svg>
      {moth ? (
        <span className="mini-moth" aria-hidden="true">
          <span className="moth-bob">
            <MothSvg size={Math.round(size * 0.19)} />
          </span>
        </span>
      ) : null}
    </span>
  );
}
