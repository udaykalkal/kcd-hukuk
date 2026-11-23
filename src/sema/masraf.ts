import type { AlanBaslik } from "./baslik";

/** Read lists for the ledger. The live file is not written. Archived client tabs are not parsed. */

export const CANLI_MASRAF_DEFTERI = "2026-MASRAF DEFTERİ";

export const MASRAF_DEFTER_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "tarih", basliklar: ["TARİH"] },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"] },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "nevi", basliklar: ["NEVİ"] },
  { alan: "aciklama", basliklar: ["AÇIKLAMA"] },
  { alan: "gelir", basliklar: ["GELİR"] },
  { alan: "gider", basliklar: ["GİDER"] },
  { alan: "odeyen", basliklar: ["ÖDEYEN"] },
  { alan: "avukata", basliklar: ["AVUKATA ÖDENDİ"] },
  { alan: "tahsil", basliklar: ["TAHSİL EDİLECEK"] },
  { alan: "yargilama", basliklar: ["YARGILAMA GİDERİ"] },
  { alan: "belgeDurumu", basliklar: ["BELGE DURUMU"] },
  { alan: "makbuz", basliklar: ["MAKBUZ"] },
  { alan: "sorumlu", basliklar: ["SORUMLU"] },
  { alan: "durum", basliklar: ["DURUM"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
  { alan: "kaynakSekme", basliklar: ["KAYNAK SEKME"] },
  { alan: "kaynakSatir", basliklar: ["KAYNAK SATIR"] },
  { alan: "uyari", basliklar: ["UYARI"] },
];

export const BAKIYE_ALAN: readonly AlanBaslik[] = [
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"] },
  { alan: "muvekkil", basliklar: ["MÜVEKKİL"] },
  { alan: "avans", basliklar: ["AVANS"] },
  { alan: "masraf", basliklar: ["MASRAF"] },
  { alan: "bakiye", basliklar: ["BAKİYE"] },
  { alan: "satir", basliklar: ["SATIR"] },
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
  { alan: "satir", basliklar: ["SATIR"] },
  { alan: "tarih", basliklar: ["TARİH"] },
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "nevi", basliklar: ["NEVİ"] },
  { alan: "aciklama", basliklar: ["AÇIKLAMA"] },
  { alan: "gelir", basliklar: ["GELİR"] },
  { alan: "gider", basliklar: ["GİDER"] },
  { alan: "bakiye", basliklar: ["BAKİYE"] },
  { alan: "durum", basliklar: ["DURUM"] },
];

export const MUTABAKAT_ALAN: readonly AlanBaslik[] = [
  { alan: "sekme", basliklar: ["SEKME"] },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"] },
  { alan: "eskiGelir", basliklar: ["ESKİ Σ GELİR"] },
  { alan: "eskiGider", basliklar: ["ESKİ Σ GİDER"] },
  { alan: "eskiBakiye", basliklar: ["ESKİ SON BAKİYE"] },
  { alan: "defterGelir", basliklar: ["DEFTER Σ GELİR"] },
  { alan: "defterGider", basliklar: ["DEFTER Σ GİDER"] },
  { alan: "defterBakiye", basliklar: ["DEFTER BAKİYE"] },
  { alan: "farkGelir", basliklar: ["FARK GELİR"] },
  { alan: "farkGider", basliklar: ["FARK GİDER"] },
  { alan: "farkBakiye", basliklar: ["FARK BAKİYE"] },
  { alan: "eskiSatir", basliklar: ["ESKİ DOLU SATIR"] },
  { alan: "defterSatir", basliklar: ["DEFTER SATIR"] },
  { alan: "farkSatir", basliklar: ["FARK SATIR"] },
  { alan: "isaretli", basliklar: ["İŞARETLİ SATIR"] },
  { alan: "tabloDisi", basliklar: ["TABLO DIŞI DOLU HÜCRE"] },
];
