// Morrow, the WhoIsMoth mascot. Original inline SVG artwork in three versions:
//   <MothEmblem />    static mark for navigation (favicon lives in app/icon.svg)
//   <HeroMoth />      larger, with a slow wingbeat, faint glow and float
//   <MothCompanion /> small, for loading/empty/complete states; `flutter` plays a short burst
// All motion is CSS and is switched off under prefers-reduced-motion.
import { useId } from 'react';

interface MothProps {
  size?: number;
  animated?: boolean;
  flutter?: boolean;
  glow?: boolean;
  detail?: boolean;
  className?: string;
  title?: string;
}

const WING_FORE = 'M84 48 C100 30 128 21 151 29 C147 46 132 60 108 66 C98 68 90 64 85 58 Z';
const WING_HIND = 'M84 60 C96 65 112 72 120 86 C113 100 97 101 88 91 C84 83 83 71 84 60 Z';

function Wing({ detail, eyeColor }: { detail: boolean; eyeColor: string }) {
  return (
    <>
      <path d={WING_HIND} fill="#302E36" stroke="#A9A6AE" strokeWidth="0.9" strokeLinejoin="round" />
      <path d={WING_FORE} fill="#29272E" stroke="#A9A6AE" strokeWidth="0.9" strokeLinejoin="round" />
      {detail && (
        <g>
          <path d="M88 53 C104 41 124 34 142 34" fill="none" stroke="#A9A6AE" strokeOpacity="0.35" strokeWidth="0.6" />
          <path d="M87 63 C99 70 108 78 113 88" fill="none" stroke="#A9A6AE" strokeOpacity="0.3" strokeWidth="0.6" />
          {/* constellation marking */}
          <polyline points="102,47 116,40 131,45 121,54 104,57" fill="none" stroke={eyeColor} strokeOpacity="0.5" strokeWidth="0.55" />
          <polyline points="97,76 107,84 101,92" fill="none" stroke={eyeColor} strokeOpacity="0.4" strokeWidth="0.55" />
          {[
            [102, 47, 1.1],
            [116, 40, 1.4],
            [131, 45, 1],
            [121, 54, 1.2],
            [104, 57, 0.9],
            [97, 76, 1],
            [107, 84, 1.2],
            [101, 92, 0.8],
          ].map(([cx, cy, r]) => (
            <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill="#EDE6D8" fillOpacity="0.85" />
          ))}
        </g>
      )}
    </>
  );
}

export function Moth({ size = 40, animated = false, flutter = false, glow = false, detail = true, className = '', title }: MothProps) {
  const id = useId().replace(/:/g, '');
  const lavender = '#B9ADDA';
  const classes = ['moth', animated && 'moth-animated', flutter && 'moth-flutter', className].filter(Boolean).join(' ');
  return (
    <svg
      viewBox="0 0 160 120"
      width={size}
      height={(size * 120) / 160}
      className={classes}
      role={title ? 'img' : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <filter id={`eyeglow-${id}`} x="-200%" y="-200%" width="500%" height="500%">
          <feGaussianBlur stdDeviation="1.6" result="b" />
          <feMerge>
            <feMergeNode in="b" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        {glow && (
          <radialGradient id={`halo-${id}`} cx="50%" cy="48%" r="50%">
            <stop offset="0%" stopColor="#A79BC6" stopOpacity="0.16" />
            <stop offset="100%" stopColor="#A79BC6" stopOpacity="0" />
          </radialGradient>
        )}
      </defs>
      {glow && <ellipse className="moth-halo" cx="80" cy="58" rx="78" ry="56" fill={`url(#halo-${id})`} />}

      <g className="moth-wing moth-wing-l">
        <g transform="translate(160 0) scale(-1 1)">
          <Wing detail={detail} eyeColor={lavender} />
        </g>
      </g>
      <g className="moth-wing moth-wing-r">
        <Wing detail={detail} eyeColor={lavender} />
      </g>

      {/* antennae */}
      <path d="M78.5 36 C73 25 65 19 55 16" fill="none" stroke="#A9A6AE" strokeWidth="0.9" strokeLinecap="round" />
      <path d="M81.5 36 C87 25 95 19 105 16" fill="none" stroke="#A9A6AE" strokeWidth="0.9" strokeLinecap="round" />
      {detail && (
        <g stroke="#A9A6AE" strokeWidth="0.5" strokeOpacity="0.6" strokeLinecap="round">
          <path d="M70 23 l-3 -4 M65 20 l-3 -3 M60 18 l-2 -3" />
          <path d="M90 23 l3 -4 M95 20 l3 -3 M100 18 l2 -3" />
        </g>
      )}

      {/* body */}
      <path d="M76.5 60 C74.5 72 76.5 86 80 95 C83.5 86 85.5 72 83.5 60 Z" fill="#24222A" stroke="#A9A6AE" strokeWidth="0.9" />
      {detail && <path d="M77.5 70 H82.5 M78 78 H82 M78.6 86 H81.4" stroke="#A9A6AE" strokeOpacity="0.45" strokeWidth="0.55" />}
      <ellipse cx="80" cy="51" rx="5.4" ry="9.5" fill="#2C2A31" stroke="#A9A6AE" strokeWidth="0.9" />
      <circle cx="80" cy="39.5" r="5" fill="#24222A" stroke="#A9A6AE" strokeWidth="0.9" />
      <g filter={`url(#eyeglow-${id})`} className="moth-eyes">
        <circle cx="77.9" cy="39" r="1.15" fill={lavender} />
        <circle cx="82.1" cy="39" r="1.15" fill={lavender} />
      </g>
    </svg>
  );
}

export function MothEmblem({ size = 34 }: { size?: number }) {
  return <Moth size={size} detail={false} />;
}

export function HeroMoth({ size = 300 }: { size?: number }) {
  return <Moth size={size} animated glow className="moth-float" title="Morrow, the WhoIsMoth mascot" />;
}

export function MothCompanion({ size = 64, flutter = false, still = false }: { size?: number; flutter?: boolean; still?: boolean }) {
  return <Moth size={size} animated={!still} flutter={flutter} />;
}
