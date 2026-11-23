import type { AlanBaslik } from "./baslik";

/** Read lists for the app-record tabs. The kayıt column on each tab is KCD NO. No writer. */

export const GOREV_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "durum", basliklar: ["DURUM"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "son", basliklar: ["SON TARİH"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "saat", basliklar: ["SAAT"], tur: "saat", yazar: "ikisi", gizlilik: "-" },
  { alan: "gorev", basliklar: ["GÖREV"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "dosya", basliklar: ["DOSYA"], tur: "turetilmis", yazar: "program", gizlilik: "ad" },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"], tur: "turetilmis", yazar: "program", gizlilik: "-" },
  { alan: "sorumlu", basliklar: ["SORUMLU"], tur: "secim", yazar: "ikisi", gizlilik: "ad" },
  { alan: "atayan", basliklar: ["ATAYAN"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "olusturma", basliklar: ["OLUŞTURMA"], tur: "tarih", yazar: "program", gizlilik: "-" },
  { alan: "tamamlanma", basliklar: ["TAMAMLANMA"], tur: "tarih", yazar: "program", gizlilik: "-" },
  { alan: "kaynak", basliklar: ["KAYNAK"], tur: "secim", yazar: "program", gizlilik: "-" },
  { alan: "not", basliklar: ["NOT"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "ayrinti", basliklar: ["AYRINTI"], tur: "json", yazar: "program", gizlilik: "-" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
  { alan: "bitis", basliklar: ["BİTİŞ"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "tur", basliklar: ["TÜR"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "belge", basliklar: ["BELGE"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
];

/** NOTLAR headings are row 2. Row 1 is a notice, not a column heading. */
export const NOT_ALAN: readonly AlanBaslik[] = [
  { alan: "no", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "tarih", basliklar: ["TARİH"], tur: "tarihSaat", yazar: "program", gizlilik: "-" },
  { alan: "kim", basliklar: ["KİM"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "kayit", basliklar: ["KAYIT"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "kayitAdi", basliklar: ["KAYIT ADI"], tur: "turetilmis", yazar: "program", gizlilik: "ad" },
  { alan: "not", basliklar: ["NOT"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "tur", basliklar: ["TÜR"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "ayrinti", basliklar: ["AYRINTI"], tur: "json", yazar: "program", gizlilik: "-" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
];

export const SURE_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "dosya", basliklar: ["DOSYA"], tur: "turetilmis", yazar: "program", gizlilik: "ad" },
  { alan: "tur", basliklar: ["SÜRE TÜRÜ"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "baslangic", basliklar: ["BAŞLANGIÇ"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "son", basliklar: ["SON GÜN"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "guvenli", basliklar: ["GÜVENLİ SON GÜN"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "dayanak", basliklar: ["DAYANAK"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "durum", basliklar: ["DURUM"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "sorumlu", basliklar: ["SORUMLU"], tur: "secim", yazar: "ikisi", gizlilik: "ad" },
  { alan: "onaylayan", basliklar: ["ONAYLAYAN"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "onayTarihi", basliklar: ["ONAY TARİHİ"], tur: "tarih", yazar: "program", gizlilik: "-" },
  { alan: "kaynak", basliklar: ["KAYNAK"], tur: "bag:T", yazar: "program", gizlilik: "-" },
  { alan: "ayrinti", basliklar: ["AYRINTI"], tur: "json", yazar: "program", gizlilik: "-" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
  { alan: "kural", basliklar: ["KURAL"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "karsi", basliklar: ["KARŞI TARAF SÜRESİ"], tur: "evetHayir", yazar: "ikisi", gizlilik: "-" },
  { alan: "sureKaynagi", basliklar: ["SÜRE KAYNAĞI"], tur: "secim", yazar: "program", gizlilik: "-" },
  { alan: "kim", basliklar: ["KİM"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "neZaman", basliklar: ["NE ZAMAN"], tur: "tarihSaat", yazar: "program", gizlilik: "-" },
  { alan: "neden", basliklar: ["NEDEN"], tur: "metin", yazar: "program", gizlilik: "serbest" },
  { alan: "uyap", basliklar: ["UYAP'A VERİLDİ"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "tamamlayan", basliklar: ["TAMAMLAYAN"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "tamamlanma", basliklar: ["TAMAMLANMA"], tur: "tarih", yazar: "program", gizlilik: "-" },
];

export const TEBLIGAT_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "dosya", basliklar: ["DOSYA"], tur: "turetilmis", yazar: "program", gizlilik: "ad" },
  { alan: "teblig", basliklar: ["TEBLİĞ TARİHİ"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "konu", basliklar: ["KONU"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "kaynak", basliklar: ["KAYNAK"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "belge", basliklar: ["BELGE"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "sureKayit", basliklar: ["SÜRE KAYIT NO"], tur: "bag:E", yazar: "program", gizlilik: "-" },
  { alan: "durum", basliklar: ["DURUM"], tur: "secim", yazar: "program", gizlilik: "-" },
  { alan: "ayrinti", basliklar: ["AYRINTI"], tur: "json", yazar: "program", gizlilik: "-" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
  { alan: "evrak", basliklar: ["EVRAKTAN KONTROL"], tur: "metin", yazar: "ikisi", gizlilik: "ad" },
];

export const OZET_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "program", gizlilik: "-" },
  { alan: "dosya", basliklar: ["DOSYA"], tur: "turetilmis", yazar: "program", gizlilik: "ad" },
  { alan: "ozet", basliklar: ["ÖZET"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "duzenleyen", basliklar: ["DÜZENLEYEN"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "tarih", basliklar: ["TARİH"], tur: "tarihSaat", yazar: "program", gizlilik: "-" },
  { alan: "ayrinti", basliklar: ["AYRINTI"], tur: "json", yazar: "program", gizlilik: "-" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
];

export const ETKINLIK_ALAN: readonly AlanBaslik[] = [
  { alan: "no", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "tarihSaat", basliklar: ["TARİH-SAAT"], tur: "tarihSaat", yazar: "program", gizlilik: "-" },
  { alan: "kim", basliklar: ["KİM"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "cihaz", basliklar: ["CİHAZ"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "kayit", basliklar: ["KAYIT"], tur: "kayitNo", yazar: "program", gizlilik: "-" },
  { alan: "olay", basliklar: ["OLAY"], tur: "metin", yazar: "program", gizlilik: "-" },
];

export const EMSAL_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "kunye", basliklar: ["KÜNYE"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "baglanti", basliklar: ["BAĞLANTI"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "lehe", basliklar: ["LEHE / ALEYHE"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "not", basliklar: ["NOT"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
];

export const BELGE_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "ad", basliklar: ["AD"], tur: "metin", yazar: "ikisi", gizlilik: "ad" },
  { alan: "tur", basliklar: ["TÜR"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "belge", basliklar: ["BELGE"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "durum", basliklar: ["DURUM"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "gonderim", basliklar: ["GÖNDERİM TARİHİ"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "kanal", basliklar: ["KANAL"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "kim", basliklar: ["KİM"], tur: "metin", yazar: "program", gizlilik: "ad" },
  { alan: "neZaman", basliklar: ["NE ZAMAN"], tur: "tarihSaat", yazar: "program", gizlilik: "-" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
];

export const YAZISMA_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "tarih", basliklar: ["TARİH"], tur: "tarih", yazar: "ikisi", gizlilik: "-" },
  { alan: "yon", basliklar: ["YÖN"], tur: "secim", yazar: "ikisi", gizlilik: "-" },
  { alan: "muvekkilNo", basliklar: ["MÜVEKKİL NO"], tur: "bag:M", yazar: "ikisi", gizlilik: "-" },
  { alan: "dosyaNo", basliklar: ["DOSYA NO"], tur: "bag:D", yazar: "ikisi", gizlilik: "-" },
  { alan: "kanal", basliklar: ["KANAL"], tur: "metin", yazar: "ikisi", gizlilik: "-" },
  { alan: "konu", basliklar: ["KONU"], tur: "metin", yazar: "ikisi", gizlilik: "serbest" },
  { alan: "kim", basliklar: ["KİM"], tur: "metin", yazar: "ikisi", gizlilik: "ad" },
  { alan: "guncelleme", basliklar: ["SON GÜNCELLEME"], tur: "damga", yazar: "program", gizlilik: "ad" },
];

export const HATA_ALAN: readonly AlanBaslik[] = [
  { alan: "kayit", basliklar: ["KCD NO"], tur: "kayitNo", yazar: "program", gizlilik: "-", takma: ["KAYIT NO"] },
  { alan: "tarihSaat", basliklar: ["TARİH-SAAT"], tur: "tarihSaat", yazar: "program", gizlilik: "-" },
  { alan: "cihaz", basliklar: ["CİHAZ"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "surum", basliklar: ["SÜRÜM"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "yer", basliklar: ["YER"], tur: "metin", yazar: "program", gizlilik: "-" },
  { alan: "hata", basliklar: ["HATA"], tur: "metin", yazar: "program", gizlilik: "-" },
];
