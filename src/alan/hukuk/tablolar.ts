import { hataKoduMu, hataMetni, type HataKodu } from "../../cekirdek/hata";
import { vergiSatirAdi, yillikVergiTablosu } from "./vergiTarifeYili";
import { TARIFE_IKI_BICIMLI, tarifeSatiriCoz } from "./tarifeSatiri";
import { bilirkisiDonemi } from "./bilirkisiTarife";
import { kayitAnahtari, type KayitNo } from "../../cekirdek/kayit";
import { kurusOku, liraMetni, type Kurus } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import { TUR } from "../../sema/tur";
import type { Adim } from "../../veri/plan";
import { damga, reddet, trTarih, type KomutSonuc } from "../ortak";
import { HESAP_TABLOLARI } from "../hesap/usul/tablolar";
import { damgala, metin, refOf, yazAdimi, type Baglam, type DosyaDeposu } from "../dosya/depo";

import { ucretDonemi } from "./ucretDonemi";
import { kidemDonemi } from "./kidemTavani";

export type TabloTuru = "oran" | "parametre";
export type DegerTuru = "tl" | "yuzde";

export interface TabloTanimi {
  ad: string;
  baslik: string;
  tur: TabloTuru;
  /** For a parameter table: the value names and what each holds. */
  degerler?: readonly { ad: string; tur: DegerTuru; /** One line under the field when it is typed: the unit and the source. */ ipucu?: string }[];
  salt?: boolean;
  /** A date table whose value is a plain index number (TÜFE, Yİ-ÜFE), not a percent: shown with two decimals. */
  birim?: "endeks";
}

/** The office's reference tables. They ship empty: no figure is ever computed from a sample value (K-313). */
export const RESMI_TABLOLAR: readonly TabloTanimi[] = [
  { ad: "yasal-faiz", baslik: "Yasal faiz", tur: "oran" },
  { ad: "ticari-avans", baslik: "Ticari avans faizi", tur: "oran" },
  { ad: "ttk-1530", baslik: "TTK 1530 faizi", tur: "oran" },
  { ad: "tufe", baslik: "TÜFE (2003=100)", tur: "oran", birim: "endeks" },
  { ad: "yi-ufe", baslik: "Yİ-ÜFE (2003=100)", tur: "oran", birim: "endeks" },
  { ad: "aaut", baslik: "AAÜT", tur: "parametre", degerler: [{ ad: "Maktu asgari ücret", tur: "tl" }, { ad: "Nispi oran", tur: "yuzde" }] }, // katman: baslik-degil
  { ad: "arabuluculuk", baslik: "Arabuluculuk ücret tarifesi", tur: "parametre", degerler: [{ ad: "Asgari ücret", tur: "tl" }, { ad: "Nispi oran", tur: "yuzde" }] },
  { ad: "bilirkisi", baslik: "Bilirkişi ücreti", tur: "parametre", degerler: [{ ad: "Taban ücret", tur: "tl" }, { ad: "Saat ücreti", tur: "tl" }] },
  { ad: "gecikme-zammi", baslik: "Gecikme zammı", tur: "parametre", degerler: [{ ad: "6183 aylık oran", tur: "yuzde" }, { ad: "VUK aylık oran", tur: "yuzde" }, { ad: "5510 aylık oran", tur: "yuzde" }] },
  { ad: "kidem-tavani", baslik: "Kıdem tazminatı tavanı", tur: "parametre", degerler: [{ ad: "Kıdem tazminatı tavanı", tur: "tl" }] },
  { ad: "asgari-ucret", baslik: "Asgari ücret", tur: "parametre", degerler: [{ ad: "Brüt asgari ücret", tur: "tl" }] },
  {
    ad: "gelir-vergisi",
    baslik: "Gelir vergisi tarifesi (ücret)",
    tur: "parametre",
    degerler: [
      { ad: "1. dilim üst sınırı", tur: "tl" },
      { ad: "2. dilim üst sınırı", tur: "tl" },
      { ad: "3. dilim üst sınırı", tur: "tl" },
      { ad: "4. dilim üst sınırı", tur: "tl" },
      { ad: "1. dilim oranı", tur: "yuzde" },
      { ad: "2. dilim oranı", tur: "yuzde" },
      { ad: "3. dilim oranı", tur: "yuzde" },
      { ad: "4. dilim oranı", tur: "yuzde" },
      { ad: "5. dilim oranı", tur: "yuzde" },
    ],
  },
  {
    ad: "gelir-vergisi-ucret-disi",
    baslik: "Gelir vergisi tarifesi (ücret dışı)",
    tur: "parametre",
    degerler: [
      { ad: "1. dilim üst sınırı", tur: "tl" },
      { ad: "2. dilim üst sınırı", tur: "tl" },
      { ad: "3. dilim üst sınırı", tur: "tl" },
      { ad: "4. dilim üst sınırı", tur: "tl" },
      { ad: "1. dilim oranı", tur: "yuzde" },
      { ad: "2. dilim oranı", tur: "yuzde" },
      { ad: "3. dilim oranı", tur: "yuzde" },
      { ad: "4. dilim oranı", tur: "yuzde" },
      { ad: "5. dilim oranı", tur: "yuzde" },
    ],
  },
  {
    ad: "kdv-oranlari",
    baslik: "KDV oranları",
    tur: "parametre",
    degerler: [
      { ad: "Genel KDV oranı", tur: "yuzde" },
      { ad: "1. indirimli KDV oranı", tur: "yuzde" },
      { ad: "2. indirimli KDV oranı", tur: "yuzde" },
    ],
  },
  { ad: "stopaj-oranlari", baslik: "Stopaj oranları", tur: "parametre", degerler: [{ ad: "Serbest meslek stopaj oranı", tur: "yuzde" }] },
  {
    ad: "sgk-parametreleri",
    baslik: "SGK ve damga oranları",
    tur: "parametre",
    degerler: [
      { ad: "İşçi SGK payı", tur: "yuzde" },
      { ad: "İşsizlik sigortası işçi payı", tur: "yuzde" },
      { ad: "Damga vergisi oranı", tur: "yuzde" },
      { ad: "SGK aylık prim tavanı", tur: "tl" },
    ],
  },
  { ad: "tufe-ortalama", baslik: "TÜFE on iki aylık ortalama değişimi", tur: "oran" },
  { ad: "tufe-yillik", baslik: "TÜFE yıllık değişim", tur: "oran" },
  { ad: "ufe-yillik", baslik: "Yİ-ÜFE yıllık değişim", tur: "oran" },
  { ad: "kamu-mevduat-faizi", baslik: "Kamu bankaları bir yıllık mevduat faizi", tur: "oran" },
  {
    ad: "veraset-tarifesi",
    baslik: "Veraset ve intikal vergisi tarifesi",
    tur: "parametre",
    degerler: [
      { ad: "Miras 1. dilim üst sınırı", tur: "tl" },
      { ad: "Miras 2. dilim üst sınırı", tur: "tl" },
      { ad: "Miras 3. dilim üst sınırı", tur: "tl" },
      { ad: "Miras 4. dilim üst sınırı", tur: "tl" },
      { ad: "Miras 1. dilim oranı", tur: "yuzde" },
      { ad: "Miras 2. dilim oranı", tur: "yuzde" },
      { ad: "Miras 3. dilim oranı", tur: "yuzde" },
      { ad: "Miras 4. dilim oranı", tur: "yuzde" },
      { ad: "Miras 5. dilim oranı", tur: "yuzde" },
      { ad: "Bağış 1. dilim üst sınırı", tur: "tl" },
      { ad: "Bağış 2. dilim üst sınırı", tur: "tl" },
      { ad: "Bağış 3. dilim üst sınırı", tur: "tl" },
      { ad: "Bağış 4. dilim üst sınırı", tur: "tl" },
      { ad: "Bağış 1. dilim oranı", tur: "yuzde" },
      { ad: "Bağış 2. dilim oranı", tur: "yuzde" },
      { ad: "Bağış 3. dilim oranı", tur: "yuzde" },
      { ad: "Bağış 4. dilim oranı", tur: "yuzde" },
      { ad: "Bağış 5. dilim oranı", tur: "yuzde" },
      { ad: "Eş ve altsoy miras istisnası", tur: "tl" },
      { ad: "Altsoy yoksa eşin miras istisnası", tur: "tl" },
      { ad: "İvazsız intikal istisnası", tur: "tl" },
    ],
  },
  { ad: "tapu-harci", baslik: "Tapu harcı oranları", tur: "parametre", degerler: [{ ad: "Alıcı harç oranı", tur: "yuzde" }, { ad: "Satıcı harç oranı", tur: "yuzde" }] },
  { ad: "deger-artis-istisna", baslik: "Değer artışı kazancı istisnası", tur: "parametre", degerler: [{ ad: "Yıllık istisna tutarı", tur: "tl" }] },
  {
    ad: "trafik-sigorta-limitleri",
    baslik: "Trafik sigortası limitleri",
    tur: "parametre",
    degerler: [
      { ad: "Araç başına maddi hasar limiti", tur: "tl" },
      { ad: "Kaza başına maddi hasar limiti", tur: "tl" },
      { ad: "Kişi başına sakatlanma ve ölüm limiti", tur: "tl" },
      { ad: "Kaza başına sakatlanma ve ölüm limiti", tur: "tl" },
    ],
  },
  {
    ad: "sermaye-giderleri",
    baslik: "Sermaye artırımı giderleri",
    tur: "parametre",
    degerler: [
      { ad: "Damga vergisi oranı", tur: "yuzde" },
      { ad: "Rekabet Kurumu payı oranı", tur: "yuzde" },
      { ad: "Ticaret sicili harcı", tur: "tl" },
      { ad: "Tescil ve ilan gideri", tur: "tl" },
      { ad: "Noter ve diğer giderler", tur: "tl" },
    ],
  },
  { ad: "sinai-mulkiyet-ucretleri", baslik: "Marka yenileme ücretleri", tur: "parametre", degerler: [{ ad: "Marka yenileme ücreti", tur: "tl" }, { ad: "Geç yenileme ek ücreti", tur: "tl" }] },
  { ad: "adli-tatil", baslik: "Adli tatil", tur: "oran", salt: true },
  { ad: "resmi-tatil", baslik: "Resmî tatil", tur: "oran", salt: true },
  ...HESAP_TABLOLARI,
];

export interface ResmiSatir {
  a: string;
  b: number | string;
}
export interface ResmiTablo {
  tanim: TabloTanimi;
  satirlar: ResmiSatir[];
  elle: { kim: string; z: string } | null;
  gecmis: { z: string; kim: string; ne: string }[];
  /** The AYARLAR value is there and has the stored shape. */
  kayitli: boolean;
  /** A value is there but cannot be read: an inbox item, never a crash. */
  bozuk: boolean;
}

const anahtar = (ad: string): string => `resmiTablo.${ad}`;
const tanimBul = (ad: string): TabloTanimi | undefined => RESMI_TABLOLAR.find((t) => t.ad === ad);

function ayarSatiri(depo: DosyaDeposu, ad: string) {
  return depo.baglantiTablolari?.ayar?.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === kayitAnahtari(anahtar(ad)));
}

function coz(ham: string): { ok: true; deger: Omit<ResmiTablo, "tanim" | "kayitli" | "bozuk"> } | { ok: false } {
  let j: unknown;
  try {
    j = JSON.parse(ham);
  } catch {
    return { ok: false };
  }
  if (!j || typeof j !== "object") return { ok: false };
  const o = j as { v?: unknown; satirlar?: unknown; elle?: unknown; gecmis?: unknown };
  if (o.v !== 1 || !Array.isArray(o.satirlar) || !Array.isArray(o.gecmis)) return { ok: false };
  const satirlar: ResmiSatir[] = [];
  for (const s of o.satirlar as { a?: unknown; b?: unknown }[]) {
    if (typeof s?.a !== "string" || !(typeof s.b === "number" || typeof s.b === "string")) return { ok: false };
    satirlar.push({ a: s.a, b: s.b });
  }
  const gecmis: ResmiTablo["gecmis"] = [];
  for (const g of o.gecmis as { z?: unknown; kim?: unknown; ne?: unknown }[]) {
    if (typeof g?.z !== "string" || typeof g.kim !== "string" || typeof g.ne !== "string") return { ok: false };
    gecmis.push({ z: g.z, kim: g.kim, ne: g.ne });
  }
  const e = o.elle as { kim?: unknown; z?: unknown } | null;
  const elle = e && typeof e.kim === "string" && typeof e.z === "string" ? { kim: e.kim, z: e.z } : null;
  if (o.elle !== null && o.elle !== undefined && !elle) return { ok: false };
  return { ok: true, deger: { satirlar, elle, gecmis } };
}

/** A table as the office keeps it; no stored value, or a broken one, is an empty table (never default rows). */
export function resmiTablo(depo: DosyaDeposu, ad: string): ResmiTablo | null {
  const tanim = tanimBul(ad);
  if (!tanim) return null;
  const k = ayarSatiri(depo, ad);
  const ham = k ? metin(k, "deger").trim() : "";
  const bos = { satirlar: [], elle: null, gecmis: [] };
  if (!ham) return { tanim, ...bos, kayitli: false, bozuk: false };
  const c = coz(ham);
  if (!c.ok) return { tanim, ...bos, kayitli: false, bozuk: true };
  const satirlar = tanim.tur === "oran" ? [...c.deger.satirlar].sort((x, y) => x.a.localeCompare(y.a)) : c.deger.satirlar;
  return { tanim, ...c.deger, satirlar, kayitli: true, bozuk: false };
}

/** The value of a dated table on a day (contract C-3.5): the stored number, the period it stands for, where it came from. */
export interface TabloDegeri {
  /** The stored number as it is: kuruş for money, yüzde binde for a rate, index × 1000 for an index. */
  deger: number;
  donem: { bas: string; bit?: string };
  kaynak: string;
  /** The day is after the last approved period: the value is the last row's, to be shown with a notice. */
  sonrasi: boolean;
}

const yillikBicim = (anahtar: string): boolean => /^\d{4} · /.test(anahtar);
const gunSonu = (iso: string, fark: number): string => new Date(Date.parse(`${iso}T00:00:00Z`) + fark * 86_400_000).toISOString().slice(0, 10);
const aySonu = (iso: string): string => new Date(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0)).toISOString().slice(0, 10);

/** The source of a row: the "kaynak" of the approval line that wrote it, else the table's own title. */
function satirKaynagi(r: ResmiTablo, s: ResmiSatir): string {
  const goster = satirGoster(r.tanim, s);
  for (const h of r.gecmis) {
    const m = /· kaynak (.+?) · onaylayan/.exec(h.ne);
    if (m && h.ne.includes(goster)) return m[1] ?? r.tanim.baslik;
  }
  return r.tanim.baslik;
}

/** The start of a period that has no start: an undated row (a single value) holds for every day before the first dated or yearly row of that name. */
export const SINIRSIZ_BAS = "0001-01-01";

/** What the table says for a day, with the reason it says nothing: `yok` (no row, a table that cannot answer) or `cakisma` (two rows hold the day). */
export type TabloAyrinti = { durum: "yok" } | { durum: "cakisma" } | { durum: "var"; deger: TabloDegeri; /** The name of the row that answered (its key). */ anahtar: string };
const YOK: TabloAyrinti = { durum: "yok" };

/**
 * `tabloDegeri` with the reason and the row's key: the one place a calculator's table reading is decided (contract C-tablo).
 * Four kinds of rows are dated: a rate or index row named by its day, a row named by its period (`<start> – <end>`, the
 * severance ceiling and the minimum wage), a yearly tariff row (`<year> · <value name>`, asked with `alan`), and an
 * expert-fee row (`<category> | <period> | <source>`, asked with `alan` = the category). A table of single values
 * (`<value name>`, asked with `alan`, or the table's only value) answers every day: it is the undated row.
 */
export function tabloDegeriAyrinti(depo: DosyaDeposu, ad: string, tarih: string, alan?: string): TabloAyrinti {
  const gun = tarihOku(tarih.trim());
  if (!gun.ok) return YOK;
  const t = gun.deger;
  const r = resmiTablo(depo, ad);
  if (!r || r.bozuk) return YOK;
  const sayi = (s: ResmiSatir): number | null => (typeof s.b === "number" ? s.b : null);
  const sonuc = (s: ResmiSatir, bas: string, bit: string | undefined, sonrasi: boolean): TabloAyrinti => {
    const deger = sayi(s);
    return deger === null ? YOK : { durum: "var", deger: { deger, donem: { bas, ...(bit ? { bit } : {}) }, kaynak: satirKaynagi(r, s), sonrasi }, anahtar: s.a };
  };
  /** Rows with their periods: one row holding the day wins; two give nothing; after the last end the last row is `sonrasi`. */
  const donemli = (satirlar: { s: ResmiSatir; bas: string; bit: string }[], darKazanir = false): TabloAyrinti => {
    if (satirlar.length === 0) return YOK;
    let uyan = satirlar.filter((x) => x.bas <= t && t <= x.bit);
    if (uyan.length > 1 && darKazanir) {
      // a table with two row forms (yearly and dated): the dated row inside a year wins over the year's row, if exactly one is the narrowest
      const dar = (x: { bas: string; bit: string }): number => Date.parse(x.bit) - Date.parse(x.bas);
      const en = Math.min(...uyan.map(dar));
      const darlar = uyan.filter((x) => dar(x) === en);
      if (darlar.length === 1) uyan = darlar;
    }
    if (uyan.length > 1) return { durum: "cakisma" };
    const bir = uyan[0];
    if (bir) return sonuc(bir.s, bir.bas, bir.bit, false);
    const son = [...satirlar].sort((x, y) => (x.bit < y.bit ? 1 : -1))[0];
    return son && t > son.bit ? sonuc(son.s, son.bas, son.bit, true) : YOK;
  };
  /** The undated row: the value named `alan` (or the table's only value name). */
  const tek = (): TabloAyrinti => {
    const adi = alan ?? (r.tanim.degerler?.length === 1 ? r.tanim.degerler[0]?.ad : undefined);
    const s = adi === undefined ? undefined : r.satirlar.find((x) => x.a === adi);
    return s ? sonuc(s, SINIRSIZ_BAS, undefined, false) : YOK;
  };

  if (r.tanim.tur === "oran") {
    const gunlu = r.satirlar.flatMap((s) => (tarihOku(s.a).ok ? [{ s, a: s.a }] : [])).sort((x, y) => x.a.localeCompare(y.a));
    if (r.tanim.birim === "endeks") return donemli(gunlu.map((x) => ({ s: x.s, bas: x.a, bit: aySonu(x.a) })));
    const i = gunlu.filter((x) => x.a <= t).length - 1; // the rows are sorted, so the last one not after the day
    const bu = gunlu[i];
    if (!bu) return YOK;
    const sonraki = gunlu[i + 1];
    return sonuc(bu.s, bu.a, sonraki ? gunSonu(sonraki.a, -1) : undefined, false);
  }

  if (r.tanim.ad === "bilirkisi") {
    if (!alan) return YOK;
    if (r.tanim.degerler?.some((v) => v.ad === alan)) return tek();
    return donemli(r.satirlar.flatMap((s) => { const d = bilirkisiDonemi(s.a); return d && d.tur === alan ? [{ s, bas: d.bas, bit: d.son }] : []; }));
  }
  const donemliSatirlar = r.satirlar.flatMap((s) => { const d = r.tanim.ad === "kidem-tavani" ? kidemDonemi(s.a) : ucretDonemi(s.a); return d ? [{ s, bas: d.bas, bit: d.son }] : []; });
  if (donemliSatirlar.length > 0) return donemli(donemliSatirlar);
  if (yillikVergiTablosu(r.tanim.ad)) {
    if (!alan) return YOK;
    const ek = ` · ${alan}`;
    return donemli(r.satirlar.flatMap((s) => (/^\d{4}/.test(s.a) && s.a.slice(4) === ek ? [{ s, bas: `${s.a.slice(0, 4)}-01-01`, bit: `${s.a.slice(0, 4)}-12-31` }] : [])));
  }
  // a table of single values: the dated / yearly rows of the value, the undated row before the first of them (20-K-04)
  const adi = alan ?? (r.tanim.degerler?.length === 1 ? r.tanim.degerler[0]?.ad : undefined);
  const tarifeli = adi === undefined ? [] : r.satirlar.flatMap((s) => { const c = tarifeSatiriCoz(r.tanim.ad, s.a); return c && c.ad === adi ? [{ s, bas: c.bas, bit: c.bit }] : []; });
  if (tarifeli.length === 0) return tek();
  if (t < tarifeli.reduce((m, x) => (x.bas < m ? x.bas : m), tarifeli[0]?.bas ?? "")) return tek();
  return donemli(tarifeli, TARIFE_IKI_BICIMLI.includes(r.tanim.ad));
}

/**
 * The value of a table on a day (contract C-tablo, the ONLY way a calculator reads a table), or null where nothing may be
 * said (no table, no row for that day, two rows for it). A rate row holds until the next row; the last one has no end. An
 * index row is one month. After the last period the last row is given with `sonrasi: true`. Beside `resmiTablo`; it
 * changes no figure.
 */
export function tabloDegeri(depo: DosyaDeposu, ad: string, tarih: string, alan?: string): TabloDegeri | null {
  const a = tabloDegeriAyrinti(depo, ad, tarih, alan);
  return a.durum === "var" ? a.deger : null;
}

/** The rows of a rate table as a series (interest rates are read as a whole: each row holds until the next): `a` the ISO day, `b` yüzde binde. */
export function tabloOranSatirlari(depo: DosyaDeposu, ad: string): { a: string; b: number }[] {
  const r = resmiTablo(depo, ad);
  if (!r || r.bozuk || r.tanim.tur !== "oran") return [];
  return r.satirlar.flatMap((s) => {
    if (typeof s.b === "number") return [{ a: s.a, b: s.b }];
    const g = /^(\d+)(?:,(\d{1,3}))?$/.exec(String(s.b).trim());
    return g ? [{ a: s.a, b: Number(g[1]) * 1000 + Number((g[2] ?? "").padEnd(3, "0")) }] : [];
  });
}

/** The day the office marked the table current (ISO), or null. */
export function tabloGuncelGun(depo: DosyaDeposu, ad: string): string | null {
  const z = resmiTablo(depo, ad)?.elle?.z ?? "";
  const tr = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(z);
  if (tr) return `${tr[3]}-${tr[2]}-${tr[1]}`;
  return /^\d{4}-\d{2}-\d{2}/.test(z) ? z.slice(0, 10) : null;
}

/** A stored value is there but cannot be read. */
export const tabloBozukMu = (depo: DosyaDeposu, ad: string): boolean => resmiTablo(depo, ad)?.bozuk ?? false;

/** Does the table hold at least one row named by a period (`<start> – <end>`)? Then its undated row is not read. */
export const tabloDonemliMi = (depo: DosyaDeposu, ad: string): boolean => (resmiTablo(depo, ad)?.satirlar ?? []).some((s) => ucretDonemi(s.a) !== null);

export function aautKarsilastir(tutar: number | null, tablo: ResmiTablo | null): { tur: "yok" } | { tur: "alti" | "ustunde"; asgari: Kurus; tarih: string } {
  const maktu = tablo?.satirlar.find((s) => s.a === "Maktu asgari ücret");
  if (!tablo || tutar === null || typeof maktu?.b !== "number") return { tur: "yok" };
  const z = tablo.elle?.z ?? tablo.gecmis[0]?.z ?? "";
  const m = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(z);
  return { tur: tutar < maktu.b ? "alti" : "ustunde", asgari: maktu.b as Kurus, tarih: m ? `${m[3]}-${m[2]}-${m[1]}` : "" };
}

export function tabloListesi(depo: DosyaDeposu): { ad: string; baslik: string; tur: TabloTuru; salt: boolean; durum: "Değer yok" | "Kayıtlı"; son?: string }[] {
  return RESMI_TABLOLAR.map((t) => {
    if (t.salt) return { ad: t.ad, baslik: t.baslik, tur: t.tur, salt: true, durum: "Kayıtlı" as const };
    const r = resmiTablo(depo, t.ad);
    const son = r?.gecmis[0]?.z;
    return { ad: t.ad, baslik: t.baslik, tur: t.tur, salt: false, durum: r && r.satirlar.length > 0 ? ("Kayıtlı" as const) : ("Değer yok" as const), ...(son ? { son } : {}) };
  });
}

/** A rate typed as `36,5` or `24`: yüzde binde, more than zero, at most three decimals. */
function oranOku(g: string, ondalik = 3): number | null {
  const m = new RegExp(`^(\\d+)(?:[,.](\\d{1,${ondalik}}))?$`).exec(g.trim());
  if (!m) return null;
  const yb = Number(m[1]) * 1000 + Number((m[2] ?? "").padEnd(3, "0"));
  return yb > 0 ? yb : null;
}
function oranMetni(yb: number): string {
  const t = (yb / 1000).toFixed(3).replace(".", ",");
  return `%${yb % 10 === 0 ? t.slice(0, -1) : t}`;
}
/** An index number with two decimals: 3 150 100 → `3150,10`. */
export function endeksMetni(yb: number): string {
  return (yb / 1000).toFixed(2).replace(".", ",");
}
/** The value of a row of a date table as the page shows it: `%48,25`, or the index `3150,10`. */
const oranGoster = (t: TabloTanimi, yb: number): string => (t.birim === "endeks" ? endeksMetni(yb) : oranMetni(yb));
function degerMetni(tur: DegerTuru, b: number | string): string {
  if (typeof b !== "number") return String(b);
  return tur === "yuzde" ? oranMetni(b) : liraMetni(b as Kurus);
}

interface Girdi {
  a: string;
  b: string;
}

/** The key and the number of one typed row, checked against the table's kind. */
export function satirKontrol(t: TabloTanimi, g: Girdi): { a: string; b: number; goster: string } | KomutSonuc {
  if (!g.a.trim() || !g.b.trim()) return reddet("zorunlu_alan", [g.a.trim() ? "b" : "a"]);
  if (t.tur === "oran") {
    const d = tarihOku(g.a.trim());
    if (!d.ok) return reddet("gecersiz_tarih", ["a"]);
    const yb = oranOku(g.b, t.birim === "endeks" ? 2 : 3);
    if (yb === null) return reddet("oran_gecersiz", ["b"]);
    return { a: d.deger, b: yb, goster: `${trTarih(d.deger)} · ${oranGoster(t, yb)}` };
  }
  const donem = (t.ad === "asgari-ucret" || t.ad === "kidem-tavani") && ucretDonemi(g.a.trim());
  const uzman = t.ad === "bilirkisi" && bilirkisiDonemi(g.a.trim());
  const v = donem || uzman ? { ad: g.a.trim(), tur: "tl" } : t.degerler?.find((x) => x.ad === vergiSatirAdi(t.ad, g.a.trim()));
  if (!v) return reddet("deger_adi_yok", ["a"]);
  if (v.tur === "yuzde") {
    const yb = oranOku(g.b);
    if (yb === null) return reddet("oran_gecersiz", ["b"]);
    return { a: g.a.trim(), b: yb, goster: `${g.a.trim()} · ${oranMetni(yb)}` };
  }
  const k = kurusOku(g.b.trim());
  if (!k.ok || k.deger <= 0) return reddet("tutar_gecersiz", ["b"]);
  return { a: g.a.trim(), b: k.deger, goster: `${g.a.trim()} · ${degerMetni("tl", k.deger)}` };
}
const hata = (x: ReturnType<typeof satirKontrol>): x is KomutSonuc => "durum" in x;

/** A stored figure as the Resmî tablolar page shows it (`%0,948`, `335,20 ₺`, `3150,10`); used by the bulk import preview. */
export function satirGoster(t: TabloTanimi, s: ResmiSatir): string {
  return t.tur === "oran" ? oranGoster(t, Number(s.b)) : degerMetni(t.degerler?.find((v) => v.ad === vergiSatirAdi(t.ad, s.a))?.tur ?? "tl", s.b);
}

function yaz(ctx: Baglam, komutId: string, ad: string, t: TabloTanimi, yeni: { satirlar: ResmiSatir[]; elle: ResmiTablo["elle"]; gecmis: ResmiTablo["gecmis"] }, etkinlik: string): KomutSonuc {
  const ayar = ctx.depo.baglantiTablolari?.ayar;
  if (!ayar) return reddet("sekme_yok", undefined, { sekme: TUR.ayar });
  const json = JSON.stringify({ v: 1, satirlar: yeni.satirlar, elle: yeni.elle, gecmis: yeni.gecmis });
  const k = ayarSatiri(ctx.depo, t.ad);
  const adimlar: Adim[] = k
    ? [yazAdimi(ayar, k, { deger: json }) ?? { tur: "yaz", ref: refOf(ayar, k.kayitNo), hucreler: [] }]
    : [{ tur: "ekle", sekme: { dosya: ayar.dosya, sekmeId: ayar.sekmeId }, kayitNo: anahtar(t.ad) as KayitNo, degerler: { anahtar: anahtar(t.ad), deger: json } }];
  return { durum: "plan", plan: { komutId, ad, kim: ctx.kim, at: ctx.simdi.toISOString(), adimlar: damgala(adimlar, [ayar], ctx), kirli: [] }, uyarilar: [], etkinlik };
}

const simdiMetni = (ctx: Baglam): string => damga(ctx.simdi, "").split(" · ")[0] ?? "";

function tabloAl(ctx: Baglam, ad: string): { t: TabloTanimi; r: ResmiTablo } | KomutSonuc {
  const t = tanimBul(ad);
  if (!t) return reddet("tablo_yok");
  if (t.salt) return reddet("tablo_salt_okunur");
  const r = resmiTablo(ctx.depo, ad);
  return r ? { t, r } : reddet("tablo_yok");
}
const hataT = (x: ReturnType<typeof tabloAl>): x is KomutSonuc => "durum" in x;

/** The line of the history for a value that came from an official service and was approved by a person. */
const kaynakli = (ctx: Baglam, ne: string, kaynak: string | undefined): string => (kaynak ? `${ne} · kaynak ${kaynak} · onaylayan ${ctx.kim}` : ne);

/** What stops a new row from joining the rows already stored (an overlapping period, a repeated key); null when it may join. */
function ekleCakismasi(t: TabloTanimi, mevcut: readonly ResmiSatir[], a: string): KomutSonuc | null {
  const x = { t, r: { satirlar: mevcut } };
  const s = { a };
  const uzman = x.t.ad === "bilirkisi" && bilirkisiDonemi(s.a);
  if (uzman && x.r.satirlar.some(r => { const d = bilirkisiDonemi(r.a); return d && d.tur === uzman.tur && d.bas <= uzman.son && uzman.bas <= d.son; })) return reddet("satir_var");
  const d = x.t.ad === "asgari-ucret" && ucretDonemi(s.a);
  if (d && x.r.satirlar.some(r => { const k = ucretDonemi(r.a); return k && k.bas <= d.son && d.bas <= k.son; })) return reddet("satir_var");
  if (x.t.ad === "kidem-tavani") {
    // the severance ceiling is dated: a new row needs its period, and no period may overlap one already stored (the old undated row counts as its half-year)
    const kd = ucretDonemi(s.a);
    if (!kd) return reddet("gecersiz_tarih", ["a"]);
    if (x.r.satirlar.some(r => { const k = kidemDonemi(r.a); return k && k.bas <= kd.son && kd.bas <= k.son; })) return reddet("satir_var");
  }
  const c = tarifeSatiriCoz(t.ad, a);
  const ikiBicim = TARIFE_IKI_BICIMLI.includes(t.ad);
  // a table with two row forms: a dated row inside a year narrows that year's row, so only the same exact period, or two dated rows that overlap, collide
  const carpisir = (k: { bas: string; bit: string }, ayniBicim: boolean): boolean => (k.bas <= c!.bit && c!.bas <= k.bit) && (!ikiBicim || (k.bas === c!.bas && k.bit === c!.bit) || (ayniBicim && !yillikBicim(a)));
  if (c && mevcut.some((r) => { const k = tarifeSatiriCoz(t.ad, r.a); return k && k.ad === c.ad && carpisir(k, yillikBicim(r.a) === yillikBicim(a)); })) return reddet("satir_var");
  if (x.r.satirlar.some((r) => r.a === s.a)) return reddet("satir_var");
  return null;
}

/**
 * The notice a lawyer reads after one saved figure: the table and the figure ("Ticari avans faizi kaydedildi · 01.01.2027 tarihinden
 * itibaren %48,25"). A table of dated rates says the day; any other says the name of the figure. Never "satır".
 */
function bildirim(t: TabloTanimi, fiil: string, g: { a: string; b: string }): string {
  const s = satirKontrol(t, g);
  if (hata(s)) return `${t.baslik} ${fiil}`;
  if (t.tur !== "oran") return `${t.baslik} ${fiil} · ${s.goster}`;
  const [gun, deger] = s.goster.split(" · ");
  return `${t.baslik} ${fiil} · ${gun} tarihinden itibaren ${deger}`;
}

/** A table as a series of commands changes it: the rows and the history, in memory, before they are written. */
interface TabloDurumu {
  satirlar: ResmiSatir[];
  gecmis: ResmiTablo["gecmis"];
}

/** Adds one row to a table in memory (the checks of `resmiTabloSatirEkle`); the refusal when it cannot join. */
function ekleUygula(ctx: Baglam, t: TabloTanimi, r: TabloDurumu & { bozuk: boolean }, g: { a: string; b: string; kaynak?: string }): TabloDurumu | KomutSonuc {
  const s = satirKontrol(t, g);
  if (hata(s)) return s;
  if (r.bozuk && g.kaynak) return reddet("okuma_uyusmaz");
  const cakisma = ekleCakismasi(t, r.satirlar, s.a);
  if (cakisma) return cakisma;
  const satirlar = [...r.satirlar, { a: s.a, b: s.b }];
  if (t.tur === "oran") satirlar.sort((p, q) => p.a.localeCompare(q.a));
  return { satirlar, gecmis: [{ z: simdiMetni(ctx), kim: ctx.kim, ne: kaynakli(ctx, `Eklendi: ${s.goster}`, g.kaynak) }, ...r.gecmis] };
}

export function resmiTabloSatirEkle(ctx: Baglam, g: { komutId: string; tablo: string; a: string; b: string; kaynak?: string }): KomutSonuc {
  const x = tabloAl(ctx, g.tablo);
  if (hataT(x)) return x;
  const yeni = ekleUygula(ctx, x.t, x.r, g);
  if ("durum" in yeni) return yeni;
  return yaz(ctx, g.komutId, "Resmî tabloya değer eklendi", x.t, { satirlar: yeni.satirlar, elle: x.r.elle, gecmis: yeni.gecmis }, bildirim(x.t, "kaydedildi", g));
}

/** Corrects one row of a table in memory (the checks of `resmiTabloSatirDuzelt`). */
function duzeltUygula(ctx: Baglam, t: TabloTanimi, r: TabloDurumu, g: { eskiA: string; a: string; b: string; kaynak?: string; beklenenB?: string }): TabloDurumu | KomutSonuc {
  const s = satirKontrol(t, g);
  if (hata(s)) return s;
  const eski = r.satirlar.find((q) => q.a === g.eskiA);
  if (!eski) return reddet("satir_yok");
  if (g.beklenenB !== undefined) {
    const beklenen = satirKontrol(t, { a: g.eskiA, b: g.beklenenB });
    if (hata(beklenen) || beklenen.b !== eski.b) return reddet("cakisma");
  }
  const uzman = t.ad === "bilirkisi" && bilirkisiDonemi(s.a);
  if (uzman && r.satirlar.some(q => { const d = bilirkisiDonemi(q.a); return q !== eski && d && d.tur === uzman.tur && d.bas <= uzman.son && uzman.bas <= d.son; })) return reddet("satir_var");
  if (t.ad === "kidem-tavani") {
    // a row is only ever corrected to a dated row; the old undated row may be dated by correcting it, keeping its start
    const d = ucretDonemi(s.a);
    const o = kidemDonemi(g.eskiA);
    if (!d || !o || d.bas !== o.bas) return reddet("gecersiz_tarih");
    if (r.satirlar.some(q => { const k = kidemDonemi(q.a); return q !== eski && k && k.bas <= d.son && d.bas <= k.son; })) return reddet("satir_var");
  }
  if (t.ad === "asgari-ucret" && g.eskiA !== s.a && (ucretDonemi(g.eskiA) || ucretDonemi(s.a))) {
    const d = ucretDonemi(s.a);
    if (!d || d.bas !== ucretDonemi(g.eskiA)?.bas || !g.beklenenB) return reddet("gecersiz_tarih");
    if (r.satirlar.some(q => { const k = ucretDonemi(q.a); return q !== eski && k && k.bas <= d.son && d.bas <= k.son; })) return reddet("satir_var");
  }
  if (s.a !== g.eskiA && r.satirlar.some((q) => q.a === s.a)) return reddet("satir_var");
  if (s.a === eski.a && s.b === eski.b) return reddet("degisiklik_yok");
  const eskiGoster = t.tur === "oran" ? `${trTarih(eski.a)} · ${oranGoster(t, Number(eski.b))}` : `${eski.a} · ${degerMetni(t.degerler?.find((v) => v.ad === vergiSatirAdi(t.ad, eski.a))?.tur ?? "tl", eski.b)}`;
  const satirlar = r.satirlar.map((q) => (q.a === g.eskiA ? { a: s.a, b: s.b } : q));
  if (t.tur === "oran") satirlar.sort((p, q) => p.a.localeCompare(q.a));
  return { satirlar, gecmis: [{ z: simdiMetni(ctx), kim: ctx.kim, ne: kaynakli(ctx, `Düzeltildi: ${eskiGoster} → ${s.goster}`, g.kaynak) }, ...r.gecmis] };
}

export function resmiTabloSatirDuzelt(ctx: Baglam, g: { komutId: string; tablo: string; eskiA: string; a: string; b: string; kaynak?: string; beklenenB?: string }): KomutSonuc {
  const x = tabloAl(ctx, g.tablo);
  if (hataT(x)) return x;
  const yeni = duzeltUygula(ctx, x.t, x.r, g);
  if ("durum" in yeni) return yeni;
  return yaz(ctx, g.komutId, "Resmî tablo değeri düzeltildi", x.t, { satirlar: yeni.satirlar, elle: x.r.elle, gecmis: yeni.gecmis }, bildirim(x.t, "düzeltildi", g));
}

export function resmiTabloGuncelIsaretle(ctx: Baglam, g: { komutId: string; tablo: string }): KomutSonuc {
  const x = tabloAl(ctx, g.tablo);
  if (hataT(x)) return x;
  if (x.r.satirlar.length === 0) return reddet("tablo_bos");
  const z = simdiMetni(ctx);
  return yaz(ctx, g.komutId, "Resmî tablo güncel işaretlendi", x.t, { satirlar: x.r.satirlar, elle: { kim: ctx.kim, z }, gecmis: [{ z, kim: ctx.kim, ne: "Elle güncel olarak işaretlendi" }, ...x.r.gecmis] }, `Resmî tablo güncel işaretlendi · ${x.t.baslik}`);
}


/** The newest dated period of a period table (`asgari-ucret`, `kidem-tavani`), by its start; null when the table holds none. */
export function tabloSonDonemi(depo: DosyaDeposu, ad: string): { bas: string; son: string } | null {
  const r = resmiTablo(depo, ad);
  if (!r || r.bozuk) return null;
  const donemler = r.satirlar.flatMap((s) => { const d = ad === "kidem-tavani" ? kidemDonemi(s.a) : ucretDonemi(s.a); return d ? [d] : []; });
  return donemler.sort((x, y) => (x.bas < y.bas ? 1 : -1))[0] ?? null;
}

// ---------------------------------------------------------------- bulk rows (20-K-10)

/**
 * Per mille to per cent, exactly, as text: `68,31` ‰ → `6,831` %. The decimal point moves one place; nothing is rounded, so a
 * value that would need more than three decimals as a per cent (more than two as a per mille) gives null.
 */
export function bindeYuzde(binde: string): string | null {
  const m = /^(\d+)(?:[,.](\d{1,2}))?$/.exec(binde.trim());
  if (!m) return null;
  const tam = m[1] ?? "0";
  const kesir = m[2] ?? "";
  const yuzdeTam = tam.length > 1 ? tam.slice(0, -1) : "0";
  const yuzdeKesir = `${tam.slice(-1)}${kesir}`.replace(/0+$/, "");
  return yuzdeKesir ? `${yuzdeTam.replace(/^0+(?=\d)/, "")},${yuzdeKesir}` : yuzdeTam.replace(/^0+(?=\d)/, "");
}

/** Per cent to per mille, exactly (`6,831` % → `68,31` ‰); null when it needs more than two decimals. */
export function yuzdeBinde(yuzde: string): string | null {
  const m = /^(\d+)(?:[,.](\d{1,3}))?$/.exec(yuzde.trim());
  if (!m) return null;
  const kesir = (m[2] ?? "").padEnd(3, "0");
  const tam = `${m[1]}${kesir.slice(0, 1)}`.replace(/^0+(?=\d)/, "");
  const kalan = kesir.slice(1).replace(/0+$/, "");
  return kalan ? `${tam},${kalan}` : tam;
}

/** Pasted rows: one per line, the row's name and its figure separated by a tab or `;` (else by the last space). */
export function topluSatirlariOku(metin: string): { a: string; b: string }[] {
  return metin.split(/\r?\n/).flatMap((satir) => {
    const t = satir.trim();
    if (!t) return [];
    const ayrac = t.includes("\t") ? "\t" : t.includes(";") ? ";" : null;
    if (ayrac) {
      const i = t.lastIndexOf(ayrac);
      return [{ a: t.slice(0, i).trim(), b: t.slice(i + 1).trim() }];
    }
    const i = t.lastIndexOf(" ");
    return i < 0 ? [{ a: t, b: "" }] : [{ a: t.slice(0, i).trim(), b: t.slice(i + 1).trim() }];
  });
}

/**
 * Many rows of one table in ONE command: every row is checked as a single row would be, against the stored rows and against
 * the rows before it in the paste; if one is wrong NOTHING is written and the answer names that row (`p.satir`). Each row gets its
 * own history line. `birim: "binde"` reads the figures of rate rows as per mille (`68,31` → %6,831, exactly).
 */
export function resmiTabloTopluYaz(ctx: Baglam, g: { komutId: string; tablo: string; satirlar: readonly { a: string; b: string }[]; birim?: "yuzde" | "binde"; kaynak?: string }): KomutSonuc {
  const x = tabloAl(ctx, g.tablo);
  if (hataT(x)) return x;
  if (g.satirlar.length === 0) return reddet("zorunlu_alan", ["satirlar"]);
  if (x.r.bozuk && g.kaynak) return reddet("okuma_uyusmaz");
  let satirlar: ResmiSatir[] = [...x.r.satirlar];
  const yeniGecmis: ResmiTablo["gecmis"] = [];
  for (const [i, ham] of g.satirlar.entries()) {
    const yuzdeMi = x.t.tur === "oran" || x.t.degerler?.find((v) => v.ad === vergiSatirAdi(x.t.ad, ham.a.trim()))?.tur === "yuzde";
    let b = ham.b;
    if (g.birim === "binde" && yuzdeMi) {
      const d = bindeYuzde(b);
      if (d === null) return reddet("oran_gecersiz", ["b"], { satir: String(i + 1), anahtar: ham.a });
      b = d;
    }
    const s = satirKontrol(x.t, { a: ham.a, b });
    if (hata(s)) return { ...s, ...(s.durum === "reddedildi" ? { p: { ...(s.p ?? {}), satir: String(i + 1), anahtar: ham.a } } : {}) } as KomutSonuc;
    const cakisma = ekleCakismasi(x.t, satirlar, s.a);
    if (cakisma) return cakisma.durum === "reddedildi" ? { ...cakisma, p: { ...(cakisma.p ?? {}), satir: String(i + 1), anahtar: ham.a } } : cakisma;
    satirlar = [...satirlar, { a: s.a, b: s.b }];
    yeniGecmis.unshift({ z: simdiMetni(ctx), kim: ctx.kim, ne: kaynakli(ctx, `Eklendi: ${s.goster}`, g.kaynak) });
  }
  if (x.t.tur === "oran") satirlar.sort((p, q) => p.a.localeCompare(q.a));
  return yaz(ctx, g.komutId, "Resmî tabloya değerler eklendi", x.t, { satirlar, elle: x.r.elle, gecmis: [...yeniGecmis, ...x.r.gecmis] }, `${g.satirlar.length} değer kaydedildi · ${x.t.baslik}`);
}

// ---------------------------------------------------------------- bulk approval of proposals (20-K-13)

/** One proposal as the screens hold it (`OneriSatiri` of `servis/resmiOran.ts`): the single command it would run and its input. */
export interface OneriIstegi {
  komut: "resmiTabloSatirEkle" | "resmiTabloSatirDuzelt";
  girdi: { tablo: string; a: string; b: string; kaynak: string; eskiA?: string; beklenenB?: string };
}
export interface OneriSonucu {
  sira: number;
  tablo: string;
  a: string;
  durum: "gecerli" | "bekliyor";
  kod?: string;
  /** Why it waits, in the lawyer's words. */
  neden?: string;
}

/** Runs the proposals one after the other on the tables in memory; each checked exactly as its single command would. */
function oneriKos(ctx: Baglam, oneriler: readonly OneriIstegi[], gecerlileriYaz: boolean): { sonuclar: OneriSonucu[]; durumlar: Map<string, { t: TabloTanimi; r: ResmiTablo; yeni: TabloDurumu }> } {
  const durumlar = new Map<string, { t: TabloTanimi; r: ResmiTablo; yeni: TabloDurumu }>();
  const sonuclar: OneriSonucu[] = [];
  let sira = 0;
  for (const o of oneriler) {
    sira += 1;
    const temel = { sira, tablo: o.girdi.tablo, a: o.girdi.a };
    let d = durumlar.get(o.girdi.tablo);
    if (!d) {
      const x = tabloAl(ctx, o.girdi.tablo);
      if (hataT(x)) {
        sonuclar.push({ ...temel, durum: "bekliyor", ...redNedeni(x) });
        continue;
      }
      d = { t: x.t, r: x.r, yeni: { satirlar: x.r.satirlar, gecmis: x.r.gecmis } };
    }
    const sonuc = o.komut === "resmiTabloSatirEkle"
      ? ekleUygula(ctx, d.t, { ...d.yeni, bozuk: d.r.bozuk }, o.girdi)
      : duzeltUygula(ctx, d.t, d.yeni, { eskiA: o.girdi.eskiA ?? o.girdi.a, a: o.girdi.a, b: o.girdi.b, ...(o.girdi.kaynak ? { kaynak: o.girdi.kaynak } : {}), ...(o.girdi.beklenenB !== undefined ? { beklenenB: o.girdi.beklenenB } : {}) });
    if ("durum" in sonuc) {
      sonuclar.push({ ...temel, durum: "bekliyor", ...redNedeni(sonuc) });
      continue;
    }
    durumlar.set(o.girdi.tablo, { ...d, yeni: sonuc });
    sonuclar.push({ ...temel, durum: "gecerli" });
  }
  void gecerlileriYaz;
  return { sonuclar, durumlar };
}

function redNedeni(r: KomutSonuc): { kod: string; neden: string } {
  return r.durum === "reddedildi" ? { kod: r.kod, neden: hataMetni(r.kod, r.p ?? {}) } : { kod: "plan", neden: "Beklenmedik yanıt." };
}

/** What each proposal would do, without writing: the list a person sees before the one confirmation. */
export function resmiOneriTopluDenetle(ctx: Baglam, oneriler: readonly OneriIstegi[]): OneriSonucu[] {
  return oneriKos(ctx, oneriler, true).sonuclar;
}

/**
 * Approves many proposals in ONE command (rule 5a): every proposal is applied as its single command would, one after the other
 * (a second proposal of the same table sees the first), and each leaves its own history line. By default one that cannot be
 * applied stops everything: nothing is written and the answer names it. With `gecerlileriYaz` the valid ones are written and
 * the others wait (`etkinlik`: "9 onaylandı · 1 bekliyor (neden)"). The caller checks the relay's current proposals first
 * (`oneriTopluDogrula` in `servis/resmiOran.ts`).
 */
export function resmiOneriTopluOnayla(ctx: Baglam, g: { komutId: string; oneriler: readonly OneriIstegi[]; gecerlileriYaz?: boolean }): KomutSonuc {
  if (g.oneriler.length === 0) return reddet("zorunlu_alan", ["oneriler"]);
  const { sonuclar, durumlar } = oneriKos(ctx, g.oneriler, g.gecerlileriYaz === true);
  const bekleyen = sonuclar.filter((x) => x.durum === "bekliyor");
  if (bekleyen.length > 0 && !g.gecerlileriYaz) {
    const b = bekleyen[0] as OneriSonucu;
    return reddet(hataKoduMu(b.kod ?? "") ? (b.kod as HataKodu) : "deger_gecersiz", undefined, { satir: String(b.sira), tablo: b.tablo, anahtar: b.a, bekleyen: String(bekleyen.length) });
  }
  const gecerli = sonuclar.filter((x) => x.durum === "gecerli").length;
  if (gecerli === 0) return reddet("degisiklik_yok");
  const adimlar: Adim[] = [];
  const kirli: Extract<KomutSonuc, { durum: "plan" }>["plan"]["kirli"] = [];
  let ilk: Extract<KomutSonuc, { durum: "plan" }> | null = null;
  for (const d of durumlar.values()) {
    if (d.yeni.satirlar === d.r.satirlar) continue;
    const r = yaz(ctx, g.komutId, "Resmî tablo önerileri onaylandı", d.t, { satirlar: d.yeni.satirlar, elle: d.r.elle, gecmis: d.yeni.gecmis }, "");
    if (r.durum !== "plan") return r;
    ilk ??= r;
    adimlar.push(...r.plan.adimlar);
    kirli.push(...r.plan.kirli);
  }
  if (!ilk) return reddet("degisiklik_yok");
  const ozet = `${gecerli} onaylandı${bekleyen.length ? ` · ${bekleyen.length} bekliyor (${bekleyen[0]?.neden ?? ""})` : ""}`;
  return { ...ilk, plan: { ...ilk.plan, adimlar, kirli }, etkinlik: `Resmî tablo önerileri · ${ozet}` };
}
