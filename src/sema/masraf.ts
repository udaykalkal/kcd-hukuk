import type { AlanBaslik } from "./baslik";

/** Read lists for the ledger. The live file is not written. Archived client tabs are not parsed. */

/**
 * A ledger the relay opened itself (task 1.19) has an id of this shape (`masraf-<year>-<12 hex>`, made by the relay, never by
 * the page); a Google or hand-made file never does. It starts empty, so the live-ledger switch has nothing to guard there.
 */
export const programDefteriMi = (id: string): boolean => /^masraf-\d{4}-[0-9a-f]{12}$/.test(id);

/** The office keeps one live ledger per year, named `<year>-MASRAF DEFTERİ`; each is guarded by `masrafCanliYaz` until the owner opens it. */
export const canliMasrafDefteriMi = (ad: string): boolean => /^\d{4}-MASRAF DEFTERİ$/.test(ad.trim());

export const MASRAF_DEFTER_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "tarih", basliklar: ["TARİH"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"], tur: "bag:M", yazar: "ikisi", gizlilik: "-" },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"], tur: "metin", yazar: "ikisi", gizlilik: "ad" },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "nevi", basliklar: ["NEVİ"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "aciklama", basliklar: ["AÇIKLAMA"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "gelir", basliklar: ["GELİR"], tur: "para", yazar: "ikisi", gizlilik: "-" },
  { alan: "gider", basliklar: ["GİDER"], tur: "para", yazar: "ikisi", gizlilik: "-" },
  { alan: "odeyen", basliklar: ["ÖDEYEN"], tur: "secim", yazar: "ikisi", gizlilik: "ad" },
  { alan: "avukata", basliklar: ["AVUKATA ÖDENDİ"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "tahsil", basliklar: ["TAHSİL EDİLECEK"], tur: "secim", yazar: "ikisi", gizlilik: "-", takma: ["TAHSİL"] },
  { alan: "yargilama", basliklar: ["YARGILAMA GİDERİ"], tur: "evetHayir", yazar: "ikisi", gizlilik: "-" },
  { alan: "belgeDurumu", basliklar: ["BELGE DURUMU"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "makbuz", basliklar: ["MAKBUZ"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "sorumlu", basliklar: ["SORUMLU"], tur: "secim", yazar: "ikisi", gizlilik: "ad" },
  { alan: "durum", basliklar: ["DURUM"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
  { alan: "kaynakSekme", basliklar: ["KAYNAK SEKME"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "kaynakSatir", basliklar: ["KAYNAK SATIR"], tur: "sayi", yazar: "program", gizlilik: "-" },
  { alan: "uyari", basliklar: ["UYARI"], tur: "metin", yazar: "program", gizlilik: "-" },
];

export const BAKIYE_ALAN: readonly AlanBaslik[] = [
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"], tur: "bag:M", yazar: "program", gizlilik: "-" },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "avans", basliklar: ["AVANS"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "masraf", basliklar: ["MASRAF"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "bakiye", basliklar: ["BAKİYE"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "satir", basliklar: ["SATIR"], tur: "formul", yazar: "program", gizlilik: "-" },
];

/** Labels in the statement's selector rows, not the body table. */
export const EKSTRE_SECIM_ALAN: readonly AlanBaslik[] = [
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"] },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"] },
  { alan: "bakiye", basliklar: ["BAKİYE"] },
  { alan: "arama", basliklar: ["ARAMA METNİ"] },
];

/** Statement body headings, row 4 of MÜVEKKİL EKSTRESİ. */
export const EKSTRE_ALAN: readonly AlanBaslik[] = [
  { alan: "satir", basliklar: ["SATIR"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "tarih", basliklar: ["TARİH"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "kayit", basliklar: ["KCD NO"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "nevi", basliklar: ["NEVİ"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "aciklama", basliklar: ["AÇIKLAMA"], tur: "formul", yazar: "program", gizlilik: "serbest" },
  { alan: "gelir", basliklar: ["GELİR"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "gider", basliklar: ["GİDER"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "bakiye", basliklar: ["BAKİYE"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "durum", basliklar: ["DURUM"], tur: "formul", yazar: "program", gizlilik: "-" },
];

export const MUTABAKAT_ALAN: readonly AlanBaslik[] = [
  { alan: "sekme", basliklar: ["SEKME"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "eskiGelir", basliklar: ["ESKİ Σ GELİR"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "eskiGider", basliklar: ["ESKİ Σ GİDER"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "eskiBakiye", basliklar: ["ESKİ SON BAKİYE"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "defterGelir", basliklar: ["DEFTER Σ GELİR"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "defterGider", basliklar: ["DEFTER Σ GİDER"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "defterBakiye", basliklar: ["DEFTER BAKİYE"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "farkGelir", basliklar: ["FARK GELİR"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "farkGider", basliklar: ["FARK GİDER"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "farkBakiye", basliklar: ["FARK BAKİYE"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "eskiSatir", basliklar: ["ESKİ DOLU SATIR"], tur: "sayi", yazar: "program", gizlilik: "-" },
  { alan: "defterSatir", basliklar: ["DEFTER SATIR"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "farkSatir", basliklar: ["FARK SATIR"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "isaretli", basliklar: ["İŞARETLİ SATIR"], tur: "formul", yazar: "program", gizlilik: "-" },
  { alan: "tabloDisi", basliklar: ["TABLO DIŞI DOLU HÜCRE"], tur: "sayi", yazar: "program", gizlilik: "-" },
];
