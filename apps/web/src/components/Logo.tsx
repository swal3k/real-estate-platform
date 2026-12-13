/** House outline with a door knob dot, as in the brand sketch. Decorative: the link around it carries the name. */
export function LogoMark({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true" className="logo-mark">
      <path d="M3 11.2 12 4l9 7.2" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 9.6V20h13V9.6" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
      <circle cx="12" cy="14.6" r="2" fill="var(--amber)" />
    </svg>
  );
}
