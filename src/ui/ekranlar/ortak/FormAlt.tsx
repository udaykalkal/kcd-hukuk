import type { ReactNode } from "react";
import { KaydetDugmesi, NedenSatiri } from "../../ds";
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

/**
 * The buttons at the foot of a form: save and cancel. 19-SB-04: the "bir tane daha" switch is not on the first screen any more
 * (the notice after saving offers "Bir tane daha"); `ardisik` / `onArdisik` are still accepted so a form that passes them keeps compiling.
 */
export function FormAlt({ dugme, mesgul, devre = false, onKapat, ipucu }: { dugme: string; mesgul: boolean; devre?: boolean; onKapat: () => void; ardisik?: boolean | undefined; onArdisik?: ((v: boolean) => void) | undefined; ipucu?: string }) {
  return (
    <div className="btn-row">
      <KaydetDugmesi calisiyor={mesgul} disabled={devre} title={devre ? ipucu : undefined}>{dugme}</KaydetDugmesi>
      <button type="button" className="btn" onClick={onKapat}>Vazgeç</button>
      {devre ? <NedenSatiri neden={ipucu} /> : null}
    </div>
  );
}
