import { hesapKatalogu, type HesapTanimi } from "./sorguKatalog";

/** The number of calculators the owner's rule counts (release 2.20): the catalogue is not allowed to have more or fewer. */
export const HESAP_SAYISI = 74;

/**
 * The loop helper of every test of release 2.20: runs `fn` for each of the 74 calculators and fails ONCE, naming every id
 * that failed (never a subset); also fails when the catalogue does not hold exactly 74 distinct, non-package ids.
 * Returns what `fn` returned, in catalogue order.
 */
export function herHesap<T>(fn: (h: HesapTanimi) => T): { h: HesapTanimi; sonuc: T }[] {
  const liste = hesapKatalogu().filter((h) => !h.paket);
  const idler = new Set(liste.map((h) => h.id));
  if (liste.length !== HESAP_SAYISI || idler.size !== HESAP_SAYISI) {
    throw new Error(`The catalogue holds ${liste.length} calculators (${idler.size} distinct ids), not ${HESAP_SAYISI}.`);
  }
  const sonuclar: { h: HesapTanimi; sonuc: T }[] = [];
  const hatalar: string[] = [];
  for (const h of liste) {
    try {
      sonuclar.push({ h, sonuc: fn(h) });
    } catch (e) {
      hatalar.push(`${h.id}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  if (hatalar.length > 0) throw new Error(`${hatalar.length} / ${HESAP_SAYISI} failed:\n${hatalar.join("\n")}`);
  return sonuclar;
}
