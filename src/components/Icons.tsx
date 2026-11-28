const base = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const

export const BackIcon = () => (
  <svg {...base} aria-hidden="true">
    <path d="M15 5l-7 7 7 7" />
  </svg>
)

export const SoundIcon = ({ muted }: { muted: boolean }) => (
  <svg {...base} aria-hidden="true">
    <path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor" stroke="none" />
    {muted ? <path d="M17 9l5 6M22 9l-5 6" /> : <path d="M16.5 8.5a5 5 0 010 7M19 6a8.5 8.5 0 010 12" />}
  </svg>
)

export const BoltIcon = () => (
  <svg {...base} aria-hidden="true">
    <path d="M13 2L4 14h7l-1 8 9-12h-7z" fill="currentColor" stroke="none" />
  </svg>
)
