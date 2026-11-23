import type { AlanBaslik } from "./baslik";

/** Read lists for Mali. No writer. Year tabs are month blocks, not one column per field. */

export const TAHSILAT_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "tarih", basliklar: ["TARİH"] },
  { alan: "ay", basliklar: ["AY"] },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"] },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "aciklama", basliklar: ["AÇIKLAMA"] },
  { alan: "net", basliklar: ["NET (TL)"] },
  { alan: "brut", basliklar: ["BRÜT (TL)"] },
  { alan: "kdv", basliklar: ["KDV"] },
  { alan: "stopaj", basliklar: ["STOPAJ"] },
  { alan: "paraBirimi", basliklar: ["PARA BİRİMİ"] },
  { alan: "doviz", basliklar: ["DÖVİZ TUTARI"] },
  { alan: "kur", basliklar: ["KUR"] },
  { alan: "esmm", basliklar: ["e-SMM"] },
  { alan: "odeme", basliklar: ["ÖDEME ŞEKLİ"] },
  { alan: "sorumlu", basliklar: ["SORUMLU"] },
  { alan: "ayHucre", basliklar: ["AY TABLOSU HÜCRESİ"] },
  { alan: "durum", basliklar: ["DURUM"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
  { alan: "makbuz", basliklar: ["MAKBUZ"] },
  { alan: "not", basliklar: ["NOT"] },
  { alan: "anlasma", basliklar: ["ANLAŞMA NO"] },
  { alan: "taksit", basliklar: ["TAKSİT NO"] },
  { alan: "dovizBrut", basliklar: ["DÖVİZ BRÜT"] },
];

export const ANLASMA_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"] },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "tur", basliklar: ["TÜR"] },
  { alan: "aciklama", basliklar: ["AÇIKLAMA"] },
  { alan: "tutar", basliklar: ["TUTAR"] },
  { alan: "paraBirimi", basliklar: ["PARA BİRİMİ"] },
  { alan: "netBrut", basliklar: ["NET / BRÜT"] },
  { alan: "kdv", basliklar: ["KDV"] },
  { alan: "stopaj", basliklar: ["STOPAJ"] },
  { alan: "plan", basliklar: ["ÖDEME PLANI"] },
  { alan: "aaut", basliklar: ["AAÜT"] },
  { alan: "durum", basliklar: ["DURUM"] },
  { alan: "sorumlu", basliklar: ["SORUMLU"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
  { alan: "not", basliklar: ["NOT"] },
  { alan: "sozlesme", basliklar: ["SÖZLEŞME"] },
  { alan: "sozlesmeTarihi", basliklar: ["SÖZLEŞME TARİHİ"] },
  { alan: "esmmGun", basliklar: ["e-SMM GÜNÜ"] },
];

/** Instalment rows. The kayıt no is the anlaşma's; this tab has no kayıt-no column. */
export const TAKSIT_ALAN: readonly AlanBaslik[] = [
  { alan: "anlasma", basliklar: ["ANLAŞMA NO"] },
  { alan: "taksit", basliklar: ["TAKSİT NO"] },
  { alan: "vade", basliklar: ["VADE"] },
  { alan: "tutar", basliklar: ["TUTAR"] },
  { alan: "durum", basliklar: ["DURUM"] },
  { alan: "tahsilat", basliklar: ["TAHSİLAT NO"] },
];

/** Row 2 of a filled year tab, one name above each pair. `2027` has no headings. */
export const GELIR_AYLAR = ["OCAK", "ŞUBAT", "MART", "NİSAN", "MAYIS", "HAZİRAN", "TEMMUZ", "AĞUSTOS", "EYLÜL", "EKİM", "KASIM", "ARALIK"] as const;

/** Row 3 of each month block: name, amount, then a blank separator column. */
export const GELIR_AY_CIFT = ["MÜVEKKİL", "NET"] as const;

export const GELIR_YIL_SEKME = ["2024", "2025", "2026"] as const;
