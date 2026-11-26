import type { TabloTanimi } from "../../hukuk/tablolar";
import { DILIM_SAYISI, SON_DILIM, dilimOranAdi, dilimTutarAdi } from "../ortak";

/**
 * The tables the Usul ve genel and İcra ve iflas calculators read. They ship empty: no figure is ever computed from a
 * sample value. Each is typed (and dated) by the yönetici on Hukuk › Resmî tablolar.
 */
export const HARC = "harclar";
export const GIDER = "gider-avansi";
export const AAUT_DILIM = "aaut-dilim";
export const AAUT_MAKTU = "aaut-maktu";
export const ARB_DILIM = "arabuluculuk-dilim";
export const TANIK = "tanik-ucreti";
export const DAMGA = "damga-vergisi";
export const KAMU_GECIKME = "gecikme-zammi-donem";
export const ICRA_HARC = "icra-harclari";

/** The courts and offices of the maktu AAÜT table, in the order the form lists them. */
export const MAKTU_YERLER = [
  "Sulh hukuk mahkemesi",
  "Asliye hukuk mahkemesi",
  "Asliye ticaret mahkemesi",
  "İş mahkemesi",
  "Tüketici mahkemesi",
  "Aile mahkemesi",
  "İcra mahkemesi",
  "İcra dairesi",
  "Bölge adliye mahkemesi",
  "Yargıtay",
] as const;

const dilimDegerleri = Array.from({ length: DILIM_SAYISI }, (_, i) => [
  { ad: dilimTutarAdi(i + 1), tur: "tl" as const },
  { ad: dilimOranAdi(i + 1), tur: "yuzde" as const },
]).flat();

export const HARC_ADLARI = {
  basvurma: "Başvurma harcı",
  oran: "Karar ve ilam harcı oranı",
  maktu: "Maktu karar ve ilam harcı",
  istinaf: "İstinaf başvurma harcı",
  temyiz: "Temyiz başvurma harcı",
} as const;

export const GIDER_ADLARI = { tebligat: "Taraf başına tebligat ve posta gideri", dosya: "Dosya gideri" } as const;
export const TANIK_ADLARI = { gunluk: "Günlük ücret", yol: "Kilometre başına yol gideri" } as const;
export const DAMGA_ADLARI = {
  sozlesme: "Sözleşme oranı",
  karar: "Karar ve ihale oranı",
  sozlesmeAzami: "Sözleşme azami tutarı",
  kararAzami: "Karar ve ihale azami tutarı",
} as const;
export const ARB_ADLARI = { anlasmama: "Anlaşma olmayınca asgari ücret", asgariAnlasma: "Anlaşma halinde asgari ücret" } as const;
export const ICRA_ADLARI = {
  tahsilOnce: "Tahsil harcı · haciz öncesi",
  tahsilSonra: "Tahsil harcı · haciz sonrası",
  tahsilSatis: "Tahsil harcı · satış sonrası",
  cezaevi: "Cezaevi harcı",
  basvurma: "İcra takibi başvurma harcı",
  pesin: "İcra takibi peşin harcı",
} as const;

export const HESAP_TABLOLARI: readonly TabloTanimi[] = [
  {
    ad: HARC,
    baslik: "Harçlar tarifesi",
    tur: "parametre",
    degerler: [
      { ad: HARC_ADLARI.basvurma, tur: "tl" },
      { ad: HARC_ADLARI.oran, tur: "yuzde" },
      { ad: HARC_ADLARI.maktu, tur: "tl" },
      { ad: HARC_ADLARI.istinaf, tur: "tl" },
      { ad: HARC_ADLARI.temyiz, tur: "tl" },
    ],
  },
  { ad: GIDER, baslik: "Gider avansı tarifesi", tur: "parametre", degerler: [{ ad: GIDER_ADLARI.tebligat, tur: "tl" }, { ad: GIDER_ADLARI.dosya, tur: "tl" }] },
  { ad: AAUT_DILIM, baslik: "Vekâlet ücreti nispi dilimleri", tur: "parametre", degerler: [...dilimDegerleri, { ad: SON_DILIM, tur: "yuzde" }] },
  { ad: AAUT_MAKTU, baslik: "Vekâlet ücreti maktu tutarları", tur: "parametre", degerler: MAKTU_YERLER.map((ad) => ({ ad, tur: "tl" as const })) },
  { ad: ARB_DILIM, baslik: "Arabuluculuk ücreti dilimleri", tur: "parametre", degerler: [...dilimDegerleri, { ad: SON_DILIM, tur: "yuzde" }, { ad: ARB_ADLARI.anlasmama, tur: "tl" }, { ad: ARB_ADLARI.asgariAnlasma, tur: "tl" }] },
  { ad: TANIK, baslik: "Tanık ücreti", tur: "parametre", degerler: [{ ad: TANIK_ADLARI.gunluk, tur: "tl" }, { ad: TANIK_ADLARI.yol, tur: "tl" }] },
  {
    ad: DAMGA,
    baslik: "Damga vergisi",
    tur: "parametre",
    degerler: [
      { ad: DAMGA_ADLARI.sozlesme, tur: "yuzde" },
      { ad: DAMGA_ADLARI.karar, tur: "yuzde" },
      { ad: DAMGA_ADLARI.sozlesmeAzami, tur: "tl" },
      { ad: DAMGA_ADLARI.kararAzami, tur: "tl" },
    ],
  },
  { ad: KAMU_GECIKME, baslik: "Gecikme zammı (aylık, dönemli)", tur: "oran" },
  {
    ad: ICRA_HARC,
    baslik: "İcra harçları",
    tur: "parametre",
    degerler: [
      { ad: ICRA_ADLARI.tahsilOnce, tur: "yuzde" },
      { ad: ICRA_ADLARI.tahsilSonra, tur: "yuzde" },
      { ad: ICRA_ADLARI.tahsilSatis, tur: "yuzde" },
      { ad: ICRA_ADLARI.cezaevi, tur: "yuzde" },
      { ad: ICRA_ADLARI.basvurma, tur: "tl" },
      { ad: ICRA_ADLARI.pesin, tur: "tl" },
    ],
  },
];
