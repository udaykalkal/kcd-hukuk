/**
 * Which day decides a tariff (release 2.20, decision D-3): the tariff of the day the fee or tax is born. One data row per table;
 * a row whose `avukatOnayi` is null is the integrator's reasoning, not yet confirmed by a lawyer: the results then say so.
 * `tarifeGunu` is the one function every reader asks; a lawyer can change the day in the form (`alanlar.tarifeGunu`).
 */
export interface TarifeGunuKurali {
  tablo: string;
  /** The rule in the lawyer's words. */
  gunKurali: string;
  kaynak: string;
  /** The day a lawyer confirmed the rule (ISO), or null: "avukat onayı bekliyor". */
  avukatOnayi: string | null;
}

const AAUT = "Avukatlık K. m.168/son; AAÜT m.21 (metin 02.12.2026'da okundu)";
const MEVCUT = "bugünkü uygulama";
const AKIL = "gerekçe: doğum günündeki tarife";
const ONAY = "2026-12-02"; // yil-izinli: the day the lawyers confirmed these rows (data)

export const TARIFE_GUNU_KURALLARI: readonly TarifeGunuKurali[] = [
  { tablo: "aaut-maktu", gunKurali: "Hükmün verildiği ya da hukuki yardımın tamamlandığı gün", kaynak: AAUT, avukatOnayi: ONAY },
  { tablo: "aaut-dilim", gunKurali: "Hükmün verildiği ya da hukuki yardımın tamamlandığı gün", kaynak: AAUT, avukatOnayi: ONAY },
  { tablo: "aaut", gunKurali: "Hükmün verildiği ya da hukuki yardımın tamamlandığı gün", kaynak: AAUT, avukatOnayi: ONAY },
  { tablo: "arabuluculuk", gunKurali: "Son tutanağın düzenlendiği gün", kaynak: AKIL, avukatOnayi: null },
  { tablo: "arabuluculuk-dilim", gunKurali: "Son tutanağın düzenlendiği gün", kaynak: AKIL, avukatOnayi: null },
  { tablo: "bilirkisi", gunKurali: "Görevlendirme günü", kaynak: MEVCUT, avukatOnayi: ONAY },
  { tablo: "harclar", gunKurali: "İşlemin yapıldığı gün (dava açılışı); karar ve ilam harcı: kararın verildiği gün", kaynak: AKIL, avukatOnayi: null },
  { tablo: "icra-harclari", gunKurali: "Başvurma harcı: takip günü; tahsil harcı: ödeme günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "gider-avansi", gunKurali: "Dava açılış günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "tanik-ucreti", gunKurali: "Duruşma günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "damga-vergisi", gunKurali: "Kâğıdın imzalandığı gün", kaynak: AKIL, avukatOnayi: null },
  { tablo: "veraset-tarifesi", gunKurali: "İntikal günü (ölüm ya da bağış günü)", kaynak: "gerekçe; en az kesin olanı", avukatOnayi: null },
  { tablo: "tapu-harci", gunKurali: "İşlem günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "sermaye-giderleri", gunKurali: "İşlem günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "sinai-mulkiyet-ucretleri", gunKurali: "İşlem günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "kdv-oranlari", gunKurali: "İşlem günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "stopaj-oranlari", gunKurali: "İşlem günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "deger-artis-istisna", gunKurali: "İşlem günü (istisna için elden çıkarma yılı)", kaynak: AKIL, avukatOnayi: null },
  { tablo: "trafik-sigorta-limitleri", gunKurali: "Kaza günü", kaynak: AKIL, avukatOnayi: null },
  { tablo: "sgk-parametreleri", gunKurali: "Ücretin ait olduğu dönem", kaynak: MEVCUT, avukatOnayi: ONAY },
  { tablo: "gecikme-zammi", gunKurali: "Her ay için o ayın oranı", kaynak: MEVCUT, avukatOnayi: ONAY },
];

/** The form field (ISO day) that holds the deciding day, per calculator and table (and value, where a table has two days). */
const GUN_ALANI: Record<string, { tablo: string; alan?: RegExp; ad: string; neden: string }[]> = {
  "icra-dosya": [
    { tablo: "icra-harclari", alan: /başvurma|peşin/, ad: "takip", neden: "takip günü" },
    { tablo: "icra-harclari", alan: /tahsil|cezaevi/i, ad: "hesap", neden: "ödeme / hesap günü" },
    { tablo: "aaut-maktu", ad: "yardimGunu", neden: "hukuki yardımın tamamlandığı gün" },
    { tablo: "aaut-dilim", ad: "yardimGunu", neden: "hukuki yardımın tamamlandığı gün" },
  ],
  "icra-vekalet": [
    { tablo: "aaut-maktu", ad: "yardimGunu", neden: "hukuki yardımın tamamlandığı gün" },
    { tablo: "aaut-dilim", ad: "yardimGunu", neden: "hukuki yardımın tamamlandığı gün" },
  ],
  vekalet: [{ tablo: "aaut-maktu", ad: "yardimGunu", neden: "hükmün verildiği gün" }, { tablo: "aaut-dilim", ad: "yardimGunu", neden: "hükmün verildiği gün" }],
  "karsi-vekalet": [{ tablo: "aaut-maktu", ad: "yardimGunu", neden: "hükmün verildiği gün" }, { tablo: "aaut-dilim", ad: "yardimGunu", neden: "hükmün verildiği gün" }],
  degerartiskazanci: [{ tablo: "deger-artis-istisna", ad: "satis", neden: "elden çıkarma günü" }],
  paydevri: [{ tablo: "deger-artis-istisna", ad: "satisGun", neden: "devir günü" }],
  markapatent: [{ tablo: "sinai-mulkiyet-ucretleri", ad: "basvuru", neden: "başvuru günü" }],
  "tahsil-harci": [],
};

export interface TarifeGunuSonucu {
  gun: string;
  neden: string;
  /** The rule's row has a lawyer's confirmation. */
  onayli: boolean;
}

const ISO = /^\d{4}-\d{2}-\d{2}$/;
export const TARIFE_GUNU_ALANI = "tarifeGunu";

export function tarifeGunuKurali(tablo: string): TarifeGunuKurali | undefined {
  return TARIFE_GUNU_KURALLARI.find((k) => k.tablo === tablo);
}

/**
 * The day whose tariff a calculation reads for `tablo` (and `alan`, the value asked): the day the lawyer chose in the form
 * (`alanlar.tarifeGunu`), else the form's own day for that table (`GUN_ALANI`), else the calculation day `bugun`.
 */
export function tarifeGunu(hesapId: string, girdi: Readonly<Record<string, string>>, tablo: string, bugun: string, alan?: string, onaylar: Readonly<Record<string, unknown>> = {}): TarifeGunuSonucu {
  // a row is confirmed in the data above or by a lawyer's yes stored beside it (`tarifeGunuOnayi`, 20-K-13)
  const onayli = tarifeGunuKurali(tablo)?.avukatOnayi != null || onaylar[tablo] !== undefined;
  const elle = (girdi[TARIFE_GUNU_ALANI] ?? "").trim();
  if (ISO.test(elle)) return { gun: elle, neden: "elle seçildi", onayli };
  for (const k of GUN_ALANI[hesapId] ?? []) {
    if (k.tablo !== tablo || (k.alan && !(alan !== undefined && k.alan.test(alan)))) continue;
    const g = (girdi[k.ad] ?? "").trim();
    if (ISO.test(g)) return { gun: g, neden: k.neden, onayli };
  }
  return { gun: bugun, neden: "hesap günü", onayli };
}

const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** The printed line: "Tarife günü: 23.11.2026 (hesap günü)"; a rule no lawyer confirmed yet says so. */
export function tarifeGunuSatiri(s: TarifeGunuSonucu): string {
  return `Tarife günü: ${trGun(s.gun)} (${s.neden})${s.onayli ? "" : " · tarife günü: avukat onayı bekliyor"}`;
}
