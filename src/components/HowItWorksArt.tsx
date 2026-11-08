// The landing illustration, drawn like a sketched book cover: cream paper, ink line work with hatching, a red sun
// and blue dashed paths. It shows how WhoIsMoth works: the client funds the table (the payment is held safely),
// professionals sit around it in their roles, and the people working right now glow green, with the moth flying
// between them. Pure SVG, no images.

const INK = '#1d1b20';
const RED = '#e2553b';
const BLUE = '#3a68d8';
const GREEN = '#2f9e6a';
const PAPER = '#f4efe6';

type Person = { x: number; y: number; role: string; working?: boolean; flip?: boolean; s?: number; tool?: 'laptop' | 'pen' | 'chart' | 'shield' | 'phone' };

const PEOPLE: Person[] = [
  { x: 330, y: 300, role: 'Designer', working: true, tool: 'pen' },
  { x: 470, y: 248, role: 'Developer', working: true, tool: 'laptop' },
  { x: 730, y: 248, role: 'Registered Nurse', tool: 'phone', flip: true },
  { x: 870, y: 300, role: 'Analyst', working: true, tool: 'chart', flip: true },
  { x: 840, y: 455, role: 'Security tester', tool: 'shield', flip: true, s: 1.05 },
  { x: 360, y: 455, role: 'Open role', s: 1.05 },
];

function Hatch({ id, color = INK, gap = 5, angle = 35, width = 0.9 }: { id: string; color?: string; gap?: number; angle?: number; width?: number }) {
  return (
    <pattern id={id} width={gap} height={gap} patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
      <line x1="0" y1="0" x2="0" y2={gap} stroke={color} strokeWidth={width} />
    </pattern>
  );
}

function Tool({ kind }: { kind: Person['tool'] }) {
  switch (kind) {
    case 'laptop':
      return (
        <g stroke={INK} strokeWidth="1.6" fill={PAPER}>
          <path d="M-16 6 l4 -16 h24 l4 16 z" />
          <path d="M-20 6 h40" strokeLinecap="round" />
        </g>
      );
    case 'pen':
      return <path d="M-10 8 L10 -10 l4 4 L-6 12 z M-10 8 l-2 6 l6 -2" stroke={INK} strokeWidth="1.6" fill={PAPER} strokeLinejoin="round" />;
    case 'chart':
      return (
        <g stroke={INK} strokeWidth="1.6" fill="none" strokeLinecap="round">
          <rect x="-14" y="-12" width="28" height="22" fill={PAPER} />
          <path d="M-9 6 v-6 M-2 6 v-12 M5 6 v-8" stroke={RED} strokeWidth="2.4" />
        </g>
      );
    case 'shield':
      return <path d="M0 -13 l12 4 v7 c0 9 -6 14 -12 16 c-6 -2 -12 -7 -12 -16 v-7 z" stroke={INK} strokeWidth="1.6" fill={PAPER} />;
    case 'phone':
      return <rect x="-7" y="-12" width="14" height="24" rx="3" stroke={INK} strokeWidth="1.6" fill={PAPER} />;
    default:
      return null;
  }
}

function Figure({ p, i }: { p: Person; i: number }) {
  const s = p.s ?? 1;
  const open = p.role === 'Open role';
  return (
    <g transform={`translate(${p.x} ${p.y}) scale(${p.flip ? -s : s} ${s})`}>
      {p.working ? (
        <>
          <ellipse cx="0" cy="-8" rx="46" ry="58" fill="none" stroke={GREEN} strokeWidth="3" />
          <ellipse cx="0" cy="-8" rx="52" ry="64" fill="none" stroke={GREEN} strokeWidth="1" strokeDasharray="3 6" opacity=".7" />
        </>
      ) : null}
      {open ? (
        <g fill="none" stroke={INK} strokeWidth="1.6" strokeDasharray="5 5" opacity=".75">
          <circle cx="0" cy="-34" r="13" />
          <path d="M-24 34 C-24 4 -14 -14 0 -16 C14 -14 24 4 24 34" />
        </g>
      ) : (
        <>
          {/* body with hatched shading */}
          <path d="M-24 34 C-24 2 -14 -14 0 -16 C14 -14 24 2 24 34 z" fill={`url(#hm-h${i % 2})`} stroke={INK} strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M-6 -15 L0 -4 L6 -15" fill="none" stroke={INK} strokeWidth="1.4" />
          {/* head and hair */}
          <circle cx="0" cy="-34" r="13" fill={PAPER} stroke={INK} strokeWidth="1.8" />
          <path d={i % 3 === 0 ? 'M-13 -36 C-12 -50 12 -52 13 -36 C8 -44 -6 -45 -13 -36 z' : i % 3 === 1 ? 'M-13 -34 C-14 -52 14 -52 13 -34 C10 -40 4 -42 -2 -40 C-6 -44 -10 -40 -13 -34 z' : 'M-12 -40 C-6 -50 8 -50 13 -38 L13 -30 C10 -36 -6 -42 -12 -40 z'} fill={INK} />
          <path d="M-3 -31 q3 2 6 0" fill="none" stroke={INK} strokeWidth="1.2" strokeLinecap="round" />
          <g transform="translate(20 8)">
            <Tool kind={p.tool} />
          </g>
        </>
      )}
    </g>
  );
}

function Label({ x, y, text, sub, color = INK, anchor = 'middle' }: { x: number; y: number; text: string; sub?: string; color?: string; anchor?: 'start' | 'middle' | 'end' }) {
  return (
    <g>
      <text x={x} y={y} textAnchor={anchor} fill={color} style={{ fontFamily: 'Georgia, "Times New Roman", serif', fontStyle: 'italic', fontWeight: 700, fontSize: 17 }}>
        {text}
      </text>
      {sub ? (
        <text x={x} y={y + 18} textAnchor={anchor} fill="#5d5a62" style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontSize: 13 }}>
          {sub}
        </text>
      ) : null}
    </g>
  );
}

export function HowItWorksArt() {
  return (
    <svg className="hiw-art" viewBox="0 0 1200 640" role="img" aria-labelledby="hiw-t hiw-d">
      <title id="hiw-t">How WhoIsMoth works</title>
      <desc id="hiw-d">
        A client funds a round table and the payment is held safely. Professionals sit around it in their roles; three of them glow green because the client put them to
        work, and a moth flies between them. An open role waits for someone to join. Payment is released when the client approves the work.
      </desc>
      <defs>
        <Hatch id="hm-h0" gap={4.5} angle={40} />
        <Hatch id="hm-h1" gap={5.5} angle={-35} />
        <Hatch id="hm-sun" color={RED} gap={4} angle={-20} width={1.4} />
        <Hatch id="hm-table" gap={6} angle={0} width={0.8} />
        <Hatch id="hm-ground" gap={7} angle={70} width={0.7} />
        <filter id="hm-rough">
          <feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="2" seed="4" />
          <feDisplacementMap in="SourceGraphic" scale="2.2" />
        </filter>
      </defs>
      <rect width="1200" height="640" fill={PAPER} />

      <g filter="url(#hm-rough)">
        {/* the sun */}
        <circle cx="600" cy="250" r="190" fill={RED} opacity=".9" />
        <circle cx="600" cy="250" r="190" fill="url(#hm-sun)" opacity=".5" />

        {/* ground lines */}
        <path d="M40 560 C260 520 420 540 600 530 C800 520 980 540 1160 520" fill="none" stroke={INK} strokeWidth="1.6" />
        <path d="M80 600 C300 570 520 590 700 580 C880 572 1040 590 1150 575" fill="none" stroke={INK} strokeWidth="1" opacity=".6" />
        <path d="M60 560 L1140 560 L1140 640 L60 640 z" fill="url(#hm-ground)" opacity=".18" />

        {/* the round table in perspective */}
        <ellipse cx="600" cy="420" rx="230" ry="70" fill={PAPER} stroke={INK} strokeWidth="2.4" />
        <ellipse cx="600" cy="420" rx="230" ry="70" fill="url(#hm-table)" opacity=".35" />
        <path d="M370 420 v26 C370 486 830 486 830 446 v-26" fill="url(#hm-h0)" stroke={INK} strokeWidth="2.2" opacity=".85" />
        <path d="M600 490 v60 M560 552 h80" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />

        {/* the protected payment on the table: a coin stack and a lock */}
        <g transform="translate(600 408)">
          {[0, 1, 2, 3].map((k) => (
            <ellipse key={k} cx="0" cy={-k * 7} rx="34" ry="10" fill={PAPER} stroke={INK} strokeWidth="1.8" />
          ))}
          <text x="0" y="-22" textAnchor="middle" fill={INK} style={{ fontFamily: 'Georgia, serif', fontWeight: 700, fontSize: 15 }}>
            $
          </text>
          <g transform="translate(48 -30)">
            <rect x="-10" y="-2" width="20" height="16" rx="3" fill={PAPER} stroke={INK} strokeWidth="1.8" />
            <path d="M-6 -2 v-5 a6 6 0 0 1 12 0 v5" fill="none" stroke={INK} strokeWidth="1.8" />
          </g>
        </g>

        {/* the client, standing behind the table */}
        <g transform="translate(600 300)">
          <path d="M-30 50 C-30 10 -18 -12 0 -14 C18 -12 30 10 30 50 z" fill={INK} />
          <circle cx="0" cy="-36" r="16" fill={PAPER} stroke={INK} strokeWidth="2" />
          <path d="M-16 -40 C-14 -56 14 -58 16 -40 C10 -48 -8 -50 -16 -40 z" fill={INK} />
          <path d="M-30 18 L-58 -6" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          <circle cx="-62" cy="-10" r="7" fill={PAPER} stroke={INK} strokeWidth="1.8" />
        </g>

        {PEOPLE.map((p, i) => (
          <Figure key={p.role} p={p} i={i} />
        ))}

        {/* the moth's flight between the people working now */}
        <path d="M330 220 C380 120 450 140 470 170 C520 90 760 80 820 170 C850 200 870 210 870 222" fill="none" stroke={BLUE} strokeWidth="2.2" strokeDasharray="7 7" />
        {[
          [400, 150],
          [610, 112],
          [800, 150],
        ].map(([x, y]) => (
          <circle key={x} cx={x} cy={y} r="4.5" fill={PAPER} stroke={BLUE} strokeWidth="2" />
        ))}
        <g transform="translate(905 196) rotate(-18)">
          <path d="M0 0 C-22 -26 -38 -8 -26 6 C-36 14 -24 30 0 6 C24 30 36 14 26 6 C38 -8 22 -26 0 0 z" fill={PAPER} stroke={INK} strokeWidth="1.8" />
          <path d="M0 0 C-22 -26 -38 -8 -26 6 z" fill={`url(#hm-h0)`} opacity=".8" />
          <path d="M0 -6 v18" stroke={INK} strokeWidth="3" strokeLinecap="round" />
          <path d="M0 -6 l-5 -9 M0 -6 l5 -9" stroke={INK} strokeWidth="1.4" />
        </g>
        <path d="M928 160 l8 -14 M944 176 l14 -6 M914 152 l-2 -14" stroke={BLUE} strokeWidth="2" strokeLinecap="round" />

        {/* flag of an approved delivery */}
        <g transform="translate(1040 470)">
          <path d="M0 0 v-70" stroke={INK} strokeWidth="2.4" />
          <path d="M0 -70 l38 10 l-38 12 z" fill={BLUE} stroke={INK} strokeWidth="1.6" />
          <path d="M0 -70 l38 10 l-38 12 z" fill="url(#hm-h1)" opacity=".5" />
        </g>
        <path d="M842 520 C900 520 960 500 1040 470" fill="none" stroke={BLUE} strokeWidth="2" strokeDasharray="6 6" />
      </g>

      {/* hand-lettered notes */}
      <Label x={600} y={600} text="1. The client funds the table" sub="the payment is held safely until the work is approved" />
      <Label x={150} y={130} anchor="start" text="2. Professionals take a role" sub="any number of roles, from 3 up" />
      <Label x={1050} y={110} anchor="end" text="3. Green = working now" sub="the client chooses who starts (or spins the bottle)" color={GREEN} />
      <Label x={1060} y={380} anchor="end" text="4. Approved → paid" sub="released through WhoIsMoth" color={BLUE} />
      <Label x={250} y={530} text="open role" sub="click to join" />
    </svg>
  );
}
