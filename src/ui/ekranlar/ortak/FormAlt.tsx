import type { ReactNode } from "react";
import { Anahtar, NedenSatiri } from "../../ds";
import { kaydedildi } from "../../../oturum/kayitSonucu";
import type { KomutYaniti } from "../../../oturum/komutKos";

/** What a form tells the window that holds it after a save: the command's activity line ("Görev eklendi · G-0123"). */
export interface YeniBitti {
  etkinlik: string | null;
  /** The change is only on the waiting list: whoever holds the form must not say it was added. */
  bekliyor: boolean;
}

export const formSonucu = (y: KomutYaniti): YeniBitti => ({ etkinlik: y.etkinlik, bekliyor: !kaydedildi(y) });

/** What every form of the Yeni window receives; the old places that draw the same form leave the optional parts out. */
export interface YeniFormOz {
  /** Shown at the top of the form before its own fields (the old places put their dosya / müvekkil drop-down here). */
  ust?: ReactNode;
  onBitti: (b: YeniBitti) => void;
  onKapat: () => void;
  ardisik?: boolean;
  onArdisik?: (v: boolean) => void;
}

/** The buttons at the foot of a form: save and cancel at the right, "bir tane daha" at the left (only in the Yeni window). */
export function FormAlt({ dugme, mesgul, devre = false, onKapat, ardisik, onArdisik, ipucu }: { dugme: string; mesgul: boolean; devre?: boolean; onKapat: () => void; ardisik?: boolean | undefined; onArdisik?: ((v: boolean) => void) | undefined; ipucu?: string }) {
  return (
    <div className="btn-row">
      <button type="submit" className="btn primary" disabled={mesgul || devre} title={devre ? ipucu : undefined}>{dugme}</button>
      <button type="button" className="btn" onClick={onKapat}>Vazgeç</button>
      {onArdisik ? (
        <div className="yn-bir-daha"><Anahtar etiket="Kaydedince bir tane daha ekle" acik={ardisik === true} onDegis={onArdisik} /></div>
      ) : null}
      {devre ? <NedenSatiri neden={ipucu} /> : null}
    </div>
  );
}
