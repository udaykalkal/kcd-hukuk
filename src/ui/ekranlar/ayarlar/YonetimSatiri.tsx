import type { ReactNode } from "react";
import type { IkonAd } from "../../app/Ikon";
import { AyarSatiri, ListeSatiri, Rozet, type TintAilesi } from "../../ds";

/**
 * One tool of Ayarlar. In a list card (Gelişmiş) it is a row: its name, its state under it, a chevron; the whole row opens the
 * tool's window. With `ayar` it is a settings line (tinted tile, one sentence, a small pill with the waiting count and "Aç").
 * The window is drawn beside the row (not inside it) while it is open.
 */
export function YonetimSatiri({ baslik, durum, ipucu, acik, onAc, children, ayar }: { baslik: string; durum: ReactNode; ipucu?: string; acik: boolean; onAc: () => void; children?: ReactNode; ayar?: { ikon: IkonAd; ton: TintAilesi; alt: string; rozet: string; rozetTon: TintAilesi } }) {
  if (ayar) {
    return (
      <>
        <AyarSatiri ikon={ayar.ikon} ton={ayar.ton} baslik={baslik} alt={ayar.alt} etiket={baslik} sag={<><Rozet ton={ayar.rozetTon}>{ayar.rozet}</Rozet><button type="button" className="btn" aria-label={`${baslik} · Aç`} onClick={onAc}>Aç</button></>} />
        {acik ? children : null}
      </>
    );
  }
  return (
    <>
      <ListeSatiri ton="accent" baslik={baslik} alt={durum} ipucu={ipucu} sag={<span className="ay-yon" aria-hidden="true">›</span>} onClick={onAc} />
      {acik ? <li className="ls-pencere">{children}</li> : null}
    </>
  );
}
