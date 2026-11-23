/** Headings this slice puts on a plan. Schema text stays in sema; these lines are marked for katman. */

export const B = {
  durum: "DURUM", // katman: baslik-degil
  son: "SON TARİH", // katman: baslik-degil
  saat: "SAAT", // katman: baslik-degil
  gorev: "GÖREV", // katman: baslik-degil
  dosya: "DOSYA", // katman: baslik-degil
  dosyaNo: "DOSYA NO", // katman: baslik-degil
  muvekkilNo: "MÜVEKKİL NO", // katman: baslik-degil
  sorumlu: "SORUMLU", // katman: baslik-degil
  atayan: "ATAYAN", // katman: baslik-degil
  olusturma: "OLUŞTURMA", // katman: baslik-degil
  tamamlanma: "TAMAMLANMA", // katman: baslik-degil
  kaynak: "KAYNAK", // katman: baslik-degil
  not: "NOT",
  bitis: "BİTİŞ", // katman: baslik-degil
  tur: "TÜR",
  belge: "BELGE", // katman: baslik-degil
  kayit: "KAYIT", // katman: baslik-degil
  kayitAdi: "KAYIT ADI", // katman: baslik-degil
  kim: "KİM",
  tarih: "TARİH", // katman: baslik-degil
  tarihSaat: "TARİH-SAAT", // katman: baslik-degil
  cihaz: "CİHAZ", // katman: baslik-degil
  olay: "OLAY", // katman: baslik-degil
  takvim: "TAKVİM KİMLİĞİ", // katman: baslik-degil
  toplanti: "TOPLANTI TARİHLERİ", // katman: baslik-degil
} as const;

export const T = {
  gorev: "GOREVLER", // katman: baslik-degil
  not: "NOTLAR", // katman: baslik-degil
  etkinlik: "ETKİNLİK", // katman: baslik-degil
  arabuluculuk: "ARABULUCULUK", // katman: baslik-degil
  hata: "HATALAR", // katman: baslik-degil
} as const;
