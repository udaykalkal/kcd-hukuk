import { ikonYolu } from "./Ikon";

/**
 * The mark of the assistant (2.22.2): four equal round-capped arcs (blue, purple, pink, orange) around an outline sparkle in the accent
 * ink. It is decoration; the words next to it name the page. `boyut` is its side in pixels (30 beside the title, 18 in the side menu).
 */
export function AsistanIsareti({ boyut = 30 }: { boyut?: number }) {
  return (
    <svg className="as-isaret-svg" width={boyut} height={boyut} viewBox="0 0 32 32" fill="none" aria-hidden="true" focusable="false">
      <g strokeWidth="2.4" strokeLinecap="round">
      <path d="M18.11 2.67A13.5 13.5 0 0 1 29.33 13.89" stroke="var(--as-mavi)" />
      <path d="M29.33 18.11A13.5 13.5 0 0 1 18.11 29.33" stroke="var(--as-mor)" />
      <path d="M13.89 29.33A13.5 13.5 0 0 1 2.67 18.11" stroke="var(--as-pembe)" />
      <path d="M2.67 13.89A13.5 13.5 0 0 1 13.89 2.67" stroke="var(--as-turuncu)" />
      </g>
      <g transform="translate(9.5 9.5) scale(.5417)" stroke="var(--accent)" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: ikonYolu("spark") }} />
    </svg>
  );
}
