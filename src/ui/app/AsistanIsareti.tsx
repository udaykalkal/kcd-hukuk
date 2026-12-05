import { ikonYolu } from "./Ikon";

/**
 * The mark of the assistant (2.31): the outline sparkle in the accent ink on a soft round of the same colour, so it follows the look
 * that is chosen. It is decoration; the words next to it name the page. `boyut` is its side in pixels.
 */
export function AsistanIsareti({ boyut = 30 }: { boyut?: number }) {
  return (
    <svg className="as-isaret-svg" width={boyut} height={boyut} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="16" fill="var(--accent-wash)" />
      <g transform="translate(7 7) scale(.75)" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ikonYolu("spark") }} />
    </svg>
  );
}
