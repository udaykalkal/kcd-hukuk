import type { DosyaDeposu } from "../dosya/depo";
import { BELGE_NOTLARI, belgeNotlariSec, type BelgeNotu, type NotBaglami } from "./belgeNotlari";
import { KONTROL_KURALLARI, type KontrolKurali } from "./kontrolKurallari";
import { onayUygula, onaylariOku } from "./onaylar";

/**
 * The legal rows WITH the lawyers' stored confirmations (20-K-14). The frozen rows say `avukatOnayi: null`; a lawyer's yes is
 * stored beside them (`hukukiSatirOnayi`, 20-K-13). Callers of the paper checker and of the drafting request pass these rows
 * instead of the plain constants. A confirmation of an id that no longer exists is ignored.
 */
export function onayliKontrolKurallari(foto: DosyaDeposu): readonly KontrolKurali[] {
  return onayUygula<KontrolKurali>(KONTROL_KURALLARI, onaylariOku(foto, "hukuki"));
}

export function onayliBelgeNotlari(foto: DosyaDeposu): readonly BelgeNotu[] {
  return onayUygula<BelgeNotu>(BELGE_NOTLARI, onaylariOku(foto, "hukuki"));
}

/**
 * What the paper checker is given: the legal rows with their confirmations, and the one drafting note the checker judges by
 * itself (B9, "müdafii" or "vekili"), so that a lawyer's yes on it counts there too (2.24).
 */
export function denetimKurallari(foto: DosyaDeposu): readonly KontrolKurali[] {
  const b9 = onayliBelgeNotlari(foto).filter((n) => n.id === "B9").map((n): KontrolKurali => ({ id: n.id, kural: n.not, kaynak: n.kaynak, avukatOnayi: n.avukatOnayi }));
  return [...onayliKontrolKurallari(foto), ...b9];
}

/** The notes that fit a request, as lines for the model, a confirmed row without "(doğrulanacak)": the value of `belgeNotlari` of the request. */
export function onayliBelgeNotlariSec(foto: DosyaDeposu, soru: string, tur: string, baglam?: NotBaglami): string[] {
  return belgeNotlariSec(soru, tur, baglam, onayliBelgeNotlari(foto));
}
