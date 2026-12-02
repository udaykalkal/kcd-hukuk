import type { DosyaDeposu } from "../dosya/depo";
import { tabloDegeri } from "./tablolar";

/**
 * The period a saved calculation read (release 2.19, 19-K-05). A calculation is saved as a note; beside its text the note's
 * type column carries what the calculation read from each dated table, as data: `hesap|<json>`. An old note has the plain
 * type "not" (or another word) and so no stored period: that reads as unknown (`null`), never as stale. No column is added
 * and no existing record is rewritten.
 */
export const HESAP_TUR_ONEKI = "hesap|";

/** One table reading: the table, the day asked, the alan asked (yearly tariffs, expert fees), the period that answered. */
export interface HesapOkuma {
  tablo: string;
  gun: string;
  alan?: string;
  bas: string;
  bit?: string;
  /** The figure that answered (kuruş / yüzde binde), kept by the calculators of release 2.20 so a replaced single value is noticed too. */
  deger?: number;
}
export interface Donem {
  bas: string;
  bit?: string;
}

/** The reading to store when a calculation reads `tablo` on `gun`; null when the table says nothing for that day. Uses `tabloDegeri`. */
export function hesapOkumasi(depo: DosyaDeposu, tablo: string, gun: string, alan?: string): HesapOkuma | null {
  const t = tabloDegeri(depo, tablo, gun, alan);
  if (!t) return null;
  return { tablo, gun, ...(alan ? { alan } : {}), bas: t.donem.bas, ...(t.donem.bit ? { bit: t.donem.bit } : {}) };
}

/** The note's type value that carries the readings (pass it as `tur` of `notEkle`). Empty list: the plain "not" (the 2.19 form, kept for the screens that still use it). */
export const hesapTuru = (okumalar: readonly HesapOkuma[]): string => (okumalar.length ? HESAP_TUR_ONEKI + JSON.stringify(okumalar) : "not");

/**
 * The same for release 2.20: a calculation that read no table says so as data, `hesap|[]` (never the plain "not", which is an
 * old note whose readings are unknown).
 */
export const kayitTuru = (okumalar: readonly HesapOkuma[]): string => HESAP_TUR_ONEKI + JSON.stringify(okumalar);

/** The note says its calculation read no table (a calculator with nothing to read). Old and plain notes: false. */
export const hesapOkumasiYokMu = (not: { tur: string }): boolean => not.tur === `${HESAP_TUR_ONEKI}[]`;

const gun = (x: unknown): x is string => typeof x === "string" && /^\d{4}-\d{2}-\d{2}$/.test(x);

/** What the note stored, or null (unknown) for an old note, another type or a broken value. */
export function hesapDonemiOku(not: { tur: string }): HesapOkuma[] | null {
  if (!not.tur.startsWith(HESAP_TUR_ONEKI)) return null;
  try {
    const j = JSON.parse(not.tur.slice(HESAP_TUR_ONEKI.length)) as unknown;
    if (!Array.isArray(j) || j.length === 0) return null;
    const sonuc: HesapOkuma[] = [];
    for (const x of j as Partial<HesapOkuma>[]) {
      if (typeof x?.tablo !== "string" || !gun(x.gun) || !gun(x.bas) || (x.bit !== undefined && !gun(x.bit)) || (x.alan !== undefined && typeof x.alan !== "string")) return null;
      sonuc.push({ tablo: x.tablo, gun: x.gun, ...(x.alan ? { alan: x.alan } : {}), bas: x.bas, ...(x.bit ? { bit: x.bit } : {}), ...(typeof x.deger === "number" ? { deger: x.deger } : {}) });
    }
    return sonuc;
  } catch {
    return null;
  }
}

/**
 * Has a table period the saved calculation used been replaced since? The first reading whose table now answers the same day
 * from another period is returned. `null` when nothing is known (an old note), when nothing changed, or when the table can
 * no longer answer (nothing is claimed then).
 */
export function hesapDonemiEskidiMi(foto: DosyaDeposu, not: { tur: string }): { tablo: string; eskiDonem: Donem; yeniDonem: Donem } | null {
  for (const o of hesapDonemiOku(not) ?? []) {
    const t = tabloDegeri(foto, o.tablo, o.gun, o.alan);
    if (!t) continue;
    if (t.donem.bas !== o.bas || t.donem.bit !== o.bit || (o.deger !== undefined && t.deger !== o.deger)) return { tablo: o.tablo, eskiDonem: { bas: o.bas, ...(o.bit ? { bit: o.bit } : {}) }, yeniDonem: { bas: t.donem.bas, ...(t.donem.bit ? { bit: t.donem.bit } : {}) } };
  }
  return null;
}
