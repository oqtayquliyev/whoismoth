'use client';

// Crisp circular SVG country flags (no emoji used as primary UI icons).

function flagMarkup(code: string) {
  switch (code.toUpperCase()) {
    case 'DE':
      return (
        <>
          <rect width="24" height="8" y="0" fill="#111111" />
          <rect width="24" height="8" y="8" fill="#dc2626" />
          <rect width="24" height="8" y="16" fill="#facc15" />
        </>
      );
    case 'FR':
      return (
        <>
          <rect width="8" height="24" x="0" fill="#1d4ed8" />
          <rect width="8" height="24" x="8" fill="#ffffff" />
          <rect width="8" height="24" x="16" fill="#dc2626" />
        </>
      );
    case 'NL':
      return (
        <>
          <rect width="24" height="8" y="0" fill="#dc2626" />
          <rect width="24" height="8" y="8" fill="#ffffff" />
          <rect width="24" height="8" y="16" fill="#1d4ed8" />
        </>
      );
    case 'IT':
      return (
        <>
          <rect width="8" height="24" x="0" fill="#15803d" />
          <rect width="8" height="24" x="8" fill="#ffffff" />
          <rect width="8" height="24" x="16" fill="#dc2626" />
        </>
      );
    case 'ES':
      return (
        <>
          <rect width="24" height="6" y="0" fill="#b91c1c" />
          <rect width="24" height="12" y="6" fill="#facc15" />
          <rect width="24" height="6" y="18" fill="#b91c1c" />
        </>
      );
    case 'AT':
      return (
        <>
          <rect width="24" height="8" y="0" fill="#dc2626" />
          <rect width="24" height="8" y="8" fill="#ffffff" />
          <rect width="24" height="8" y="16" fill="#dc2626" />
        </>
      );
    case 'CH':
      return (
        <>
          <rect width="24" height="24" fill="#dc2626" />
          <rect width="4" height="12" x="10" y="6" fill="#ffffff" />
          <rect width="12" height="4" x="6" y="10" fill="#ffffff" />
        </>
      );
    case 'SE':
      return (
        <>
          <rect width="24" height="24" fill="#1d4ed8" />
          <rect width="4" height="24" x="7" fill="#facc15" />
          <rect width="24" height="4" y="10" fill="#facc15" />
        </>
      );
    case 'JP':
      return (
        <>
          <rect width="24" height="24" fill="#ffffff" />
          <circle cx="12" cy="12" r="5.5" fill="#dc2626" />
        </>
      );
    case 'AE':
      return (
        <>
          <rect width="24" height="8" y="0" fill="#15803d" />
          <rect width="24" height="8" y="8" fill="#ffffff" />
          <rect width="24" height="8" y="16" fill="#111111" />
          <rect width="6" height="24" x="0" fill="#dc2626" />
        </>
      );
    case 'AZ':
      return (
        <>
          <rect width="24" height="8" y="0" fill="#0284c7" />
          <rect width="24" height="8" y="8" fill="#dc2626" />
          <rect width="24" height="8" y="16" fill="#16a34a" />
        </>
      );
    case 'PL':
      return (
        <>
          <rect width="24" height="12" y="0" fill="#ffffff" />
          <rect width="24" height="12" y="12" fill="#dc2626" />
        </>
      );
    case 'US':
      return (
        <>
          <rect width="24" height="24" fill="#b91c1c" />
          <rect width="24" height="3" y="3" fill="#ffffff" />
          <rect width="24" height="3" y="9" fill="#ffffff" />
          <rect width="24" height="3" y="15" fill="#ffffff" />
          <rect width="24" height="3" y="21" fill="#ffffff" />
          <rect width="12" height="12" fill="#1e3a8a" />
        </>
      );
    case 'GB':
      return (
        <>
          <rect width="24" height="24" fill="#1e3a8a" />
          <path d="M0 0L24 24M24 0L0 24" stroke="#ffffff" strokeWidth="4" />
          <path d="M0 0L24 24M24 0L0 24" stroke="#dc2626" strokeWidth="1.8" />
          <rect width="5" height="24" x="9.5" fill="#ffffff" />
          <rect width="24" height="5" y="9.5" fill="#ffffff" />
          <rect width="3" height="24" x="10.5" fill="#dc2626" />
          <rect width="24" height="3" y="10.5" fill="#dc2626" />
        </>
      );
    case 'CA':
      return (
        <>
          <rect width="6" height="24" x="0" fill="#dc2626" />
          <rect width="12" height="24" x="6" fill="#ffffff" />
          <rect width="6" height="24" x="18" fill="#dc2626" />
          <circle cx="12" cy="12" r="3" fill="#dc2626" />
        </>
      );
    case 'AU':
      return (
        <>
          <rect width="24" height="24" fill="#1e3a8a" />
          <rect width="11" height="11" fill="#1e3a8a" />
          <rect width="3" height="11" x="4" fill="#ffffff" />
          <rect width="11" height="3" y="4" fill="#ffffff" />
          <rect width="1.6" height="11" x="4.7" fill="#dc2626" />
          <rect width="11" height="1.6" y="4.7" fill="#dc2626" />
          <circle cx="17" cy="16" r="1.4" fill="#ffffff" />
          <circle cx="19" cy="8" r="1.1" fill="#ffffff" />
        </>
      );
    case 'SG':
      return (
        <>
          <rect width="24" height="12" y="0" fill="#dc2626" />
          <rect width="24" height="12" y="12" fill="#ffffff" />
        </>
      );
    case 'BE':
      return (
        <>
          <rect width="8" height="24" x="0" fill="#111111" />
          <rect width="8" height="24" x="8" fill="#facc15" />
          <rect width="8" height="24" x="16" fill="#dc2626" />
        </>
      );
    case 'IE':
      return (
        <>
          <rect width="8" height="24" x="0" fill="#16a34a" />
          <rect width="8" height="24" x="8" fill="#ffffff" />
          <rect width="8" height="24" x="16" fill="#ea580c" />
        </>
      );
    case 'WW':
      return (
        <>
          <rect width="24" height="24" fill="#0d3d22" />
          <circle cx="12" cy="12" r="7" fill="none" stroke="#b8ff00" strokeWidth="1.5" />
          <ellipse cx="12" cy="12" rx="3.4" ry="7" fill="none" stroke="#b8ff00" strokeWidth="1.2" />
          <line x1="5" y1="12" x2="19" y2="12" stroke="#b8ff00" strokeWidth="1.2" />
        </>
      );
    default:
      return null;
  }
}

export function CountryFlagCircle({ code, size = 18, title }: { code: string; size?: number; title?: string }) {
  const iso = (code || 'WW').toUpperCase().slice(0, 2);
  const markup = flagMarkup(iso);

  if (!markup) {
    return (
      <span
        title={title || iso}
        aria-label={title || iso}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: size,
          height: size,
          borderRadius: '50%',
          background: '#0d3d22',
          color: '#b8ff00',
          fontSize: Math.max(8, Math.round(size * 0.44)),
          fontWeight: 600,
          letterSpacing: '-0.02em',
          flexShrink: 0,
          border: '1px solid rgba(15, 23, 42, 0.14)',
        }}
      >
        {iso}
      </span>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      role="img"
      aria-label={title || iso}
      style={{
        borderRadius: '50%',
        flexShrink: 0,
        display: 'inline-block',
        border: '1px solid rgba(15, 23, 42, 0.14)',
        boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
      }}
    >
      <title>{title || iso}</title>
      {markup}
    </svg>
  );
}
