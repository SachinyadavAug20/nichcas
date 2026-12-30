interface PeahenMarkProps {
  size?: number;
  className?: string;
  accent?: string;
  title?: string;
  strokeWidth?: number;
}

/**
 * Monoline geometric peahen, used for stickers, favicons, and the trophy.
 * Kept deliberately simple so it stays legible at 24px and at 8 feet.
 */
export function PeahenMark({ size = 48, className, accent = 'var(--mint-bar)', title, strokeWidth = 3 }: PeahenMarkProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      className={className}
      role={title ? 'img' : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <circle cx="24" cy="21" r="11" fill={accent} opacity="0.9" />
      <path
        d="M13.5 19.5 L6.5 22 L13.5 25 Z"
        fill="var(--cta-yellow)"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path d="M20 10.5 C19 7.5 21 5 23.5 4.5" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="19" cy="6" r="2.1" fill="var(--accent-bubblegum)" stroke="currentColor" strokeWidth="2" />
      <circle cx="25" cy="3.6" r="2.1" fill="var(--cta-yellow)" stroke="currentColor" strokeWidth="2" />
      <circle cx="31" cy="6.5" r="2.1" fill="var(--mint-bar)" stroke="currentColor" strokeWidth="2" />
      <path
        d="M20 31 C21 38 28 42 34 44 C45 36 56 42 55 51 C48 60 30 60 21 51 C17 47 17 38 20 31 Z"
        fill={accent}
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path
        d="M53 48 C59 42 61 32 59.5 25 C55 33 49 38 43 41"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M36 43 C41 40 47 43 48 48 C44 52 38 51 36 48 Z"
        fill="var(--window-cream)"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path d="M31 59 L29 62 M42 59 L44 62" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" />
      <circle cx="26.5" cy="18.5" r="1.8" fill="currentColor" />
    </svg>
  );
}
