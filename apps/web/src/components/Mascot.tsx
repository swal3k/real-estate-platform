/**
 * Lokum's guide: a little house (the logo, given a face) holding a magnifying glass, because it looks for what a
 * listing does not say. Built from simple shapes so it stays crisp at any size and takes its colours from the theme.
 * Decorative unless given a label.
 */
export function Mascot({ size = 120, className, label }: { size?: number; className?: string; label?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={['mascot', className].filter(Boolean).join(' ')}
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      {/* chimney, then the house body */}
      <rect x="76" y="22" width="11" height="22" rx="2.5" fill="var(--primary-strong)" />
      <rect x="24" y="48" width="66" height="58" rx="14" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
      {/* roof, drawn with a thick round stroke so its corners are soft */}
      <path d="M19 56 L57 23 L95 56 Z" fill="var(--primary-strong)" stroke="var(--primary-strong)" strokeWidth="7" strokeLinejoin="round" />
      <path d="M33 54 L81 54" stroke="var(--amber)" strokeWidth="4" strokeLinecap="round" />
      {/* face: eyes blink (see .mascot__eyes), cheeks, smile */}
      <g className="mascot__eyes">
        <ellipse cx="45" cy="75" rx="4" ry="5.5" fill="var(--ink)" />
        <ellipse cx="68" cy="75" rx="4" ry="5.5" fill="var(--ink)" />
        <circle cx="46.4" cy="73" r="1.4" fill="var(--surface)" />
        <circle cx="69.4" cy="73" r="1.4" fill="var(--surface)" />
      </g>
      <ellipse cx="37" cy="85" rx="5" ry="3" fill="var(--amber)" opacity="0.6" />
      <ellipse cx="76" cy="85" rx="5" ry="3" fill="var(--amber)" opacity="0.6" />
      <path d="M50 86 Q56.5 92 63 86" fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeLinecap="round" />
      {/* the door, as in the logo */}
      <rect x="51" y="95" width="11" height="11" rx="3" fill="var(--amber)" />
      {/* magnifying glass */}
      <g className="mascot__glass">
        <path d="M100 98 L110 110" stroke="var(--ink)" strokeWidth="6" strokeLinecap="round" />
        <circle cx="92" cy="88" r="13" fill="var(--primary-tint)" fillOpacity="0.9" stroke="var(--ink)" strokeWidth="3" />
        <path d="M85 83 Q88 79 93 79" fill="none" stroke="var(--surface)" strokeWidth="2.5" strokeLinecap="round" />
      </g>
    </svg>
  );
}
