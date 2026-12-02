import type { ReactNode } from "react";
import { Ikon, type IkonAd } from "../../app/Ikon";
import { Kutucuk, Rozet, type TintAilesi } from "../../ds";

/** One thing that waits for the lawyer: its tile, two lines, ONE state pill (or a chevron when it only opens something). */
export interface DikkatOgesi {
  id: string;
  ikon: IkonAd;
  ton: TintAilesi;
  baslik: string;
  alt?: string;
  /** The state pill ("Gecikti", "Sonuç bekliyor"); an item with none shows a chevron. */
  durum?: { metin: string; ton: TintAilesi };
  href?: string;
  onClick?: () => void;
  /** The row's own control after the pill (the tick of an overdue task). */
  eylem?: ReactNode;
  /** An item that opens more lines under itself. */
  acik?: boolean;
  /** A line under an opened item. */
  girinti?: boolean;
}

/**
 * Bugün's right column (release 2.21): everything that waits for the lawyer as ONE list in one card: a result to enter, an
 * overdue deadline, rate proposals, powers of attorney ending, a refused key. It replaces the notice stack above the day.
 */
export function DikkatBekleyenler({ ogeler, sayi }: { ogeler: readonly DikkatOgesi[]; sayi: number }) {
  if (ogeler.length === 0) return null;
  return (
    <aside className="dk" aria-label="Dikkat bekleyenler">
      <header className="dk-ust">
        <h2>Dikkat bekleyenler</h2>
        <span className="dk-sayi num">{sayi.toLocaleString("tr-TR")}</span>
      </header>
      <ul className="dk-liste">
        {ogeler.map((o) => {
          const ic = (
            <>
              <Kutucuk ikon={o.ikon} ton={o.ton} />
              <span className="dk-metin">
                <span className="dk-baslik">{o.baslik}</span>
                {o.alt ? <span className="dk-alt">{o.alt}</span> : null}
              </span>
              {o.durum ? <Rozet ton={o.durum.ton}>{o.durum.metin}</Rozet> : <span className={`dk-ok${o.acik ? " acik" : ""}`} aria-hidden="true"><Ikon ad={o.acik ? "chevD" : "chevR"} /></span>}
            </>
          );
          return (
            <li key={o.id} className={`dk-oge${o.girinti ? " dk-girinti" : ""}`}>
              {o.href ? (
                <a className="dk-ana" href={o.href}>{ic}</a>
              ) : o.onClick ? (
                <button type="button" className="dk-ana" aria-expanded={o.acik === undefined ? undefined : o.acik} onClick={o.onClick}>{ic}</button>
              ) : (
                <div className="dk-ana">{ic}</div>
              )}
              {o.eylem ? <span className="dk-eylem">{o.eylem}</span> : null}
            </li>
          );
        })}
      </ul>
    </aside>
  );
}
