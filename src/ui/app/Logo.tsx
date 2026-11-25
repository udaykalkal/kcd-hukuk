/**
 * The office's mark: K C D together in the paper serif on the firm's navy, with the two thin rules of the firm's
 * wordmark (the top one takes the palette's accent; in the office's own look it stays the letters' colour). Drawn in place, so it needs no file and looks the same on every host.
 */
export function Logo({ boy = 26 }: { boy?: number }) {
  return (
    <svg className="logo" width={boy} height={boy} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="108" fill="var(--logo-bg)" />
      <text x="262" y="302" textAnchor="middle" fontFamily="var(--font-paper)" fontSize="172" letterSpacing="14" fill="var(--logo-fg)">KCD</text>
      <g strokeWidth="8">
        <line x1="256" y1="140" x2="420" y2="140" stroke="var(--logo-rule)" />
        <line x1="92" y1="372" x2="256" y2="372" stroke="var(--logo-fg)" />
      </g>
    </svg>
  );
}
