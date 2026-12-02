import { baglam } from "../dosya/sahteDepo";
import type { DosyaDeposu } from "../dosya/depo";
import { BILIRKISI_MERCILERI } from "../hukuk/bilirkisiTarife";
import { RESMI_TABLOLAR } from "../hukuk/tablolar";
import { vergiSatirAdi, yillikVergiTablosu } from "../hukuk/vergiTarifeYili";
import { DENEME_DEGER, DENEME_ORAN, TL } from "./deneme";
import { TARIFE_DONEMLI, TARIFE_YILLIK, donemliSatirAdi, yillikSatirAdi } from "../hukuk/tarifeSatiri";
import { AAUT_MAKTU, MAKTU_YERLER } from "./usul/tablolar";

/**
 * MADE-UP office tables for the tests of release 2.20 (the golden files, the loops over the 74). Every figure is invented
 * for the tests; none is a tariff. The rows have the shapes the real tables have: rate rows by day, parameter rows by value
 * name, yearly rows `<year> · <name>`, period rows `<start> – <end>`, expert rows `<category> | <period> | <source>`.
 */
type Satir = { a: string; b: number };

const ORAN: Record<string, Satir[]> = {
  "yasal-faiz": [{ a: "2022-01-01", b: 9_000 }, { a: "2023-06-01", b: 24_000 }, ...(DENEME_ORAN["yasal-faiz"] ?? [])],
  "ticari-avans": [{ a: "2022-01-01", b: 14_000 }, { a: "2023-06-01", b: 30_000 }, ...(DENEME_ORAN["ticari-avans"] ?? [])],
  "ttk-1530": [{ a: "2025-01-01", b: 30_000 }, { a: "2026-03-01", b: 33_000 }],
  "tufe-ortalama": [{ a: "2025-01-01", b: 58_000 }, { a: "2026-01-01", b: 33_500 }, { a: "2026-07-01", b: 31_250 }],
  "tufe-yillik": [{ a: "2025-01-01", b: 44_000 }, { a: "2026-01-01", b: 33_000 }, { a: "2026-06-01", b: 29_500 }],
  "ufe-yillik": [{ a: "2025-01-01", b: 28_000 }, { a: "2026-01-01", b: 27_000 }, { a: "2026-06-01", b: 25_500 }],
  "kamu-mevduat-faizi": [{ a: "2025-01-01", b: 44_000 }, { a: "2026-01-01", b: 41_000 }, { a: "2026-08-01", b: 38_000 }],
  "gecikme-zammi-donem": DENEME_ORAN["gecikme-zammi-donem"] ?? [],
  tufe: [{ a: "2026-01-01", b: 2_900_000 }, { a: "2026-02-01", b: 2_950_000 }],
  "yi-ufe": [{ a: "2026-01-01", b: 3_100_000 }, { a: "2026-02-01", b: 3_150_000 }],
};

const DEGER: Record<string, Record<string, number>> = {
  ...DENEME_DEGER,
  [AAUT_MAKTU]: Object.fromEntries(MAKTU_YERLER.map((y, i) => [y, TL(20_000 + 3_500 * i)])),
  "sgk-parametreleri": { "İşçi SGK payı": 14_000, "İşsizlik sigortası işçi payı": 1_000, "Damga vergisi oranı": 759, "SGK aylık prim tavanı": TL(195_000) },
  "kdv-oranlari": { "Genel KDV oranı": 20_000, "1. indirimli KDV oranı": 10_000, "2. indirimli KDV oranı": 1_000 },
  "stopaj-oranlari": { "Serbest meslek stopaj oranı": 20_000 },
  "tapu-harci": { "Alıcı harç oranı": 2_000, "Satıcı harç oranı": 2_000 },
  "deger-artis-istisna": { "Yıllık istisna tutarı": TL(120_000) },
  "gecikme-zammi": { "6183 aylık oran": 4_500, "VUK aylık oran": 3_700, "5510 aylık oran": 1_800 },
  "sermaye-giderleri": { "Damga vergisi oranı": 0, "Rekabet Kurumu payı oranı": 40, "Ticaret sicili harcı": TL(1_200), "Tescil ve ilan gideri": TL(2_500), "Noter ve diğer giderler": TL(900) },
  aaut: { "Maktu asgari ücret": TL(30_000), "Nispi oran": 12_000 },
  arabuluculuk: { "Asgari ücret": TL(9_000), "Nispi oran": 6_000 },
  bilirkisi: { "Taban ücret": TL(2_200), "Saat ücreti": TL(450) },
};

const YILLIK_DEGER: Record<string, Record<string, number>> = {
  "gelir-vergisi": { "1. dilim üst sınırı": TL(158_000), "2. dilim üst sınırı": TL(330_000), "3. dilim üst sınırı": TL(800_000), "4. dilim üst sınırı": TL(4_300_000), "1. dilim oranı": 15_000, "2. dilim oranı": 20_000, "3. dilim oranı": 27_000, "4. dilim oranı": 35_000, "5. dilim oranı": 40_000 },
  "gelir-vergisi-ucret-disi": { "1. dilim üst sınırı": TL(158_000), "2. dilim üst sınırı": TL(330_000), "3. dilim üst sınırı": TL(1_200_000), "4. dilim üst sınırı": TL(4_300_000), "1. dilim oranı": 15_000, "2. dilim oranı": 20_000, "3. dilim oranı": 27_000, "4. dilim oranı": 35_000, "5. dilim oranı": 40_000 },
};

function genelDegerler(tablo: (typeof RESMI_TABLOLAR)[number]): Record<string, number> {
  let yuzde = 0;
  return Object.fromEntries((tablo.degerler ?? []).map((d, i) => [d.ad, d.tur === "yuzde" ? 3_000 + 1_500 * yuzde++ : TL(10_000 * (i + 1))]));
}

/** The made-up rows of every table the office keeps (read-only holiday tables left out). */
export function sahteTabloSatirlari(): Record<string, Satir[]> {
  const sonuc: Record<string, Satir[]> = {};
  for (const t of RESMI_TABLOLAR) {
    if (t.salt) continue;
    if (t.tur === "oran") {
      sonuc[t.ad] = ORAN[t.ad] ?? [{ a: "2025-01-01", b: 24_000 }, { a: "2026-01-01", b: 30_000 }];
    } else if (yillikVergiTablosu(t.ad)) {
      const d = YILLIK_DEGER[t.ad] ?? {};
      sonuc[t.ad] = ["2025", "2026"].flatMap((y, k) => Object.entries(d).map(([ad, b]) => ({ a: `${y} · ${vergiSatirAdi(t.ad, ad)}`, b: k === 0 ? Math.round(b * 0.8) : b })));
    } else if (t.ad === "asgari-ucret") {
      sonuc[t.ad] = [
        { a: "2025-01-01 – 2025-12-31", b: TL(22_104) },
        { a: "2026-01-01 – 2026-06-30", b: TL(28_075.5) },
        { a: "2026-07-01 – 2026-12-31", b: TL(31_000) },
      ];
    } else if (t.ad === "kidem-tavani") {
      sonuc[t.ad] = [
        { a: "2025-01-01 – 2025-06-30", b: TL(41_828.42) },
        { a: "2025-07-01 – 2025-12-31", b: TL(46_655.44) },
        { a: "2026-01-01 – 2026-06-30", b: TL(64_948.77) },
        { a: "2026-07-01 – 2026-12-31", b: TL(70_000) },
      ];
    } else if (t.ad === "bilirkisi") {
      const taban = Object.entries(DEGER.bilirkisi ?? {}).map(([a, b]) => ({ a, b }));
      const turler = ["Özel hukuk tüzel kişisi", ...BILIRKISI_MERCILERI.map(([, ad]) => ad)];
      sonuc[t.ad] = [...taban, ...turler.map((tur, i) => ({ a: `${tur} | 2026-01-01 – 2026-12-31 | sahte tarife`, b: TL(2_200 + 100 * i) }))];
    } else {
      const d = DEGER[t.ad] ?? genelDegerler(t);
      sonuc[t.ad] = Object.entries(d).map(([a, b]) => ({ a, b }));
    }
  }
  return sonuc;
}

/** A store (the shape the calculators read through) holding the made-up tables; `fazla` replaces or adds a table's rows. */
export function sahteTabloDeposu(fazla: Record<string, Satir[]> = {}): DosyaDeposu {
  const satirlar = { ...sahteTabloSatirlari(), ...fazla };
  const ayar = Object.entries(satirlar).map(([ad, s]) => ({ anahtar: `resmiTablo.${ad}`, deger: JSON.stringify({ v: 1, satirlar: s, elle: { kim: "AY", z: "2026-11-01" }, gecmis: [] }) }));
  return baglam({ ayar }).depo;
}

/** The next tariff, made up: one yearly / dated row of the following year beside each value of the 22 tariff tables (the undated rows stay). */
export const SAHTE_YENI_YIL = "2027";
export function sahteYeniTarifeSatirlari(): Record<string, Satir[]> {
  const eski = sahteTabloSatirlari();
  const artir = (b: number): number => Math.round(b * 1.5) + 100;
  const sonuc: Record<string, Satir[]> = {};
  for (const tablo of [...TARIFE_YILLIK, ...TARIFE_DONEMLI]) {
    const satirlar = eski[tablo] ?? [];
    const yeni = satirlar.map((x) => ({ a: TARIFE_YILLIK.includes(tablo) ? yillikSatirAdi(SAHTE_YENI_YIL, x.a) : donemliSatirAdi(`${SAHTE_YENI_YIL}-01-01`, `${SAHTE_YENI_YIL}-12-31`, x.a), b: artir(x.b) }));
    sonuc[tablo] = [...satirlar, ...yeni];
  }
  for (const tablo of ["gelir-vergisi", "gelir-vergisi-ucret-disi"]) {
    const satirlar = eski[tablo] ?? [];
    sonuc[tablo] = [...satirlar, ...satirlar.filter((x) => x.a.startsWith("2026 · ")).map((x) => ({ a: x.a.replace("2026 · ", `${SAHTE_YENI_YIL} · `), b: artir(x.b) }))];
  }
  return sonuc;
}
