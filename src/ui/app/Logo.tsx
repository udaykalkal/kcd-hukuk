/**
 * The office's mark: K C D together in the paper serif on the firm's navy, with the two thin rules of the firm's
 * wordmark. Drawn in place, so it needs no file and looks the same on every host.
 */
export function Logo({ boy = 26 }: { boy?: number }) {
  return (
    <svg className="logo" width={boy} height={boy} viewBox="0 0 512 512" aria-hidden="true" focusable="false">
      <rect width="512" height="512" rx="108" fill="#141b2d" />
      <text x="262" y="302" textAnchor="middle" fontFamily="var(--font-paper)" fontSize="172" letterSpacing="14" fill="#f4f1ea">KCD</text>
      <g stroke="#f4f1ea" strokeWidth="8">
        <line x1="256" y1="140" x2="420" y2="140" />
        <line x1="92" y1="372" x2="256" y2="372" />
      </g>
    </svg>
  );
}
