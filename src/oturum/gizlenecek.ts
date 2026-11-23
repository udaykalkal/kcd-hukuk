import { turTanimiAl } from "../sema/tur";
import type { Magaza } from "./baglan";

/** An amount under this many kuruş (1 000 TL) is not hidden: it would match too many ordinary numbers. */
export const GIZLEME_TABANI = 100000;

/**
 * Every amount held by a field marked `gelirPara` in the schema, in every tab of the Gelir file, at or above the floor,
 * unique, largest first (docs/spec/asistan.md §4). Read through the schema marks: a new Gelir money column is covered
 * without a line of code here.
 */
export function gizlenecekTutarlar(m: Magaza): number[] {
  const kume = new Set<number>();
  for (const t of m.dosyalar.gelir?.tablolar ?? []) {
    if (!t.okuma || t.hata !== null) continue;
    const alanlar = (turTanimiAl("gelir", t.sekme.tur)?.alanlar ?? []).filter((a) => a.gizlilik === "gelirPara" && a.tur === "para");
    for (const k of t.okuma.kayitlar) {
      for (const a of alanlar) {
        const d = k.alanlar[a.alan]?.deger;
        if (typeof d === "number" && d >= GIZLEME_TABANI) kume.add(d);
      }
    }
  }
  return [...kume].sort((a, b) => b - a);
}
