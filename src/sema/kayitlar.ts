import type { AlanBaslik } from "./baslik";

/** Read lists for the app-record tabs. The kayıt column on each tab is KCD NO. No writer. */

export const GOREV_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "durum", basliklar: ["DURUM"] },
  { alan: "son", basliklar: ["SON TARİH"] },
  { alan: "saat", basliklar: ["SAAT"] },
  { alan: "gorev", basliklar: ["GÖREV"] },
  { alan: "dosya", basliklar: ["DOSYA"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"] },
  { alan: "sorumlu", basliklar: ["SORUMLU"] },
  { alan: "atayan", basliklar: ["ATAYAN"] },
  { alan: "olusturma", basliklar: ["OLUŞTURMA"] },
  { alan: "tamamlanma", basliklar: ["TAMAMLANMA"] },
  { alan: "kaynak", basliklar: ["KAYNAK"] },
  { alan: "not", basliklar: ["NOT"] },
  { alan: "ayrinti", basliklar: ["AYRINTI"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
  { alan: "bitis", basliklar: ["BİTİŞ"] },
  { alan: "tur", basliklar: ["TÜR"] },
  { alan: "belge", basliklar: ["BELGE"] },
];

/** NOTLAR headings are row 2. Row 1 is a notice, not a column heading. */
export const NOT_ALAN: readonly AlanBaslik[] = [
  { alan: "no", basliklar: ["KCD NO"] },
  { alan: "tarih", basliklar: ["TARİH"] },
  { alan: "kim", basliklar: ["KİM"] },
  { alan: "kayit", basliklar: ["KAYIT"] },
  { alan: "kayitAdi", basliklar: ["KAYIT ADI"] },
  { alan: "not", basliklar: ["NOT"] },
  { alan: "tur", basliklar: ["TÜR"] },
  { alan: "ayrinti", basliklar: ["AYRINTI"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
];

export const SURE_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "dosya", basliklar: ["DOSYA"] },
  { alan: "tur", basliklar: ["SÜRE TÜRÜ"] },
  { alan: "baslangic", basliklar: ["BAŞLANGIÇ"] },
  { alan: "son", basliklar: ["SON GÜN"] },
  { alan: "guvenli", basliklar: ["GÜVENLİ SON GÜN"] },
  { alan: "dayanak", basliklar: ["DAYANAK"] },
  { alan: "durum", basliklar: ["DURUM"] },
  { alan: "sorumlu", basliklar: ["SORUMLU"] },
  { alan: "onaylayan", basliklar: ["ONAYLAYAN"] },
  { alan: "onayTarihi", basliklar: ["ONAY TARİHİ"] },
  { alan: "kaynak", basliklar: ["KAYNAK"] },
  { alan: "ayrinti", basliklar: ["AYRINTI"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
  { alan: "kural", basliklar: ["KURAL"] },
  { alan: "karsi", basliklar: ["KARŞI TARAF SÜRESİ"] },
  { alan: "sureKaynagi", basliklar: ["SÜRE KAYNAĞI"] },
  { alan: "kim", basliklar: ["KİM"] },
  { alan: "neZaman", basliklar: ["NE ZAMAN"] },
  { alan: "neden", basliklar: ["NEDEN"] },
  { alan: "uyap", basliklar: ["UYAP'A VERİLDİ"] },
  { alan: "tamamlayan", basliklar: ["TAMAMLAYAN"] },
  { alan: "tamamlanma", basliklar: ["TAMAMLANMA"] },
];

export const TEBLIGAT_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "dosya", basliklar: ["DOSYA"] },
  { alan: "teblig", basliklar: ["TEBLİĞ TARİHİ"] },
  { alan: "konu", basliklar: ["KONU"] },
  { alan: "kaynak", basliklar: ["KAYNAK"] },
  { alan: "belge", basliklar: ["BELGE"] },
  { alan: "sureKayit", basliklar: ["SÜRE KAYIT NO"] },
  { alan: "durum", basliklar: ["DURUM"] },
  { alan: "ayrinti", basliklar: ["AYRINTI"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
  { alan: "evrak", basliklar: ["EVRAKTAN KONTROL"] },
];

export const OZET_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "dosya", basliklar: ["DOSYA"] },
  { alan: "ozet", basliklar: ["ÖZET"] },
  { alan: "duzenleyen", basliklar: ["DÜZENLEYEN"] },
  { alan: "tarih", basliklar: ["TARİH"] },
  { alan: "ayrinti", basliklar: ["AYRINTI"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
];

export const ETKINLIK_ALAN: readonly AlanBaslik[] = [
  { alan: "no", basliklar: ["KCD NO"] },
  { alan: "tarihSaat", basliklar: ["TARİH-SAAT"] },
  { alan: "kim", basliklar: ["KİM"] },
  { alan: "cihaz", basliklar: ["CİHAZ"] },
  { alan: "kayit", basliklar: ["KAYIT"] },
  { alan: "olay", basliklar: ["OLAY"] },
];

export const EMSAL_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "kunye", basliklar: ["KÜNYE"] },
  { alan: "baglanti", basliklar: ["BAĞLANTI"] },
  { alan: "lehe", basliklar: ["LEHE / ALEYHE"] },
  { alan: "not", basliklar: ["NOT"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
];

export const BELGE_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "ad", basliklar: ["AD"] },
  { alan: "tur", basliklar: ["TÜR"] },
  { alan: "belge", basliklar: ["BELGE"] },
  { alan: "durum", basliklar: ["DURUM"] },
  { alan: "gonderim", basliklar: ["GÖNDERİM TARİHİ"] },
  { alan: "kanal", basliklar: ["KANAL"] },
  { alan: "kim", basliklar: ["KİM"] },
  { alan: "neZaman", basliklar: ["NE ZAMAN"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
];

export const YAZISMA_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "tarih", basliklar: ["TARİH"] },
  { alan: "yon", basliklar: ["YÖN"] },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"] },
  { alan: "kanal", basliklar: ["KANAL"] },
  { alan: "konu", basliklar: ["KONU"] },
  { alan: "kim", basliklar: ["KİM"] },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"] },
];

export const HATA_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"] },
  { alan: "tarihSaat", basliklar: ["TARİH-SAAT"] },
  { alan: "cihaz", basliklar: ["CİHAZ"] },
  { alan: "surum", basliklar: ["SÜRÜM"] },
  { alan: "yer", basliklar: ["YER"] },
  { alan: "hata", basliklar: ["HATA"] },
];
