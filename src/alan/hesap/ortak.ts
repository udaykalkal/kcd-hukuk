import { kurusOku, type Kurus } from "../../cekirdek/para";
import { tarihOku } from "../../cekirdek/tarih";
import { tlMetni, yarimUzak, yuzdeAl, yuzdeMetni } from "../hukuk/hesap";

/**
 * What a calculator may read from the office's Resmî tablolar. Values are integers: kuruş for a lira value,
 * yüzde binde for a rate (16 % = 16 000). Nothing here holds a legal number; a missing value is `undefined`.
 */
export interface TabloOkuma {
  deger(tablo: string, ad: string): number | undefined;
  /** Dated rows of a rate table (`a` is an ISO day, `b` yüzde binde), oldest first. */
  oranlar(tablo: string): readonly { a: string; b: number }[];
  /** The day the office marked the table current (ISO), or null. */
  tarih(tablo: string): string | null;
  /** The value of `ad` on ONE named day (a collection's own day), or undefined when the table says nothing for that day (release 2.22, R-3). Absent on readers that know no days. */
  gundeDeger?(tablo: string, ad: string, gun: string): number | undefined;
  /** The day the tariff of `ad` in `tablo` is read on for this calculation (ISO): what `deger` uses. */
  okunanGun?(tablo: string, ad: string): string;
  /** The period(s) of a tariff table that this calculation actually read, in words ("01.01.2027 – 31.12.2027"), or undefined (an undated value, nothing read). */
  okunanDonem?(tablo: string): string | undefined;
}

/** One line of the working: the words, and the rule (article, table row) it comes from. */
export interface CiktiSatiri {
  metin: string;
  kural: string;
}

/** An offer the result carries instead of a figure: pressing it sets the form's field `alan` to `deger` and the calculation runs again. Nothing changes by itself. */
export interface HesapOnerisi {
  alan: string;
  deger: string;
  /** The button: "Tarifeye göre hesapla". */
  etiket: string;
  aciklama: string;
}

export interface HesapCikti {
  /** The figure, as the large text of the result card. */
  buyuk: string;
  alt?: string;
  ikinci?: string;
  ikinciAlt?: string;
  satirlar: CiktiSatiri[];
  dayanak: string[];
  uyarilar: string[];
  oneriler?: HesapOnerisi[];
}

/** `bekle`: nothing typed yet (quiet hint). `eksikTablo`: a table the office has not entered. */
export type HesapDonus = { ok: true; cikti: HesapCikti } | { ok: false; metin: string; bekle?: boolean; eksikTablo?: boolean };

export const bekle = (): HesapDonus => ({ ok: false, metin: "", bekle: true });
export const hata = (metin: string): HesapDonus => ({ ok: false, metin });

export const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

const bos = (m: string | undefined): boolean => m === undefined || m.trim() === "";

/** A lira amount typed by the lawyer. Blank is `null`; unreadable (or zero when not allowed) is `"hata"`. */
export function paraAl(m: string | undefined, sifirOlur = false): Kurus | null | "hata" {
  if (bos(m)) return null;
  const k = kurusOku(m ?? "");
  if (!k.ok || k.deger < 0 || (!sifirOlur && k.deger === 0)) return "hata";
  return k.deger;
}

/** "6" → 6000, "6,5" → 6500, at most three decimals; blank `null`. */
export function yuzdeAl3(m: string | undefined): number | null | "hata" {
  if (bos(m)) return null;
  const g = /^(\d+)(?:[,.](\d{1,3}))?$/.exec((m ?? "").trim());
  if (!g) return "hata";
  const yb = Number(g[1]) * 1000 + Number((g[2] ?? "").padEnd(3, "0"));
  return yb > 0 ? yb : "hata";
}

export function tamAl(m: string | undefined, alt = 0): number | null | "hata" {
  if (bos(m)) return null;
  if (!/^\d+$/.test((m ?? "").trim())) return "hata";
  const n = Number(m);
  return Number.isSafeInteger(n) && n >= alt ? n : "hata";
}

export function gunAl(m: string | undefined): string | null | "hata" {
  if (bos(m)) return null;
  const t = tarihOku((m ?? "").trim());
  return t.ok ? t.deger : "hata";
}

/** Days from `bas` to `bit` (both ISO). */
export function gunFarki(bas: string, bit: string): number {
  const f = (iso: string): number => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10))) / 86_400_000;
  return Math.round(f(bit) - f(bas));
}

/** `iso` plus `ay` months, keeping the day of the month; a day past the month's end becomes the month's last day. */
export function ayEkle(iso: string, ay: number): string {
  const a = Number(iso.slice(5, 7)) - 1 + ay;
  const yil = Number(iso.slice(0, 4)) + Math.floor(a / 12);
  const ayNo = ((a % 12) + 12) % 12;
  const son = new Date(Date.UTC(yil, ayNo + 1, 0)).getUTCDate();
  const gun = Math.min(Number(iso.slice(8, 10)), son);
  return `${String(yil).padStart(4, "0")}-${String(ayNo + 1).padStart(2, "0")}-${String(gun).padStart(2, "0")}`;
}

/** `k × pay / payda`, rounded once half away from zero; `null` when out of range. */
export function oranlaKurus(k: Kurus, pay: number, payda: number): Kurus | null {
  const s = yarimUzak(BigInt(k) * BigInt(pay), BigInt(payda));
  return s === null ? null : (s as Kurus);
}

export { tlMetni, yuzdeAl, yuzdeMetni };

/** One table the calculator needs, with the value names it reads. */
export interface Gereken {
  tablo: string;
  baslik: string;
  adlar: readonly string[];
}

/**
 * The plain sentence for a table the office has not entered: "<tablo> <yıl> girilmedi · yönetici girer".
 * Null when every value is there.
 */
export function eksikTablo(okuma: TabloOkuma, gerekenler: readonly Gereken[], yil: string): string | null {
  const eksikAd = (g: Gereken): string | undefined => g.adlar.find((a) => okuma.deger(g.tablo, a) === undefined);
  const eksik = gerekenler.filter((g) => eksikAd(g) !== undefined);
  if (eksik.length === 0) return null;
  // the year named is the year that was looked up (the day the tariff is read on), not the year of the button (R-19)
  return eksik.map((g) => `${g.baslik} ${okuma.okunanGun?.(g.tablo, eksikAd(g) ?? "")?.slice(0, 4) || yil} girilmedi · yönetici girer`).join("; ");
}

export function eksikSonuc(okuma: TabloOkuma, gerekenler: readonly Gereken[], yil: string): HesapDonus | null {
  const m = eksikTablo(okuma, gerekenler, yil);
  return m === null ? null : { ok: false, metin: m, eksikTablo: true };
}

/** The "Dayanak" line of a table: its name and the day it was marked current. */
export function dayanakSatiri(okuma: TabloOkuma, tablo: string, baslik: string): string {
  const t = okuma.tarih(tablo);
  // the period that was read is named too (R-20): the review stamp alone says nothing about which year's tariff was used
  const donem = okuma.okunanDonem?.(tablo);
  const on = donem ? `${baslik} · ${donem} dönemi` : baslik;
  return t ? `${on} · güncel olarak işaretli ${trGun(t)}` : `${on} · güncel olarak işaretlenmedi`;
}

// ----- tiered (nispi) fee scale: AAÜT and the arabuluculuk tariff both read their tiers like this -----

export interface Dilim {
  /** Width of the tier; null is the last tier, which takes whatever is left. */
  genislik: Kurus | null;
  oran: number;
}

export interface DilimSatiri {
  bas: Kurus;
  bit: Kurus;
  tutar: Kurus;
  oran: number;
  ucret: Kurus;
}

/** Each tier is rounded once; the fee is the sum. */
export function dilimliUcret(deger: Kurus, dilimler: readonly Dilim[]): { toplam: Kurus; satirlar: DilimSatiri[] } | null {
  const satirlar: DilimSatiri[] = [];
  let kalan: number = deger;
  let bas = 0;
  let toplam = 0;
  for (const d of dilimler) {
    if (kalan <= 0) break;
    const tutar = d.genislik === null ? kalan : Math.min(kalan, d.genislik);
    const ucret = yuzdeAl(tutar as Kurus, d.oran);
    if (ucret === null) return null;
    satirlar.push({ bas: bas as Kurus, bit: (bas + tutar) as Kurus, tutar: tutar as Kurus, oran: d.oran, ucret });
    toplam += ucret;
    bas += tutar;
    kalan -= tutar;
  }
  if (kalan > 0 || !Number.isSafeInteger(toplam)) return null;
  return { toplam: toplam as Kurus, satirlar };
}

/** Table names the tier scales use: "Dilim 1 tutarı", "Dilim 1 oranı" … and "Son dilim oranı". */
export const DILIM_SAYISI = 9;
export const dilimTutarAdi = (n: number): string => `Dilim ${n} tutarı`;
export const dilimOranAdi = (n: number): string => `Dilim ${n} oranı`;
export const SON_DILIM = "Son dilim oranı";

/** The tiers of a table; `null` when the table is not entered (no tier, a tier without its rate, or no last-tier rate). */
export function dilimleriOku(okuma: TabloOkuma, tablo: string): Dilim[] | null {
  const dilimler: Dilim[] = [];
  for (let n = 1; n <= DILIM_SAYISI; n++) {
    const t = okuma.deger(tablo, dilimTutarAdi(n));
    const o = okuma.deger(tablo, dilimOranAdi(n));
    if (t === undefined && o === undefined) break;
    if (t === undefined || o === undefined) return null;
    dilimler.push({ genislik: t as Kurus, oran: o });
  }
  const son = okuma.deger(tablo, SON_DILIM);
  if (son === undefined) return null;
  dilimler.push({ genislik: null, oran: son });
  return dilimler;
}

export function dilimSatirlari(satirlar: readonly DilimSatiri[], kural: string): CiktiSatiri[] {
  return satirlar.map((s, i) => ({
    metin: `${i + 1}. dilim: ${tlMetni(s.bas)} - ${tlMetni(s.bit)} arası ${tlMetni(s.tutar)} × ${yuzdeMetni(s.oran)} = ${tlMetni(s.ucret)}`,
    kural: `${kural} · ${i + 1}. dilim`,
  }));
}
