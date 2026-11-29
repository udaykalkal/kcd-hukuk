import { type Kurus } from "../../cekirdek/para";
import { dilimOranAdi, dilimTutarAdi, SON_DILIM, type TabloOkuma } from "./ortak";
import { AAUT_DILIM, AAUT_MAKTU, ARB_ADLARI, ARB_DILIM, ARB_TURLERI, DAMGA, DAMGA_ADLARI, GIDER, GIDER_ADLARI, HARC, HARC_ADLARI, ICRA_ADLARI, ICRA_HARC, KAMU_GECIKME, TANIK, TANIK_ADLARI, arbIkiTaraf, arbTopla } from "./usul/tablolar";

/** Test helper: the office tables as a plain object. The figures used in the tests are test values, not the office's tariff. */
export function okumaYap(deger: Record<string, Record<string, number>> = {}, oran: Record<string, { a: string; b: number }[]> = {}, tarih: Record<string, string> = {}): TabloOkuma {
  return {
    deger: (t, ad) => deger[t]?.[ad],
    oranlar: (t) => oran[t] ?? [],
    tarih: (t) => tarih[t] ?? null,
  };
}

export const TL = (n: number): Kurus => Math.round(n * 100) as Kurus;

/**
 * Test values. Where the legal-data service gave the figure (AAÜT, hüküm tarihi 01.06.2026, RG 04.11.2025: asliye maktu 45.000,
 * icra 9.000, first tiers 16 % to 600.000 and 15 % to 1.200.000; harç binde 68,31, asgari 732) the tests cite it; the other
 * rows are made up for the tests.
 */
export const DENEME_DEGER: Record<string, Record<string, number>> = {
  [HARC]: { [HARC_ADLARI.basvurmaSulh]: TL(335.2), [HARC_ADLARI.basvurmaAsliye]: TL(732), [HARC_ADLARI.basvurmaBam]: TL(1_124.5), [HARC_ADLARI.oran]: 6831, [HARC_ADLARI.maktu]: TL(732), [HARC_ADLARI.istinaf]: TL(1_000), [HARC_ADLARI.temyiz]: TL(1_200) },
  [GIDER]: { [GIDER_ADLARI.ptt]: TL(100), [GIDER_ADLARI.diger]: TL(530) },
  [AAUT_MAKTU]: { "Asliye hukuk mahkemesi": TL(45_000), "İcra dairesi": TL(9_000), "Sulh hukuk mahkemesi": TL(30_000) },
  [AAUT_DILIM]: {
    [dilimTutarAdi(1)]: TL(600_000),
    [dilimOranAdi(1)]: 16_000,
    [dilimTutarAdi(2)]: TL(600_000),
    [dilimOranAdi(2)]: 15_000,
    [dilimTutarAdi(3)]: TL(1_200_000),
    [dilimOranAdi(3)]: 14_000,
    [SON_DILIM]: 13_000,
  },
  [ARB_DILIM]: {
    [dilimTutarAdi(1)]: TL(600_000),
    [dilimOranAdi(1)]: 6_000,
    [SON_DILIM]: 5_000,
    [ARB_ADLARI.asgariAnlasma]: TL(9_000),
    [ARB_ADLARI.asgariTicari]: TL(13_000),
    ...Object.fromEntries(ARB_TURLERI.map((t) => [arbIkiTaraf(t.id), TL(1_000)])),
    [arbTopla(3)]: TL(2_200),
    [arbTopla(4)]: TL(2_700),
    [arbTopla(5)]: TL(3_200),
  },
  [TANIK]: { [TANIK_ADLARI.alt]: TL(130), [TANIK_ADLARI.ust]: TL(200) },
  [DAMGA]: { [DAMGA_ADLARI.sozlesme]: 948, [DAMGA_ADLARI.karar]: 948, [DAMGA_ADLARI.ihale]: 569, [DAMGA_ADLARI.sozlesmeAzami]: TL(100_000), [DAMGA_ADLARI.kararAzami]: TL(100_000) },
  [ICRA_HARC]: {
    [ICRA_ADLARI.tahsilOnce]: 4_550,
    [ICRA_ADLARI.tahsilSonra]: 9_100,
    [ICRA_ADLARI.tahsilSatis]: 11_380,
    [ICRA_ADLARI.cezaevi]: 2_000,
    [ICRA_ADLARI.basvurma]: TL(500),
    [ICRA_ADLARI.pesin]: 500,
  },
};

export const DENEME_ORAN: Record<string, { a: string; b: number }[]> = {
  "yasal-faiz": [{ a: "2025-01-01", b: 24_000 }, { a: "2026-07-31", b: 24_000 }],
  "ticari-avans": [{ a: "2025-01-01", b: 36_000 }],
  [KAMU_GECIKME]: [{ a: "2025-11-13", b: 3_700 }],
};

export const DENEME = okumaYap(DENEME_DEGER, DENEME_ORAN, { [HARC]: "2026-11-01", [AAUT_MAKTU]: "2026-11-01" });
