import { kayitAnahtari } from "../../cekirdek/kayit";
import type { AlanBaslik } from "../../sema/baslik";
import { OZET_ALAN } from "../../sema/kayitlar";
import { tabloOku } from "../../sema/oku";

/** The summary kept with a dosya: its text, who last saved it and when. */
export interface DosyaOzeti {
  metin: string;
  duzenleyen: string;
  tarih: string;
}

function izgara(grid: string[][] | undefined, alanlar: readonly AlanBaslik[], kimlik: string): Record<string, string>[] {
  if (!grid || grid.length < 2) return [];
  let okunan = tabloOku(grid[0] ?? [], grid.slice(1), alanlar);
  // a tab may keep a notice on its first row
  if (okunan.ok && okunan.deger.eksik.includes(kimlik) && grid.length > 2) okunan = tabloOku(grid[1] ?? [], grid.slice(2), alanlar);
  return okunan.ok ? okunan.deger.satirlar : [];
}

/**
 * The saved summary of one dosya from the özet grid already in the read (record number `OZ-<dosya no>`), or null when
 * there is none or its text is empty. A missing grid is "none": nothing is invented. Retired numbers stay hidden.
 */
export function dosyaOzeti(grid: string[][] | undefined, dosyaNo: string, emekli?: readonly string[]): DosyaOzeti | null {
  const no = kayitAnahtari(`OZ-${dosyaNo.trim()}`);
  const kume = new Set((emekli ?? []).map((e) => kayitAnahtari(e)));
  const s = izgara(grid, OZET_ALAN, "kayit").find((r) => kayitAnahtari(r.kayit ?? "") === no && !kume.has(no));
  const metin = (s?.ozet ?? "").trim();
  if (!s || !metin) return null;
  return { metin, duzenleyen: (s.duzenleyen ?? "").trim(), tarih: (s.tarih ?? "").trim() };
}
