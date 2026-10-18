// Decorative, synthetic portrait used behind locked results. It is drawn here,
// identical for every report, and never represents the real account.
export function SyntheticAvatar({ variant, size = 72 }: { variant: 'a' | 'b'; size?: number }) {
  return (
    <svg viewBox="0 0 80 80" width={size} height={size} aria-hidden="true" className="rounded-full bg-ink-deep">
      <circle cx="40" cy="40" r="39.5" fill="#201F25" stroke="rgba(237,230,216,0.14)" />
      {variant === 'a' ? (
        <g fill="none" stroke="#A9A6AE" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M24 44 C22 26 30 17 40 17 C51 17 58 26 56 44 C55 52 57 58 60 62" />
          <path d="M24 44 C24 52 22 58 19 62" />
          <ellipse cx="40" cy="36" rx="10.5" ry="12.5" />
          <path d="M33 33 C35 31 37 31 38 32 M42 32 C43 31 45 31 47 33" strokeOpacity="0.6" />
          <path d="M37 42 C39 43.5 41 43.5 43 42" strokeOpacity="0.6" />
          <path d="M18 76 C20 62 30 55 40 55 C50 55 60 62 62 76" />
        </g>
      ) : (
        <g fill="none" stroke="#A9A6AE" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
          <path d="M28.5 33 C28 22 34 17 40.5 17 C48 17 53 22 52 33" />
          <path d="M29 30 C34 27 44 25 52 30" strokeOpacity="0.6" />
          <path d="M29 33 C29 44 33 50 40.5 50 C48 50 52 44 52 33" />
          <path d="M34.5 35 C36 34 37.5 34 38.5 35 M43 35 C44 34 45.5 34 47 35" strokeOpacity="0.6" />
          <path d="M37.5 43 C39.5 44 41.5 44 43.5 43" strokeOpacity="0.6" />
          <path d="M35 50 L35 55 M46 50 L46 55" />
          <path d="M16 76 C18 62 28 55 40.5 55 C53 55 63 62 65 76" />
        </g>
      )}
    </svg>
  );
}
