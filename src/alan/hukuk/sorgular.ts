import type { AlanBaslik } from "../../sema/baslik";
import { EMSAL_ALAN } from "../../sema/kayitlar";
import { tabloOku } from "../../sema/oku";

export interface GundemMadde {
  konular: readonly string[];
}

export interface GundemDosya {
  kayitNo: string;
  konu?: string;
  tur: string;
  durum: string;
}

function katla(s: string): string {
  return s.trim().toLocaleLowerCase("tr");
}

/** Open files whose subject or kind contains a subject word. Party names are never read. */
export function gundemIlgili(madde: GundemMadde, dosyalar: readonly GundemDosya[]): string[] {
  const kelimeler = madde.konular.map(katla).filter((k) => k.length > 0);
  if (kelimeler.length === 0) return [];
  const sonuc: string[] = [];
  for (const dosya of dosyalar) {
    if (katla(dosya.durum) === "kapandı") continue;
    const konu = katla(dosya.konu ?? "");
    const tur = katla(dosya.tur);
    if (kelimeler.some((k) => konu.includes(k) || tur.includes(k))) sonuc.push(dosya.kayitNo);
  }
  return sonuc;
}

export interface EmsalSatir {
  kayitNo: string;
  dosya: string;
  dosyaEtiketi: string;
  kunye: string;
  baglanti?: string;
  yon: "Lehe" | "Aleyhe" | null;
  not?: string;
}

export type EmsalOkuma =
  | { durum: "okunmadi" }
  | { durum: "salt_okunur"; baslik: string }
  | { durum: "okundu"; satirlar: EmsalSatir[] };

function yonOku(hucre: string): "Lehe" | "Aleyhe" | null {
  if (hucre === "Lehe" || hucre === "Aleyhe") return hucre;
  return null;
}

function numara(kayitNo: string): number {
  const m = /(\d+)/.exec(kayitNo);
  return m ? Number(m[1]) : 0;
}

export function emsalOku(grid: string[][] | undefined): EmsalOkuma {
  if (!grid || grid.length === 0 || !grid[0]) return { durum: "okunmadi" };
  const okunan = tabloOku(grid[0], grid.slice(1), EMSAL_ALAN as readonly AlanBaslik[]);
  if (!okunan.ok) return { durum: "salt_okunur", baslik: okunan.baslik };
  const satirlar: EmsalSatir[] = okunan.deger.satirlar.map((s) => {
    const baglanti = s.baglanti ?? "";
    const not = s.not ?? "";
    const satir: EmsalSatir = {
      kayitNo: s.kayit ?? "",
      dosya: s.dosyaNo ?? "",
      dosyaEtiketi: s.dosyaNo ?? "",
      kunye: s.kunye ?? "",
      yon: yonOku(s.lehe ?? ""),
    };
    if (baglanti) satir.baglanti = baglanti;
    if (not) satir.not = not;
    return satir;
  });
  satirlar.sort((a, b) => numara(b.kayitNo) - numara(a.kayitNo));
  return { durum: "okundu", satirlar };
}

export function emsalListesi(satirlar: readonly EmsalSatir[], p: { arama?: string; yon?: "Lehe" | "Aleyhe" } = {}): EmsalSatir[] {
  const arama = katla(p.arama ?? "");
  const sirali = [...satirlar].sort((a, b) => numara(b.kayitNo) - numara(a.kayitNo));
  return sirali.filter((s) => {
    if (p.yon && s.yon !== p.yon) return false;
    if (!arama) return true;
    return katla(s.kunye).includes(arama) || katla(s.dosyaEtiketi).includes(arama) || katla(s.not ?? "").includes(arama);
  });
}
export { RESMI_TABLOLAR } from "./tablolar";
