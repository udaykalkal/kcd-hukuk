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

const DILIM_TUTAR_IPUCU = "TL olarak, dilimin GENİŞLİĞİ (üst sınır toplamı değil). Resmî Gazete'deki tarifenin ekinden yazın.";
const DILIM_ORAN_IPUCU = "Yüzde olarak yazın: %16 = 16; %6 = 6; %1,5 = 1,5.";
const dilimDegerleri = Array.from({ length: DILIM_SAYISI }, (_, i) => [
  { ad: dilimTutarAdi(i + 1), tur: "tl" as const, ipucu: DILIM_TUTAR_IPUCU },
  { ad: dilimOranAdi(i + 1), tur: "yuzde" as const, ipucu: DILIM_ORAN_IPUCU },
]).flat();
const SON_DILIM_IPUCU = "Yüzde olarak yazın: tabloda yazan son dilim oranı; %1 = 1, %0,5 = 0,5.";

export const HARC_ADLARI = {
  basvurmaSulh: "Başvurma harcı · sulh hukuk",
  basvurmaAsliye: "Başvurma harcı · asliye ve idare",
  basvurmaBam: "Başvurma harcı · bölge adliye ve Yargıtay",
  oran: "Karar ve ilam harcı oranı",
  maktu: "Maktu karar ve ilam harcı",
  istinaf: "İstinaf başvurma harcı",
  temyiz: "Temyiz başvurma harcı",
} as const;

export type HarcMahkeme = "sulh" | "asliye" | "bam";
/** The three court kinds of the başvurma harcı (492 s. HK (1) sayılı tarife); `ad` is the value row it reads. */
export const HARC_MAHKEMELERI: readonly { id: HarcMahkeme; ad: string; satir: string }[] = [
  { id: "sulh", ad: "Sulh hukuk mahkemesi", satir: HARC_ADLARI.basvurmaSulh },
  { id: "asliye", ad: "Asliye mahkemesi, idare ve vergi mahkemesi", satir: HARC_ADLARI.basvurmaAsliye },
  { id: "bam", ad: "Bölge adliye mahkemesi ve Yargıtay", satir: HARC_ADLARI.basvurmaBam },
];

/** HMK Gider Avansı Tarifesi (RG 28.10.2025, 33061) m. 4: each taraf is served this many tebligat. */
export const GIDER_TEBLIGAT_KATSAYISI = 5;
export const GIDER_ADLARI = { ptt: "PTT tebligat ücreti (bir tebligat)", diger: "Diğer iş ve işlemler gideri" } as const;
export const TANIK_ADLARI = { alt: "Günlük ücret · alt sınır", ust: "Günlük ücret · üst sınır" } as const;
export const DAMGA_ADLARI = {
  sozlesme: "Sözleşme oranı",
  karar: "Karar oranı",
  ihale: "İhale kararı oranı",
  sozlesmeAzami: "Sözleşme azami tutarı",
  kararAzami: "Karar ve ihale azami tutarı",
} as const;

export type ArbTuru = "aile" | "ticari" | "isci" | "tuketici" | "kira" | "ortaklik" | "diger";
/** The dispute kinds of the arabuluculuk tariff's Birinci Kısım (anlaşma olmadı). */
export const ARB_TURLERI: readonly { id: ArbTuru; ad: string }[] = [
  { id: "aile", ad: "Aile uyuşmazlığı" },
  { id: "ticari", ad: "Ticari uyuşmazlık" },
  { id: "isci", ad: "İşçi-işveren uyuşmazlığı" },
  { id: "tuketici", ad: "Tüketici uyuşmazlığı" },
  { id: "kira", ad: "Kira uyuşmazlığı" },
  { id: "ortaklik", ad: "Ortaklığın giderilmesi" },
  { id: "diger", ad: "Diğer uyuşmazlık" },
];
/** Two taraf: the fee of each taraf for the first hour. */
export const arbIkiTaraf = (tur: ArbTuru): string => `Anlaşma olmadı · ${ARB_TURLERI.find((t) => t.id === tur)?.ad.toLocaleLowerCase("tr") ?? tur} · 2 taraf (taraf başına)`;
/** Three to five taraf: one fixed total. */
export const arbTopla = (n: number): string => `Anlaşma olmadı · ${n} taraf (toplam)`;
export const ARB_ADLARI = {
  asgariAnlasma: "Anlaşma halinde asgari ücret",
  asgariTicari: "Anlaşma halinde asgari ücret · ticari ve ortaklığın giderilmesi",
} as const;

export const ICRA_ADLARI = {
  tahsilOnce: "Tahsil harcı · haciz öncesi",
  tahsilSonra: "Tahsil harcı · haciz sonrası",
  tahsilSatis: "Tahsil harcı · satış sonrası",
  cezaevi: "Cezaevi harcı",
  basvurma: "İcra takibi başvurma harcı",
  pesin: "İcra takibi peşin harcı oranı",
} as const;

const GECERLI = "her yıl 1 Ocak'ta yenilenir (Harçlar Kanunu Genel Tebliği, Resmî Gazete)";

export const HESAP_TABLOLARI: readonly TabloTanimi[] = [
  {
    ad: HARC,
    baslik: "Harçlar tarifesi",
    tur: "parametre",
    degerler: [
      { ad: HARC_ADLARI.basvurmaSulh, tur: "tl", ipucu: `TL. Sulh hukuk mahkemesinde dava açarken; ${GECERLI}. 2026: 335,20.` },
      { ad: HARC_ADLARI.basvurmaAsliye, tur: "tl", ipucu: `TL. Asliye, ticaret, iş, aile, tüketici, idare ve vergi mahkemesinde; ${GECERLI}. 2026: 732,00.` },
      { ad: HARC_ADLARI.basvurmaBam, tur: "tl", ipucu: `TL. Bölge adliye mahkemesi ve Yargıtay'da; ${GECERLI}. 2026: 1.124,50.` },
      { ad: HARC_ADLARI.oran, tur: "yuzde", ipucu: `Yüzde olarak yazın: binde 68,31 = 6,831 (binde değil, yüzde). ${GECERLI}.` },
      { ad: HARC_ADLARI.maktu, tur: "tl", ipucu: `TL. Nispi harç bundan az olamaz; ${GECERLI}. 2026: 732,00.` },
      { ad: HARC_ADLARI.istinaf, tur: "tl", ipucu: `TL. İstinaf başvurma harcı; ${GECERLI}. 2026: 2.002,00.` },
      { ad: HARC_ADLARI.temyiz, tur: "tl", ipucu: `TL. Temyiz başvurma harcı; ${GECERLI}. 2026: 3.608,50.` },
    ],
  },
  {
    ad: GIDER,
    baslik: "Gider avansı tarifesi",
    tur: "parametre",
    degerler: [
      { ad: GIDER_ADLARI.ptt, tur: "tl", ipucu: "TL. PTT'nin tek bir tebligat için aldığı ücret (güncel PTT tarifesi). Tarifedeki 5 tebligat çarpanı programda hazırdır; yazmayın." },
      { ad: GIDER_ADLARI.diger, tur: "tl", ipucu: "TL. 'Diğer iş ve işlemler' için tarifedeki sabit tutar; her yıl Ekim'de yenilenir (HMK Gider Avansı Tarifesi, Resmî Gazete). 28.10.2025: 530,00." },
    ],
  },
  { ad: AAUT_DILIM, baslik: "Vekâlet ücreti nispi dilimleri", tur: "parametre", degerler: [...dilimDegerleri, { ad: SON_DILIM, tur: "yuzde", ipucu: SON_DILIM_IPUCU }] },
  {
    ad: AAUT_MAKTU,
    baslik: "Vekâlet ücreti maktu tutarları",
    tur: "parametre",
    degerler: MAKTU_YERLER.map((ad) => ({ ad, tur: "tl" as const, ipucu: "TL. Avukatlık Asgari Ücret Tarifesi'nde o mahkeme ya da daire için yazan maktu tutar (Resmî Gazete)." })),
  },
  {
    ad: ARB_DILIM,
    baslik: "Arabuluculuk ücreti dilimleri",
    tur: "parametre",
    degerler: [
      ...dilimDegerleri,
      { ad: SON_DILIM, tur: "yuzde", ipucu: SON_DILIM_IPUCU },
      { ad: ARB_ADLARI.asgariAnlasma, tur: "tl", ipucu: "TL. Anlaşma halinde ücretin altına inemeyeceği genel tutar (tarife m. 7/7). 2026: 9.000,00." },
      { ad: ARB_ADLARI.asgariTicari, tur: "tl", ipucu: "TL. Ticari uyuşmazlık ve ortaklığın giderilmesinde anlaşma halinde asgari tutar (tarife m. 7/6). 2026: 13.000,00." },
      ...ARB_TURLERI.map((t) => ({ ad: arbIkiTaraf(t.id), tur: "tl" as const, ipucu: "TL. Tarifenin Birinci Kısım tablosunda, iki taraflı uyuşmazlıkta ilk saat için BİR TARAFIN ödeyeceği tutar." })),
      ...[3, 4, 5].map((n) => ({ ad: arbTopla(n), tur: "tl" as const, ipucu: `TL. Tarifenin Birinci Kısım tablosunda ${n} taraflı uyuşmazlıkta ilk saat için TOPLAM (taraflara bölünür) tutar.` })),
    ],
  },
  {
    ad: TANIK,
    baslik: "Tanık ücreti",
    tur: "parametre",
    degerler: [
      { ad: TANIK_ADLARI.alt, tur: "tl", ipucu: "TL, bir gün için. Hâkim kaybedilen zamana göre bu aralıkta bir tutar belirler (HMK 265; HMK Tanık Ücret Tarifesi, Resmî Gazete 28.10.2025). 130,00." },
      { ad: TANIK_ADLARI.ust, tur: "tl", ipucu: "TL, bir gün için. Aynı tarifenin üst sınırı. 28.10.2025: 200,00." },
    ],
  },
  {
    ad: DAMGA,
    baslik: "Damga vergisi",
    tur: "parametre",
    degerler: [
      { ad: DAMGA_ADLARI.sozlesme, tur: "yuzde", ipucu: "Yüzde olarak yazın: binde 9,48 = 0,948 (9,48 DEĞİL). 488 s. Damga Vergisi Kanunu (1) sayılı tablo I/A." },
      { ad: DAMGA_ADLARI.karar, tur: "yuzde", ipucu: "Yüzde olarak yazın: binde 9,48 = 0,948 (9,48 DEĞİL). Mahkeme kararları, (1) sayılı tablo II.1.a." },
      { ad: DAMGA_ADLARI.ihale, tur: "yuzde", ipucu: "Yüzde olarak yazın: binde 5,69 = 0,569 (5,69 DEĞİL). İhale kararları, (1) sayılı tablo II.2." },
      { ad: DAMGA_ADLARI.sozlesmeAzami, tur: "tl", ipucu: "TL. Bir kâğıt için yıllık azami vergi; her yıl Damga Vergisi Genel Tebliği'nde yenilenir. 2026: 29.115.961,10." },
      { ad: DAMGA_ADLARI.kararAzami, tur: "tl", ipucu: "TL. Karar ve ihale kararı için aynı azami tutar (kâğıt başına). 2026: 29.115.961,10." },
    ],
  },
  { ad: KAMU_GECIKME, baslik: "Gecikme zammı (aylık, dönemli)", tur: "oran" },
  {
    ad: ICRA_HARC,
    baslik: "İcra harçları",
    tur: "parametre",
    degerler: [
      { ad: ICRA_ADLARI.tahsilOnce, tur: "yuzde", ipucu: `Yüzde olarak yazın: %4,55 = 4,55. Haciz öncesi tahsil harcı; ${GECERLI}.` },
      { ad: ICRA_ADLARI.tahsilSonra, tur: "yuzde", ipucu: `Yüzde olarak yazın: %9,10 = 9,1. Haciz sonrası tahsil harcı; ${GECERLI}.` },
      { ad: ICRA_ADLARI.tahsilSatis, tur: "yuzde", ipucu: `Yüzde olarak yazın: %11,38 = 11,38. Satış sonrası tahsil harcı; ${GECERLI}.` },
      { ad: ICRA_ADLARI.cezaevi, tur: "yuzde", ipucu: "Yüzde olarak yazın: %2 = 2. YALNIZ BİLGİ İÇİN, boş bırakılabilir: alacaklıdan kesilir, borçluya yüklenmez (2548 s. Kanun m. 1); borç hesabına eklenmez." },
      { ad: ICRA_ADLARI.basvurma, tur: "tl", ipucu: `TL. İcra takibi başvurma harcı; ${GECERLI}. 2026: 732,00.` },
      { ad: ICRA_ADLARI.pesin, tur: "yuzde", ipucu: "Yüzde olarak yazın: binde 5 = 0,5 (5 DEĞİL). Takip miktarı üzerinden alınır, tahsil harcından mahsup edilir." },
    ],
  },
];
