import type { ReactNode } from "react";

/**
 * Cards with figures (docs/devir/APPLE-ORNEKLER.md §4): a white card with a title ("Mali · Gelir"), inside it grey tiles
 * (label grey, the figure 24 semibold, an owed amount red), then the card's one button. Mali, the Bugün counts, the
 * Müvekkil strip and the totals of a report draw through these parts.
 */
export function RakamKarti({ baslik, bilgi, dugme, children, etiket }: { baslik?: ReactNode; /** Grey, at the right of the title. */ bilgi?: ReactNode; /** The card's button row under the tiles. */ dugme?: ReactNode; children: ReactNode; etiket?: string | undefined }) {
  return (
    <section className="rk" aria-label={etiket}>
      {baslik || bilgi ? (
        <header className="rk-h">
          {baslik ? <h3 className="rk-t">{baslik}</h3> : null}
          {bilgi ? <span className="rk-b">{bilgi}</span> : null}
        </header>
      ) : null}
      <div className="rk-kutular">{children}</div>
      {dugme ? <div className="rk-d">{dugme}</div> : null}
    </section>
  );
}

/** One grey tile: the label over the figure, a short grey line under it. A tile that leads somewhere is a button or a link. */
export function RakamKutusu({ ad, deger, alt, ton, onClick, href, baslik }: { ad: ReactNode; deger: ReactNode; alt?: ReactNode; /** "bad" for an amount owed or a deadline missed. */ ton?: "bad" | "good" | undefined; onClick?: (() => void) | undefined; href?: string | undefined; /** The tile's hover text. */ baslik?: string | undefined }) {
  const ic = (
    <>
      <span className="rk-ad">{ad}</span>
      <span className={ton ? `rk-deger num ${ton}` : "rk-deger num"}>{deger}</span>
      {alt ? <span className="rk-alt">{alt}</span> : null}
    </>
  );
  if (href) return <a className="rk-kutu" href={href} title={baslik}>{ic}</a>;
  if (onClick) return <button type="button" className="rk-kutu" onClick={onClick} title={baslik}>{ic}</button>;
  return <div className="rk-kutu" title={baslik}>{ic}</div>;
}
