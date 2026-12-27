'use client';

export type MascotPose = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;

const POSE_LABELS: Record<MascotPose, string> = {
  1: 'Whoismoth smiling guide',
  2: 'Whoismoth curious thinker',
  3: 'Whoismoth looking forward',
  4: 'Whoismoth drifting happily',
  5: 'Whoismoth waving hello',
  6: 'Whoismoth celebrating a launch',
  7: 'Whoismoth floating scout',
  8: 'Whoismoth presenting ideas',
  9: 'Whoismoth spotting a niche',
};

export function Mascot({
  pose = 5,
  size = 96,
  glow = true,
  float = false,
  className = '',
  alt,
  style,
}: {
  pose?: MascotPose;
  size?: number;
  glow?: boolean;
  float?: boolean;
  className?: string;
  alt?: string;
  style?: React.CSSProperties;
}) {
  return (
    <span
      className={`wm-mascot ${float ? 'wm-mascot-float' : ''} ${className}`.trim()}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: size,
        height: size,
        position: 'relative',
        flexShrink: 0,
        ...style,
      }}
    >
      {glow && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: '10%',
            borderRadius: '999px',
            background: 'radial-gradient(circle, rgba(184, 255, 0, 0.34) 0%, rgba(34, 197, 94, 0.14) 50%, transparent 74%)',
            filter: 'blur(12px)',
            pointerEvents: 'none',
          }}
        />
      )}
      <img
        src={`/images/mascot/moth-${pose}.png`}
        alt={alt ?? POSE_LABELS[pose]}
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'contain',
          position: 'relative',
          zIndex: 1,
          display: 'block',
          filter: glow ? 'drop-shadow(0 8px 18px rgba(184, 255, 0, 0.18))' : undefined,
        }}
      />
    </span>
  );
}
