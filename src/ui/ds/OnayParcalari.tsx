import type { ReactNode } from "react";
import type { IkonAd } from "../app/Ikon";
import { BasHarfler, Kutucuk } from "./Kutucuk";
import { tintOf, type TintAilesi } from "./tint";

/**
 * The parts of a confirmation window as `pencereler/onay.png` draws it. `OnayKonusu`: the thing the window is about (a file, a
 * client) as a tinted tile, its name and one grey line. `KapanirKalir`: two tinted boxes saying what the action closes (red) and
 * what stays (green), in the lawyer's words. The footer is `PencereAlt` with `tehlike` and the action's own name ("Dosyayı kapat").
 */
export function OnayKonusu({ ikon, ton = "red", ad, alt }: { ikon: IkonAd; ton?: TintAilesi; ad: ReactNode; alt?: ReactNode }) {
  return (
    <div className="onay-konu">
      <Kutucuk ikon={ikon} ton={ton} boyut="lg" />
      <div className="onay-konu-metin">
        <span className="onay-konu-ad">{ad}</span>
        {alt ? <span className="onay-konu-alt">{alt}</span> : null}
      </div>
    </div>
  );
}

export function KapanirKalir({ kapanir, kalir, kapanirBaslik = "Kapanır" }: { kapanir: ReactNode; kalir: ReactNode; /** The red box's word when "Kapanır" is not the right verb ("Kalkar", "İptal olur"). */ kapanirBaslik?: string }) {
  return (
    <div className="kapanir-kalir">
      <div className="kapanir"><h4>{kapanirBaslik}</h4><p>{kapanir}</p></div>
      <div className="kalir"><h4>Kalır</h4><p>{kalir}</p></div>
    </div>
  );
}

/** One line of what a bulk window will write: a tile (or initials), the name with one grey line, the value right-aligned; `sec` adds a tick at the left. */
export interface TopluSatir {
  id: string;
  ikon?: IkonAd;
  ton?: TintAilesi;
  ad: ReactNode;
  alt?: ReactNode;
  deger?: ReactNode;
  /** The initials of this name are drawn when there is no `ikon` (a client). */
  basHarf?: string;
  sec?: { isaretli: boolean; onDegis: () => void; etiket: string };
}

/**
 * The list of a bulk window as `pencereler/toplu.png` draws it: ONE scrollable list, one line per item, every value on the
 * right edge. The window's title carries the count and its footer the one filled button that names it.
 */
export function TopluListe({ satirlar, etiket }: { satirlar: readonly TopluSatir[]; etiket: string }) {
  return (
    <ul className="toplu-liste" aria-label={etiket}>
      {satirlar.map((x) => (
        <li key={x.id} className="toplu-satir">
          {x.sec ? <input type="checkbox" className="toplu-tik" aria-label={x.sec.etiket} checked={x.sec.isaretli} onChange={x.sec.onDegis} /> : null}
          {x.ikon ? <Kutucuk ikon={x.ikon} ton={x.ton ?? "blue"} /> : x.basHarf ? <BasHarfler ad={x.basHarf} ton={x.ton ?? tintOf(x.id)} /> : null}
          <span className="toplu-metin"><span className="toplu-ad">{x.ad}</span>{x.alt ? <span className="toplu-alt">{x.alt}</span> : null}</span>
          {x.deger ? <span className="toplu-deger">{x.deger}</span> : null}
        </li>
      ))}
    </ul>
  );
}

/** The one failure line of a bulk window: it names what was not saved. */
export function TopluHata({ children }: { children: ReactNode }) {
  return <p className="toplu-hata" role="alert">{children}</p>;
}
