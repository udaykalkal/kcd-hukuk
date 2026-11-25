import type { Sonuc } from "../cekirdek/yanit";
import type { DosyaBilgi, SheetsPlug } from "./sheets";

/** What the session remembers of each file's tab list (`bilgi`) for a short while. */
export type BilgiDeposu = Map<string, { at: number; deger: DosyaBilgi }>;

export const BILGI_OMRU_MS = 60_000;

/**
 * The tab list of a file (names, sizes) changes rarely, and every command asked for it again (two to four requests of the minute's
 * budget per save). Within a minute the answer is kept: a command reads it from here. It is thrown away at once when a read of that
 * file fails (a renamed tab shows up as a failed range) and when the program itself changes the file's structure. It only decides
 * where a tab is and whether a new row needs more room: every cell the executor compares and writes is still read fresh.
 * `taze: true` always asks the service (and refills the store): the connect and the refresh use it.
 */
export function bilgiOnbellekli<P extends SheetsPlug>(plug: P, depo: BilgiDeposu, simdi: () => number, taze = false): P {
  if ((plug as { butcesiz?: unknown }).butcesiz === true) return plug;
  const at = (d: string): void => void depo.delete(d);
  const izle = async <T>(dosya: string, is: () => Promise<Sonuc<T>>): Promise<Sonuc<T>> => {
    const s = await is();
    if (!s.ok) at(dosya);
    return s;
  };
  return {
    ...plug,
    async bilgi(dosya) {
      const var_ = depo.get(dosya);
      if (!taze && var_ && simdi() - var_.at < BILGI_OMRU_MS) return { ok: true, deger: var_.deger };
      const s = await plug.bilgi(dosya);
      if (s.ok) depo.set(dosya, { at: simdi(), deger: s.deger });
      else at(dosya);
      return s;
    },
    oku: (d, a) => izle(d, () => plug.oku(d, a)),
    okuCok: (d, a) => izle(d, () => plug.okuCok(d, a)),
    yaz: (d, a, v) => izle(d, () => plug.yaz(d, a, v)),
    yazCok: (d, l, b) => izle(d, () => plug.yazCok(d, l, b)),
    async duzenle(dosya, istekler) {
      at(dosya);
      return plug.duzenle(dosya, istekler);
    },
  };
}
