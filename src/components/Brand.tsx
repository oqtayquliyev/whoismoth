// WHOISMOTH mark: an obsidian-green badge with a glowing electric-lime moth drawn toward the light.
export function MothMark({ size = 32, title }: { size?: number; title?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true} aria-label={title}>
      <circle cx="16" cy="16" r="16" fill="#0d170f" />
      <circle cx="16" cy="16" r="14.6" fill="none" stroke="#b8ff00" strokeWidth="1.2" strokeOpacity="0.6" />
      <g fill="#b8ff00">
        <path d="M15.4 15.2C13.6 11 10.2 8.2 6.9 8.6c-1.5.2-1.9 1.9-1 3.6 1.4 2.6 4.6 4.6 9.5 4.4z" />
        <path d="M16.6 15.2C18.4 11 21.8 8.2 25.1 8.6c1.5.2 1.9 1.9 1 3.6-1.4 2.6-4.6 4.6-9.5 4.4z" />
        <path d="M15.3 17.4c-2.6.2-4.9 1.6-5.6 3.6-.4 1.2.5 2.2 1.7 1.8 1.7-.6 3.2-2.6 3.9-5.4z" />
        <path d="M16.7 17.4c2.6.2 4.9 1.6 5.6 3.6.4 1.2-.5 2.2-1.7 1.8-1.7-.6-3.2-2.6-3.9-5.4z" />
        <rect x="15.05" y="12.6" width="1.9" height="11.4" rx=".95" />
      </g>
      <path d="M15.5 13c-.4-1.9-1.5-3.4-3-4.2M16.5 13c.4-1.9 1.5-3.4 3-4.2" stroke="#b8ff00" strokeWidth="1.1" strokeLinecap="round" fill="none" />
    </svg>
  );
}

export function Wordmark() {
  return <span className="wordmark">whoismoth</span>;
}
