import type { Sutun } from "./tip";

function s(alan: string, baslik: string, tur: Sutun["tur"], yazar: Sutun["yazar"], gizlilik: Sutun["gizlilik"], takma: readonly string[] = []): Sutun {
  return { alan, baslik, takma, tur, yazar, gizlilik };
}

/** bağlantı dosyası tabs. */
export const SURUM_SUTUN: readonly Sutun[] = [s("sema", "SEMA", "tamsayi", "ofis", "-", ["ŞEMA"])];

export const BURO_SUTUN: readonly Sutun[] = [
  s("kod", "KOD", "metin", "ofis", "-"),
  s("ad", "AD", "metin", "ofis", "ad"),
  s("renk", "RENK", "metin", "ofis", "-"),
  s("ana", "ANA BÜRO", "evetHayir", "ofis", "-", ["ANA BURO"]),
  // written by "Büro ekle": a büro is switched off, never removed; KLASÖR YAZMA lets a non-main büro's folders be written
  s("kapali", "KAPALI", "evetHayir", "program", "-"),
  s("klasorYazma", "KLASÖR YAZMA", "secim", "program", "-", ["KLASOR YAZMA"]),
];

export const KLASOR_SUTUN: readonly Sutun[] = [
  s("rol", "ROL", "secim", "ofis", "-"),
  s("buro", "BÜRO", "metin", "ofis", "-", ["BURO"]),
  s("klasor", "KLASÖR ID", "metin", "ofis", "-", ["KLASOR ID"]),
  s("ad", "AD BAĞLANDIĞI ANDA", "metin", "ofis", "ad", ["AD BAGLANDIGI ANDA"]),
  s("yazma", "YAZMA", "secim", "ofis", "-"),
];

export const TABLO_SUTUN: readonly Sutun[] = [
  s("rol", "ROL", "secim", "ofis", "-"),
  s("dosya", "DOSYA ID", "metin", "ofis", "-"),
  s("ad", "AD", "metin", "ofis", "-"),
  s("yil", "YIL", "tamsayi", "ofis", "-"),
  s("locale", "LOCALE", "metin", "ofis", "-", ["YEREL AYAR"]),
];

export const SEKME_SUTUN: readonly Sutun[] = [
  s("rol", "DOSYA ROL", "metin", "ofis", "-"),
  s("sheet", "SHEET ID", "tamsayi", "ofis", "-"),
  s("ad", "AD", "metin", "ofis", "-"),
  s("tur", "TÜR", "metin", "ofis", "-", ["TUR"]),
  s("muvekkil", "MÜVEKKİL NO", "bag:M", "ofis", "-", ["MUVEKKIL NO"]),
  s("baslikSatiri", "BAŞLIK SATIRI", "tamsayi", "ofis", "-", ["BASLIK SATIRI"]),
  s("veri", "VERİ BAŞLANGICI", "tamsayi", "ofis", "-", ["VERI BASLANGICI"]),
];

export const TAKVIM_SUTUN: readonly Sutun[] = [
  s("buro", "BÜRO", "metin", "ofis", "-", ["BURO"]),
  s("rol", "ROL", "secim", "ofis", "-"),
  s("takvim", "TAKVİM ID", "metin", "ofis", "-", ["TAKVIM ID"]),
  s("yazma", "YAZMA", "secim", "ofis", "-"),
];

export const NUMARA_SUTUN: readonly Sutun[] = [
  s("tur", "TÜR", "metin", "ofis", "-", ["TUR"]),
  s("tavan", "TAVAN", "tamsayi", "ofis", "-"),
];

export const AYAR_SUTUN: readonly Sutun[] = [
  s("anahtar", "ANAHTAR", "metin", "program", "-", ["KEY"]),
  s("deger", "DEĞER", "json", "program", "serbest", ["DEGER"]),
];

export const EKIP_SUTUN: readonly Sutun[] = [
  s("kisa", "KISA AD", "metin", "ikisi", "ad"),
  s("gelir", "GELİR KISALTMASI", "metin", "ikisi", "ad"),
  s("ad", "AD", "metin", "ikisi", "ad"),
  s("rol", "ROL", "secim", "ikisi", "-"),
  s("buro", "BÜRO", "metin", "ikisi", "-", ["BURO"]),
  s("eposta", "E-POSTA", "metin", "ikisi", "iletisim", ["E POSTA"]),
  s("aktif", "AKTİF", "evetHayir", "ikisi", "-", ["AKTIF"]),
  s("pin", "PIN ÖZETİ", "metin", "program", "-", ["PIN"]),
  s("foto", "FOTOĞRAF", "metin", "ikisi", "-", ["FOTOGRAF", "FOTO"]),
];

export const ETKIN_SUTUN: readonly Sutun[] = [
  s("kurulum", "KURULUM NO", "metin", "ofis", "-"),
  s("uygulama", "UYGULAMA", "metin", "ofis", "-"),
  s("oldu", "OLDU", "metin", "ofis", "-"),
  s("kim", "KİM", "metin", "ofis", "ad"),
  s("gorulme", "GÖRÜLME", "metin", "ofis", "-"),
];

export const EPOSTA_SUTUN: readonly Sutun[] = [
  s("anahtar", "ANAHTAR", "metin", "ofis", "-"),
  s("deger", "DEĞER", "metin", "ofis", "iletisim", ["DEGER"]),
];

export const BAGLANTI_SEKME = {
  surum: SURUM_SUTUN,
  buro: BURO_SUTUN,
  klasor: KLASOR_SUTUN,
  tablo: TABLO_SUTUN,
  sekme: SEKME_SUTUN,
  takvim: TAKVIM_SUTUN,
  numara: NUMARA_SUTUN,
  ayar: AYAR_SUTUN,
  ekip: EKIP_SUTUN,
  etkin: ETKIN_SUTUN,
  eposta: EPOSTA_SUTUN,
} as const;

/** The titles of the connection file's tabs. Found by folded title, never by position. */
export const BAGLANTI_SEKME_AD = {
  surum: "SÜRÜM",
  buro: "BÜROLAR",
  klasor: "KLASÖRLER",
  tablo: "TABLOLAR",
  sekme: "SEKMELER",
  takvim: "TAKVİMLER",
  numara: "NUMARALAR",
  ayar: "AYARLAR",
  ekip: "EKİP",
  etkin: "ETKİN",
  eposta: "E-POSTA",
} as const;

/** TABLOLAR roles, folded, and the canonical key each one gets. `masraf:<yyyy>` is matched by pattern. */
export const TABLO_ROLLERI: Readonly<Record<string, string>> = {
  DOSYA: "dosya",
  DURUSMA: "durusma",
  MUVEKKIL: "muvekkil",
  GELIR: "gelir",
  "UYGULAMA KAYITLARI": "uygulama",
};

import type { AlanBaslik } from "./baslik";

/** The schemas the executor writes the connection file's AYARLAR and EKİP by: every cell is plain text, the first field is the row's key. */
const yaz = (sutunlar: readonly Sutun[], anahtar: string): readonly AlanBaslik[] =>
  sutunlar.map((x) => ({ alan: x.alan, basliklar: [x.baslik], takma: x.takma, tur: x.alan === anahtar ? "kayitNo" : "metin", yazar: x.yazar, gizlilik: x.gizlilik }));

export const AYAR_ALAN: readonly AlanBaslik[] = yaz(AYAR_SUTUN, "anahtar");
export const EKIP_ALAN: readonly AlanBaslik[] = yaz(EKIP_SUTUN, "kisa");
