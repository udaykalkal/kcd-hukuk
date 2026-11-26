import { depoSifreli } from "../google/depoSifreli";
import { depoTarayici, type Depo, type TarayiciDepo } from "../google/depo";
import { ortakMi } from "./ortakBilgisayar";

/**
 * The device store of the published page: the browser's storage, with the waiting list of unsent changes encrypted at rest
 * (audit M-03) and not written at all on a shared computer. Everything else in it is small coordination data, as before.
 */
export function uretimDeposu(tarayici: () => TarayiciDepo | null, cihaz: string): Depo {
  return depoSifreli(depoTarayici(tarayici), { koleksiyonlar: ["bekleyenler"], anahtarAdi: `bekleyen:${cihaz}`, ortak: () => ortakMi(tarayici()) });
}
