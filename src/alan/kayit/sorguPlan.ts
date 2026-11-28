import { kayitAnahtari } from "../../cekirdek/kayit";
import { tarihOku } from "../../cekirdek/tarih";
import type { AlanBaslik } from "../../sema/baslik";
import { tabloOku } from "../../sema/oku";
import { GOREV_ALAN, SURE_ALAN } from "../../sema/kayitlar";
import { kapaliDurum } from "../sure/is";

const satirlar = (grid: string[][] | undefined, alanlar: readonly AlanBaslik[]): Record<string, string>[] => {
  if (!grid || grid.length < 2) return [];
  const o = tabloOku(grid[0] ?? [], grid.slice(1), alanlar);
  return o.ok ? o.deger.satirlar : [];
};

/**
 * The files that have something coming: a hearing from today on, an open deadline or an open task. An open file that is
 * in none of these is the one that can be forgotten (plan D21). Keys are `kayitAnahtari` forms.
 */
export function isiPlanliDosyalar(g: { gorevler: string[][] | undefined; sureler: string[][] | undefined; durusmalar: readonly Record<string, string>[]; bugun: string }): Set<string> {
  const planli = new Set<string>();
  const ekle = (no: string | undefined) => {
    if (no?.trim()) planli.add(kayitAnahtari(no.trim()));
  };
  for (const s of satirlar(g.gorevler, GOREV_ALAN)) if (!/^(tamamland|iptal|İptal)/i.test((s.durum ?? "").trim())) ekle(s.dosyaNo);
  for (const s of satirlar(g.sureler, SURE_ALAN)) if (!kapaliDurum((s.durum ?? "").trim())) ekle(s.dosyaNo);
  for (const d of g.durusmalar) {
    const t = tarihOku(d.tarih ?? "");
    if (t.ok && t.deger >= g.bugun) ekle(d.dosya);
  }
  return planli;
}
