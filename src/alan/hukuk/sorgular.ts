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

/** The most files a gazette item is tied to: more than this is noise, not a match. */
export const GUNDEM_EN_COK_DOSYA = 3;

/** Stems of words every court or law title has; they say nothing about a file's subject (19-K-02). */
const GENEL_KOKLER = ["mahkeme", "anayasa", "karar", "dava", "hukuk", "kanun", "yönetmeli", "teblig", "tebliğ", "esas", "başvuru", "bireysel", "sayılı", "değişiklik", "uygulama", "ilişkin", "genel", "usul", "madde", "dair", "hakkında", "yapılma", "ilgili", "kurul", "başkanlı", "bakanlı", "cumhurbaşkan", "yürürlük", "sözleşme"];

/** True for a title word too general to tie a publication to a file ("mahkemesinin", "kararı", "hukuk"). */
export const genelKonuMu = (kelime: string): boolean => {
  const k = katla(kelime);
  return GENEL_KOKLER.some((g) => k.startsWith(g));
};

/** Open files whose subject or kind contains a specific subject word (general words are skipped), at most three. Party names are never read. */
export function gundemIlgili(madde: GundemMadde, dosyalar: readonly GundemDosya[]): string[] {
  const kelimeler = madde.konular.map(katla).filter((k) => k.length > 0 && !genelKonuMu(k));
  if (kelimeler.length === 0) return [];
  const sonuc: string[] = [];
  for (const dosya of dosyalar) {
    if (katla(dosya.durum) === "kapandı") continue;
    const konu = katla(dosya.konu ?? "");
    const tur = katla(dosya.tur);
    if (kelimeler.some((k) => konu.includes(k) || tur.includes(k))) sonuc.push(dosya.kayitNo);
    if (sonuc.length === GUNDEM_EN_COK_DOSYA) break;
  }
  return sonuc;
}

/** Titles about the laws and work of a law office (its practice areas): the ones the day's gazette is read for. */
const BURO_ALANLARI = /muhakeme|icra|iflas|avukat|baro|noter|hâkim|savcı|yargı|adalet|arabulucu|tebligat|harç|iş kanunu|borçlar|ticaret kanunu|tüketici|kira|infaz|ceza|vergi usul|kişisel veri|anayasa mahkemesi/;

/**
 * The day's gazette items in the order a lawyer reads them, each marked relevant to the office or not: court decisions
 * first, then titles in the office's practice areas, the rest after. Bugün shows the relevant ones and Hukuk › Gündem all
 * of them, from this one function, so the two places agree. A title is not tied to single dosyalar: matching a word of
 * the title to a dosya's subject named cases that had nothing to do with it.
 */
export function gundemSirala<T extends { baslik: string; bolum: string }>(maddeler: readonly T[]): { madde: T; ilgili: boolean }[] {
  return maddeler
    .map((madde, i) => ({ madde, i, sira: madde.bolum === "Yargı" ? 0 : BURO_ALANLARI.test(katla(madde.baslik)) ? 1 : 2 }))
    .sort((a, b) => a.sira - b.sira || a.i - b.i)
    .map((x) => ({ madde: x.madde, ilgili: x.sira < 2 }));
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
export { RESMI_TABLOLAR, tabloDegeri, type TabloDegeri } from "./tablolar";
/** What a saved calculation stored of the table periods it read, and whether one was replaced since (19-K-05); for the screens. */
export { hesapDonemiEskidiMi, hesapDonemiOku, hesapTuru, type HesapOkuma } from "./hesapDonemi";
/** Read-only doors for the table screens (R-UB2-1): the table helpers, the tariff-day rules and the stored lawyer confirmations. */
export { bindeYuzde, topluSatirlariOku } from "./tablolar";
export { TARIFE_YILLIK, TARIFE_DONEMLI, TARIFE_IKI_BICIMLI, TARIFE_TABLOLARI, tarifeSatiriCoz, type TarifeSatiri } from "./tarifeSatiri";
export { TARIFE_GUNU_KURALLARI, type TarifeGunuKurali } from "./tarifeGunu";
export { onaylariOku, type AvukatOnayi } from "./onaylar";
