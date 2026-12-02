/**
 * More made-up records for the show layer (`?sahte=vitrin` only; the base office the tests and journeys use is not touched).
 * Fictional names only. Dates are written like `sahteVitrin.json`: "@+N" is N days from today (GG.AA.YYYY), "@@+N" the same as YYYY-AA-GG.
 * Together they give D-0001 and D-0003 one record of every kind (so the Geçmiş tab has all its filters to show) and add D-0007,
 * a second file with an open Cevap dilekçesi deadline. (A dava or icra row has no client-side column, so the side cannot be made up there.)
 */
type Katman = Record<string, Record<string, Record<string, string>[]>>;

/**
 * The program reads every "BİTEN" tab under the headings of the first one, so the older tabs (which hold only a key heading in the base
 * office) must take the same columns in the same order as "BİTEN 2026": a row here lists every column, empty where it has nothing.
 */
const BITEN_SUTUNLARI = ["KCD NO", "TARİH", "GÜN", "SAAT", "DAVACI", "DAVALI", "MAHKEME", "DOSYA NO", "DAVA KONUSU", "DOSYA KCD NO", "OFİS", "NOT", "SONUÇ", "SON GÜNCELLEME", "KAYNAK", "SONUÇ TÜRÜ", "LEHE / ALEYHE", "DURUŞMA ŞEKLİ", "ÖNCEKİ DURUŞMA", "KATILAN", "TAKVİM KİMLİĞİ"]; // katman: baslik-degil
const bitenSatiri = (r: Record<string, string>): Record<string, string> => Object.fromEntries(BITEN_SUTUNLARI.map((b) => [b, r[b] ?? ""]));

export const VITRIN_EK: Katman = {
  muvekkilListesiId00001: {
    MÜVEKKİLLER: [{ "KCD NO": "M-0009", "AD / UNVAN": "Nehir Lojistik Ltd", "DURUM": "Aktif", "DERDEST DOSYA": "1", "TOPLAM DOSYA": "1", "TÜR": "Tüzel kişi" }], // katman: baslik-degil
  },
  dosyaListesiId0000001: {
    DAVALAR: [
      { "KCD NO": "D-0007", "MÜVEKKİL": "Nehir Lojistik Ltd", "MÜVEKKİL NO": "M-0009", "DURUM": "Derdest", "MAHKEME": "İstanbul 5. Asliye Ticaret Mahkemesi", "ESAS NO": "2026/733", "KARŞI TARAF": "Kurgu Ltd", "DURUŞMA TARİHİ": "@+12 10:00", "SÜRELİ İŞ": "@+8", "MÜVEKKİLİN SIFATI": "Davalı", "DRIVE KLASÖRÜ": "sahteDosyaKlasoruD0007" }, // katman: baslik-degil
    ],
    "İCRA": [ // katman: baslik-degil
      { "KCD NO": "İ-0002", "MÜVEKKİL": "Deneme Ltd", "MÜVEKKİL NO": "M-0007", "DURUM": "Derdest", "MAHKEME": "İstanbul 9. İcra Dairesi", "ESAS NO": "2026/5120", "KARŞI TARAF": "Kurgu Ltd", "TAKİP TARİHİ": "@-30", "ALACAK TUTARI": "250.000,00 TL", "MÜVEKKİLİN SIFATI": "Borçlu" }, // katman: baslik-degil
    ],
  },
  durusmaListesiId000001: {
    DURUŞMALAR: [
      { "KCD NO": "H-0102", "TARİH": "@+12", "SAAT": "10:00", "DAVACI": "Kurgu Ltd", "DAVALI": "Nehir Lojistik Ltd", "MAHKEME": "İstanbul 5. Asliye Ticaret Mahkemesi", "DOSYA NO": "2026/733", "DOSYA KCD NO": "D-0007" }, // katman: baslik-degil
    ],
    // the older "BİTEN" tabs hold only their key heading in the base office: a row each gives them the headings the program reads them by
    "BİTEN 2025": [ // katman: baslik-degil
      bitenSatiri({ "KCD NO": "H-0098", "TARİH": "@-400", "SAAT": "11:15", "DAVACI": "Kurgu Ltd", "DAVALI": "Ece İnşaat", "MAHKEME": "İstanbul 2. Asliye Hukuk Mahkemesi", "DOSYA KCD NO": "D-0001", "SONUÇ": "Tensip duruşması yapıldı, taraflara süre verildi", "SONUÇ TÜRÜ": "Ara karar" }), // katman: baslik-degil
    ],
    "BİTEN 2024": [ // katman: baslik-degil
      bitenSatiri({ "KCD NO": "H-0042", "TARİH": "@-700", "SAAT": "10:00", "DAVACI": "Borsan CNC Sanayi", "DAVALI": "Deneme Ltd", "MAHKEME": "İstanbul 3. Asliye Ticaret Mahkemesi", "DOSYA KCD NO": "D-0003", "SONUÇ": "Ön inceleme tamamlandı", "SONUÇ TÜRÜ": "Ara karar" }), // katman: baslik-degil
    ],
    "BİTEN 2026": [
      { "KCD NO": "H-0101", "TARİH": "@-20", "SAAT": "10:30", "DAVACI": "Kurgu Ltd", "DAVALI": "Ece İnşaat", "MAHKEME": "İstanbul 2. Asliye Hukuk Mahkemesi", "DOSYA KCD NO": "D-0001", "SONUÇ": "Bilirkişi raporu beklenmek üzere ertelendi", "SONUÇ TÜRÜ": "Ertelendi" }, // katman: baslik-degil
      { "KCD NO": "H-0103", "TARİH": "@-9", "SAAT": "14:00", "DAVACI": "Borsan CNC Sanayi", "DAVALI": "Deneme Ltd", "MAHKEME": "İstanbul 3. Asliye Ticaret Mahkemesi", "DOSYA NO": "2026/412", "DOSYA KCD NO": "D-0003", "SONUÇ": "Tanık dinlendi, karar için ara karar verildi", "SONUÇ TÜRÜ": "Ara karar" }, // katman: baslik-degil
    ],
  },
  uygulamaKayitlariId0001: {
    SÜRELER: [
      { "KCD NO": "S-0101", "DOSYA NO": "D-0001", "DOSYA": "Kurgu Ltd", "SÜRE TÜRÜ": "Cevaba cevap dilekçesi", "BAŞLANGIÇ": "@-3", "SON GÜN": "@+11", "GÜVENLİ SON GÜN": "@+10", "DURUM": "Onaylandı", "SORUMLU": "AY", "KAYNAK": "uygulama" }, // katman: baslik-degil
      { "KCD NO": "S-0102", "DOSYA NO": "D-0001", "DOSYA": "Kurgu Ltd", "SÜRE TÜRÜ": "Harç tamamlama", "BAŞLANGIÇ": "@-25", "SON GÜN": "@-11", "GÜVENLİ SON GÜN": "@-12", "DURUM": "Yapıldı", "SORUMLU": "AY", "KAYNAK": "uygulama", "TAMAMLANMA": "@-13", "TAMAMLAYAN": "AY" }, // katman: baslik-degil
      { "KCD NO": "S-0103", "DOSYA NO": "D-0007", "DOSYA": "Nehir Lojistik Ltd", "SÜRE TÜRÜ": "Cevap dilekçesi", "BAŞLANGIÇ": "@-6", "SON GÜN": "@+8", "GÜVENLİ SON GÜN": "@+7", "DURUM": "Onaylandı", "SORUMLU": "AY", "KAYNAK": "uygulama" }, // katman: baslik-degil
    ],
    GÖREVLER: [
      { "KCD NO": "G-0101", "DURUM": "Açık", "SON TARİH": "@@+4", "OLUŞTURMA": "@@-5", "GÖREV": "Bilirkişi ücretini yatır", "DOSYA NO": "D-0001", "MÜVEKKİL NO": "M-0001", "SORUMLU": "AY", "KAYNAK": "uygulama" }, // katman: baslik-degil
      { "KCD NO": "G-0102", "DURUM": "Açık", "SON TARİH": "@@+2", "OLUŞTURMA": "@@-2", "GÖREV": "Tanık listesini hazırla", "DOSYA NO": "D-0003", "MÜVEKKİL NO": "M-0002", "SORUMLU": "AY", "KAYNAK": "uygulama" }, // katman: baslik-degil
    ],
    NOTLAR: [
      { "KCD NO": "N-0101", "TARİH": "@-4 10:15", "KİM": "AY", "KAYIT": "D-0001", "NOT": "Müvekkil bilirkişi raporuna itiraz edilmesini istiyor." }, // katman: baslik-degil
      { "KCD NO": "N-0102", "TARİH": "@-1 16:40", "KİM": "AY", "KAYIT": "D-0003", "NOT": "Karşı taraf avukatı sulh görüşmesine açık." }, // katman: baslik-degil
      // a saved calculation whose stored table period (2026-07-01 – 2026-09-30) was replaced since by the row 2026-07-01 – 2026-12-31 (to look at "Yeni oranla karşılaştır")
      { "KCD NO": "N-0103", "TARİH": "@-12 11:20", "KİM": "AY", "KAYIT": "D-0001", "NOT": "Kıdem tazminatı hesabı\nSonuç: 412.500,00 TL\nİşe giriş tarihi = 01.03.2018\nİşten çıkış tarihi = 15.08.2026\nAylık giydirilmiş brüt ücret = 60.000,00", "TÜR": 'hesap|[{"tablo":"kidem-tavani","gun":"2026-08-15","bas":"2026-07-01","bit":"2026-09-30"}]' }, // katman: baslik-degil
    ],
    TEBLİGAT: [
      { "KCD NO": "T-0101", "DOSYA NO": "D-0001", "DOSYA": "Kurgu Ltd", "TEBLİĞ TARİHİ": "@-3", "KONU": "Cevap dilekçesi tebliği", "KAYNAK": "UYAP", "DURUM": "Süre açıldı" }, // katman: baslik-degil
      { "KCD NO": "T-0102", "DOSYA NO": "D-0007", "DOSYA": "Nehir Lojistik Ltd", "TEBLİĞ TARİHİ": "@-6", "KONU": "Dava dilekçesi tebliği", "KAYNAK": "UYAP", "DURUM": "Süre açıldı" }, // katman: baslik-degil
    ],
    "BELGE KAYITLARI": [ // katman: baslik-degil
      { "KCD NO": "B-0101", "DOSYA NO": "D-0001", "AD": "Cevap dilekçesi taslağı", "TÜR": "Dilekçe", "DURUM": "Taslak", "GÖNDERİM TARİHİ": "@-2", "KANAL": "UYAP" }, // katman: baslik-degil
      // a saved paper with a Drive file (the one in D-0007's folder), so the preview window of the Belgeler page can be looked at
      { "KCD NO": "B-0103", "DOSYA NO": "D-0007", "AD": "Bilirkişi raporu özeti v1", "TÜR": "Rapor", "BELGE": "sahteD7Bilirkisi", "DURUM": "Taslak", "KİM": "AY", "NE ZAMAN": "@-3" }, // katman: baslik-degil
      { "KCD NO": "B-0102", "DOSYA NO": "D-0003", "AD": "Delil listesi", "TÜR": "Dilekçe", "DURUM": "Sunuldu", "GÖNDERİM TARİHİ": "@-8", "KANAL": "UYAP" }, // katman: baslik-degil
    ],
  },
};

/**
 * Stored settings added in the show layer: a severance-ceiling table with two dated periods (amounts in kuruş), so the calculator can show
 * the period and source, and a day after the last row can show the notice. Rows are `[ANAHTAR, DEĞER]` of the Bağlantı file's AYARLAR tab.
 */
export const VITRIN_AYARLAR: readonly (readonly [string, string])[] = [
  // two made-up roles, the second one paid, so the assistant's /model chooser can be looked at (19-F1-05)
  [
    "asistanModelleri",
    JSON.stringify({
      roller: [
        { id: "hizli", ad: "Hızlı", varsayilanEfor: "ise_gore", adaylar: [{ saglayici: "nvidia", model: "sahte-hizli", ucretli: false }] },
        { id: "ayrintili", ad: "Ayrıntılı", varsayilanEfor: "high", adaylar: [{ saglayici: "anthropic", model: "sahte-ayrintili", ucretli: true }] },
      ],
    }),
  ],
  [
    "resmiTablo.kidem-tavani",
    JSON.stringify({
      v: 1,
      satirlar: [
        { a: "2026-01-01 – 2026-06-30", b: 4000000 },
        { a: "2026-07-01 – 2026-12-31", b: 5000050 },
      ],
      elle: null,
      gecmis: [{ z: "01.07.2026 09:00", kim: "AY", ne: "Eklendi: 2026-07-01 – 2026-12-31 (kurgu veri)" }],
    }),
  ],
];
