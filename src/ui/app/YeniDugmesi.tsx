import { AcilirMenu } from "../ekranlar/ortak/AcilirMenu";
import { MenuBasligi, MenuSatiri } from "../ds";
import { KALEMLER, KALEM_TONU, YENI_GRUPLARI } from "./YeniMenu";

/**
 * The one filled "Yeni" of the top right: a menu of the twelve kinds under three small headings with tinted tiles
 * (`pencereler/menuler.png`). A kind then opens its own form window (`YeniMenu` with the kind given), so the lawyer
 * never meets a second grid. `onSec` gets the kind's name.
 */
export function YeniDugmesi({ onSec }: { onSec: (kalem: string) => void }) {
  return (
    <AcilirMenu etiket="Yeni" baslik="Yeni" ad="Yeni" ikon="plus" kisaAd="Yeni" sinif="btn primary yeni-dugme">
      {(kapat) => (
        <div className="yeni-menu">
          {YENI_GRUPLARI.map((g) => (
            <div key={g} role="group" aria-label={g}>
              <MenuBasligi>{g}</MenuBasligi>
              {KALEMLER.filter((k) => k.grup === g).map((k) => (
                <MenuSatiri key={k.ad} ad={k.ad} ikon={k.ikon} ton={KALEM_TONU[k.ad] ?? "blue"} onClick={() => { kapat(); onSec(k.ad); }} />
              ))}
            </div>
          ))}
        </div>
      )}
    </AcilirMenu>
  );
}
