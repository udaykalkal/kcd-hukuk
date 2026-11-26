/** Heading and label literals. They live here so other layers do not spell a column. */

export const H = {
  kayit: "KAYIT NO",
  dosya: "DOSYA NO",
  tur: "SÜRE TÜRÜ",
  baslangic: "BAŞLANGIÇ",
  son: "SON GÜN",
  guvenli: "GÜVENLİ SON GÜN",
  dayanak: "DAYANAK",
  durum: "DURUM",
  sorumlu: "SORUMLU",
  onaylayan: "ONAYLAYAN",
  onayTarihi: "ONAY TARİHİ",
  kaynak: "KAYNAK",
  kural: "KURAL",
  karsi: "KARŞI TARAF SÜRESİ",
  sureKaynagi: "SÜRE KAYNAĞI",
  kim: "KİM",
  neZaman: "NE ZAMAN",
  neden: "NEDEN",
  uyap: "UYAP'A VERİLDİ",
  tamamlayan: "TAMAMLAYAN",
  tamamlanma: "TAMAMLANMA",
  ayrinti: "AYRINTI",
  teblig: "TEBLİĞ TARİHİ",
  konu: "KONU",
  belge: "BELGE",
  sureKayit: "SÜRE KAYIT NO",
  evrak: "EVRAKTAN KONTROL",
  anahtar: "ANAHTAR",
  deger: "DEĞER",
  sureli: "SÜRELİ İŞ",
} as const;

export const B = {
  durum: "DURUM",
  son: "SON TARİH",
  saat: "SAAT",
  gorev: "GÖREV",
  dosya: "DOSYA",
  dosyaNo: "DOSYA NO",
  muvekkilNo: "MÜVEKKİL NO",
  sorumlu: "SORUMLU",
  atayan: "ATAYAN",
  olusturma: "OLUŞTURMA",
  tamamlanma: "TAMAMLANMA",
  kaynak: "KAYNAK",
  not: "NOT",
  bitis: "BİTİŞ",
  tur: "TÜR",
  belge: "BELGE",
  kayit: "KAYIT",
  kayitAdi: "KAYIT ADI",
  kim: "KİM",
  tarih: "TARİH",
  tarihSaat: "TARİH-SAAT",
  cihaz: "CİHAZ",
  olay: "OLAY",
  takvim: "TAKVİM KİMLİĞİ",
  toplanti: "TOPLANTI TARİHLERİ",
} as const;

export const T = {
  gorev: "GOREVLER",
  not: "NOTLAR",
  etkinlik: "ETKİNLİK",
  arabuluculuk: "ARABULUCULUK",
  hata: "HATALAR",
} as const;

export const KANALLAR = ["UYAP", "E-posta", "Elden"] as const;
export const AAUT = "AAÜT";
export const ISTEK_YONTEM = "POST";
export const ROL_AVUKAT = "AVUKAT";
export const KANAL_UETS = "UETS";
export const KANUNI_GECTI = "KANUNİ SON GÜN GEÇMİŞ";
export const GUVENLI_SON = "GÜVENLİ SON GÜN";
export const KELIME = { isci: "ISCI", davaci: "DAVACI", nafaka: "NAFAKA", velayet: "VELAYET", cekismesiz: "CEKISMESIZ" } as const;
/** The fixed headings of the paper kinds (src/alan/belge/belgeTurleri.ts). */
export const BELGE_BASLIK = {
  aciklamalar: "AÇIKLAMALAR",
  hukuki: "HUKUKİ SEBEPLER",
  deliller: "DELİLLER",
  sonucIstem: "SONUÇ VE İSTEM",
  cevaplar: "CEVAPLARIMIZ",
  sonuc: "SONUÇ",
  itiraz: "İTİRAZ NEDENLERİ",
  olay: "OLAY",
  netice: "NETİCE VE TALEP",
  ihtarname: "İHTARNAME",
  ihtar: "İHTAR",
  sozlesme: "SÖZLEŞME",
  taraflar: "TARAFLAR",
  konu: "KONU",
  bedel: "BEDEL VE ÖDEME",
  sure: "SÜRE",
  genel: "GENEL HÜKÜMLER",
} as const;
export const TARAF = {
  alacakli: "ALACAKLI",
  borclu: "BORÇLU",
  musteki: "MÜŞTEKİ",
  supheli: "ŞÜPHELİ",
  basvuran: "BAŞVURAN",
  karsi: "KARŞI TARAF",
  davaci: "DAVACI",
  davali: "DAVALI",
  aciklamalar: "AÇIKLAMALAR",
  sonuc: "SONUÇ VE İSTEM",
} as const;
