import type { AlanBaslik } from "./baslik";

/** Read lists for Mali. No writer. Year tabs are month blocks, not one column per field. */

export const TAHSILAT_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "tarih", basliklar: ["TARİH"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "ay", basliklar: ["AY"], tur: "turetilmis", yazar: "program", gizlilik: "-" },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"], tur: "metin", yazar: "ikisi", gizlilik: "ad" },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"], tur: "bag:M", yazar: "ikisi", gizlilik: "-" },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "aciklama", basliklar: ["AÇIKLAMA"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "net", basliklar: ["NET (TL)"], tur: "para", yazar: "ikisi", gizlilik: "gelirPara", takma: ["NET"] },
  { alan: "brut", basliklar: ["BRÜT (TL)"], tur: "para", yazar: "ikisi", gizlilik: "gelirPara", takma: ["BRÜT"] },
  { alan: "kdv", basliklar: ["KDV"], tur: "para", yazar: "program", gizlilik: "gelirPara" },
  { alan: "stopaj", basliklar: ["STOPAJ"], tur: "para", yazar: "program", gizlilik: "gelirPara" },
  { alan: "paraBirimi", basliklar: ["PARA BİRİMİ"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "doviz", basliklar: ["DÖVİZ TUTARI"], tur: "para", yazar: "ikisi", gizlilik: "gelirPara" },
  { alan: "kur", basliklar: ["KUR"], tur: "sayi", yazar: "ikisi", gizlilik: "gelirPara" },
  { alan: "esmm", basliklar: ["e-SMM"], tur: "evetHayir", yazar: "ikisi", gizlilik: "-" },
  { alan: "odeme", basliklar: ["ÖDEME ŞEKLİ"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "sorumlu", basliklar: ["SORUMLU"], tur: "secim", yazar: "ikisi", gizlilik: "ad" },
  { alan: "ayHucre", basliklar: ["AY TABLOSU HÜCRESİ"], tur: "turetilmis", yazar: "program", gizlilik: "-" },
  { alan: "durum", basliklar: ["DURUM"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
  { alan: "makbuz", basliklar: ["MAKBUZ"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "not", basliklar: ["NOT"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "anlasma", basliklar: ["ANLAŞMA NO"], tur: "bag:A", yazar: "ikisi", gizlilik: "-" },
  { alan: "taksit", basliklar: ["TAKSİT NO"], tur: "sayi", yazar: "ikisi", gizlilik: "-" },
  { alan: "dovizBrut", basliklar: ["DÖVİZ BRÜT"], tur: "para", yazar: "ikisi", gizlilik: "gelirPara" },
];

export const ANLASMA_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"], tur: "metin", yazar: "ikisi", gizlilik: "ad" },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"], tur: "bag:M", yazar: "ikisi", gizlilik: "-" },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "tur", basliklar: ["TÜR"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "aciklama", basliklar: ["AÇIKLAMA"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "tutar", basliklar: ["TUTAR"], tur: "para", yazar: "ikisi", gizlilik: "gelirPara" },
  { alan: "paraBirimi", basliklar: ["PARA BİRİMİ"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "netBrut", basliklar: ["NET / BRÜT"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "kdv", basliklar: ["KDV"], tur: "evetHayir", yazar: "ikisi", gizlilik: "-" },
  { alan: "stopaj", basliklar: ["STOPAJ"], tur: "evetHayir", yazar: "ikisi", gizlilik: "-" },
  { alan: "plan", basliklar: ["ÖDEME PLANI"], tur: "turetilmis", yazar: "program", gizlilik: "gelirPara" },
  { alan: "aaut", basliklar: ["AAÜT"], tur: "turetilmis", yazar: "program", gizlilik: "-" },
  { alan: "durum", basliklar: ["DURUM"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "sorumlu", basliklar: ["SORUMLU"], tur: "secim", yazar: "ikisi", gizlilik: "ad" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
  { alan: "not", basliklar: ["NOT"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "sozlesme", basliklar: ["SÖZLEŞME"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "sozlesmeTarihi", basliklar: ["SÖZLEŞME TARİHİ"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "esmmGun", basliklar: ["e-SMM GÜNÜ"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
];

/** Instalment rows. The kayıt no is the anlaşma's; this tab has no kayıt-no column. */
export const TAKSIT_ALAN: readonly AlanBaslik[] = [
  { alan: "anlasma", basliklar: ["ANLAŞMA NO"], tur: "bag:A", yazar: "program", gizlilik: "-" },
  { alan: "taksit", basliklar: ["TAKSİT NO"], tur: "sayi", yazar: "program", gizlilik: "-" },
  { alan: "vade", basliklar: ["VADE"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "tutar", basliklar: ["TUTAR"], tur: "para", yazar: "ikisi", gizlilik: "gelirPara" },
  { alan: "durum", basliklar: ["DURUM"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "tahsilat", basliklar: ["TAHSİLAT NO"], tur: "bag:T", yazar: "program", gizlilik: "-" },
];

/** Row 2 of a filled year tab, one name above each pair. `2027` has no headings. */
export const GELIR_AYLAR = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"] as const;

/** Row 3 of each month block: name, amount, then a blank separator column. */
export const GELIR_AY_CIFT = ["MÜVEKKİL", "NET"] as const;

export const GELIR_YIL_SEKME = ["2024", "2025", "2026"] as const; // yil-izinli: year tabs that exist in the office income workbook (data layout, open item)

/** Year-grid cell roles. */
export const GELIR_IZGARA: readonly AlanBaslik[] = [
  { alan: "ocak", basliklar: ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"], tur: "metin", yazar: "ofis", gizlilik: "-" },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"], tur: "metin", yazar: "ikisi", gizlilik: "ad" },
  { alan: "net", basliklar: ["NET"], tur: "para", yazar: "ikisi", gizlilik: "gelirPara" },
  { alan: "toplam", basliklar: ["TOPLAM"], tur: "formul", yazar: "ofis", gizlilik: "gelirPara" },
  { alan: "genelToplam", basliklar: ["GENEL TOPLAM"], tur: "formul", yazar: "ofis", gizlilik: "gelirPara" },
];
