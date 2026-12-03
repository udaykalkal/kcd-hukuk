import { kurusOku, liraMetni, type Kurus } from "../../cekirdek/para";
import type { DosyaDeposu } from "../dosya/depo";
import type { HesapOkuma } from "../hukuk/hesapDonemi";
import {
  RESMI_TABLOLAR,
  endeksMetni,
  tabloBozukMu,
  tabloDegeriAyrinti,
  tabloDonemliMi,
  tabloGuncelGun,
  tabloOranSatirlari,
  tabloSonDonemi,
  type TabloDegeri,
} from "../hukuk/tablolar";
import { vergiSatirAdi } from "../hukuk/vergiTarifeYili";
import type { BilirkisiSatiri } from "../hukuk/bilirkisiTarife";
import { bilirkisiDonemi } from "../hukuk/bilirkisiTarife";
import { onaylariOku } from "../hukuk/onaylar";
import { tarifeGunuKurali, type TarifeGunuSonucu } from "../hukuk/tarifeGunu";
import { TARIFE_DONEMLI, TARIFE_YILLIK } from "../hukuk/tarifeSatiri";
import { yuzdeAl3, type TabloOkuma } from "./ortak";

/**
 * The one reader of the office tables for a calculation (contract C-tablo, task 20-K-03): every figure a calculator takes from
 * Resmî tablolar is asked here, with the calculation's deciding day, and is answered by `tabloDegeri`. It also keeps a list of
 * what it read (the table, the day, the period that answered): `okumalar()` is that list (contract C-sonuc).
 * `gun` is the calculation's deciding day. Nothing is guessed: a table that says nothing for the day gives `undefined`.
 */
export interface HesapOkumaci extends TabloOkuma {
  /** The deciding day of the calculation (ISO). */
  readonly gun: string;
  /** What the table says on a day (any day), recorded in `okumalar()` when it answers from a period of its own. */
  oku(tablo: string, gun: string, alan?: string): TabloDegeri | null;
  /** The value as the lawyer would type it (`335,20`, `36,5`), or undefined; a day after the last period gives undefined. */
  metin(tablo: string, gun: string, alan?: string): string | undefined;
  /** The rows of a rate table as lines `GG.AA.YYYY 36,5`, or undefined when it has none. */
  satirMetinleri(tablo: string): string | undefined;
  /** A table that holds at least one period row (`<start> – <end>`). */
  donemliMi(tablo: string): boolean;
  /** The stored value cannot be read. */
  bozukMu(tablo: string): boolean;
  /** The figure of the newest period of a period table (the screen that has no day asks it), as text. */
  enSonDonemMetni(tablo: string): string | undefined;
  /** The twelve monthly minimum wages of a year (each month wholly inside one period), or null if one is missing. */
  aylikAsgari(yil: string): Kurus[] | null;
  /** The expert-fee row of a category on a day. */
  bilirkisiSatiri(tur: string, gun: string): BilirkisiSatiri;
  /** Everything read so far. */
  okumalar(): HesapOkuma[];
  /** Tells the reader which day decides each tariff table for THIS calculation (`tarifeGunu`); without it every table is read on `gun`. */
  tarifeBagla(coz: (tablo: string, alan?: string) => TarifeGunuSonucu): void;
  /**
   * Temporary figures for THIS calculation (20-K-09): `"<tablo>|<değer adı>"` → the text the lawyer typed. They win over the
   * table for that value; what was used is listed by `geciciKullanilan()`, what cannot be read by `geciciGecersiz()`.
   */
  geciciBagla(degerler: Readonly<Record<string, string>>): void;
  geciciKullanilan(): string[];
  geciciGecersiz(): string[];
  /** The tariff-day rows a lawyer has confirmed (stored beside the data of `tarifeGunu.ts`). */
  tarifeOnaylari(): Record<string, unknown>;
  /** The tariff days the reads actually used (one per table and day), each with its reason and whether a lawyer confirmed the rule. */
  tarifeGunleri(): (TarifeGunuSonucu & { tablo: string })[];
}

/** A temporary flat rate holds from the earliest day a calculator accepts. */
const DUZ_ORAN_BAS = "1970-01-01";

/** yüzde binde → the text a lawyer types: 36 500 → `36,5`, 24 000 → `24`. */
export function oranYazisi(yb: number): string {
  const tam = Math.floor(yb / 1000);
  const kalan = String(yb % 1000).padStart(3, "0").replace(/0+$/, "");
  return kalan ? `${tam},${kalan}` : String(tam);
}
const trGun = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`;

/** How the page writes a stored number of a table: money as `335,20`, a rate as `36,5`, an index as `3150,10`. */
export function tabloSayisiMetni(tablo: string, ad: string, n: number): string {
  const t = RESMI_TABLOLAR.find((x) => x.ad === tablo);
  if (!t) return String(n);
  if (t.tur === "oran") return t.birim === "endeks" ? endeksMetni(n) : oranYazisi(n);
  return t.degerler?.find((v) => v.ad === vergiSatirAdi(tablo, ad))?.tur === "yuzde" ? oranYazisi(n) : liraMetni(n as Kurus);
}

export function tabloOkumaci(depo: DosyaDeposu, gun: string): HesapOkumaci {
  const okunan: HesapOkuma[] = [];
  const kaydet = (tablo: string, g: string, alan: string | undefined, t: TabloDegeri): void => {
    if (t.sonrasi) return;
    const o: HesapOkuma = { tablo, gun: g, ...(alan ? { alan } : {}), bas: t.donem.bas, ...(t.donem.bit ? { bit: t.donem.bit } : {}), deger: t.deger };
    if (!okunan.some((x) => x.tablo === o.tablo && x.gun === o.gun && x.alan === o.alan && x.bas === o.bas && x.bit === o.bit)) okunan.push(o);
  };
  let coz: ((tablo: string, alan?: string) => TarifeGunuSonucu) | null = null;
  const gunler: (TarifeGunuSonucu & { tablo: string })[] = [];
  /** The deciding day of a tariff table for this calculation (only the tables of the day table; others keep the day they were asked on). */
  const tarifeGunuBul = (tablo: string, alan: string | undefined, varsayilan: string): string => {
    if (!coz || !tarifeGunuKurali(tablo) || !(TARIFE_YILLIK.includes(tablo) || TARIFE_DONEMLI.includes(tablo))) return varsayilan;
    const r = coz(tablo, alan);
    if (!gunler.some((x) => x.tablo === tablo && x.gun === r.gun && x.neden === r.neden)) gunler.push({ tablo, ...r });
    return r.gun;
  };
  let gecici: Readonly<Record<string, string>> = {};
  const kullanilan: string[] = [];
  const gecersiz: string[] = [];
  /** The temporary figure for (tablo, ad), as the stored number, or undefined when none was given; a figure that cannot be read is listed. */
  const geciciBul = (tablo: string, ad: string): { var: boolean; deger?: number } => {
    const ham = gecici[`${tablo}|${ad}`];
    if (ham === undefined || ham.trim() === "") return { var: false };
    const t = RESMI_TABLOLAR.find((x) => x.ad === tablo);
    const ne = `${t?.baslik ?? tablo} · ${ad}`;
    const tur = t?.degerler?.find((v) => v.ad === vergiSatirAdi(tablo, ad))?.tur ?? (t?.tur === "oran" ? ("yuzde" as const) : undefined);
    const n = tur === "yuzde" ? yuzdeAl3(ham) : (() => { const k = kurusOku(ham.trim()); return k.ok && k.deger >= 0 ? k.deger : "hata"; })();
    if (n === null || n === "hata") {
      if (!gecersiz.includes(ne)) gecersiz.push(ne);
      return { var: true };
    }
    if (!kullanilan.includes(ne)) kullanilan.push(ne);
    return { var: true, deger: n };
  };
  const oku = (tablo: string, g: string, alan?: string): TabloDegeri | null => {
    const a = tabloDegeriAyrinti(depo, tablo, g, alan);
    if (a.durum !== "var") return null;
    kaydet(tablo, g, alan, a.deger);
    return a.deger;
  };
  const metin = (tablo: string, g: string, alan?: string): string | undefined => {
    const t = oku(tablo, tarifeGunuBul(tablo, alan, g), alan);
    return t && !t.sonrasi ? tabloSayisiMetni(tablo, alan ?? "", t.deger) : undefined;
  };
  return {
    gun,
    deger(tablo, ad) {
      const gb = geciciBul(tablo, ad);
      if (gb.var) return gb.deger;
      const t = oku(tablo, tarifeGunuBul(tablo, ad, gun), ad);
      return t && !t.sonrasi ? t.deger : undefined;
    },
    oranlar(tablo) {
      // a temporary flat rate for this calculation replaces the whole series (`<tablo>|oran`)
      const gb = geciciBul(tablo, "oran");
      if (gb.var) return gb.deger === undefined ? [] : [{ a: DUZ_ORAN_BAS, b: gb.deger }];
      const satirlar = tabloOranSatirlari(depo, tablo);
      if (satirlar.length > 0) oku(tablo, gun);
      return satirlar;
    },
    tarih: (tablo) => tabloGuncelGun(depo, tablo),
    gundeDeger(tablo, ad, g) {
      const gb = geciciBul(tablo, ad);
      if (gb.var) return gb.deger;
      const t = oku(tablo, g, ad);
      return t && !t.sonrasi ? t.deger : undefined;
    },
    okunanGun: (tablo, ad) => tarifeGunuBul(tablo, ad, gun),
    okunanDonem(tablo) {
      if (!tarifeGunuKurali(tablo)) return undefined;
      const d = [...new Set(okunan.filter((o) => o.tablo === tablo && !o.bas.startsWith("0001")).map((o) => (o.bit ? `${trGun(o.bas)} – ${trGun(o.bit)}` : `${trGun(o.bas)} ve sonrası`)))];
      return d.length > 0 ? d.join(" ve ") : undefined;
    },
    oku,
    metin,
    satirMetinleri(tablo) {
      const satirlar = tabloOranSatirlari(depo, tablo);
      if (satirlar.length === 0) return undefined;
      oku(tablo, gun);
      return satirlar.map((s) => `${trGun(s.a)} ${oranYazisi(s.b)}`).join("\n");
    },
    donemliMi: (tablo) => tabloDonemliMi(depo, tablo),
    bozukMu: (tablo) => tabloBozukMu(depo, tablo),
    enSonDonemMetni(tablo) {
      const d = tabloSonDonemi(depo, tablo);
      return d ? metin(tablo, d.bas) : undefined;
    },
    aylikAsgari(yil) {
      if (!/^\d{4}$/.test(yil)) return null;
      const aylar: Kurus[] = [];
      for (let ay = 1; ay <= 12; ay++) {
        const bas = `${yil}-${String(ay).padStart(2, "0")}-01`;
        const son = new Date(Date.UTC(Number(yil), ay, 0)).toISOString().slice(0, 10);
        const a = oku("asgari-ucret", bas, "Brüt asgari ücret");
        const b = oku("asgari-ucret", son, "Brüt asgari ücret");
        if (!a || !b || a.sonrasi || b.sonrasi || a.donem.bas !== b.donem.bas) return null;
        aylar.push(a.deger as Kurus);
      }
      return aylar;
    },
    bilirkisiSatiri(tur, g) {
      const a = tabloDegeriAyrinti(depo, "bilirkisi", g, tur);
      if (a.durum === "cakisma") return { durum: "cakisma" };
      if (a.durum === "yok" || a.deger.sonrasi) return { durum: "yok" };
      kaydet("bilirkisi", g, tur, a.deger);
      return { durum: "var", tutar: a.deger.deger, kaynak: bilirkisiDonemi(a.anahtar)?.kaynak ?? a.deger.kaynak };
    },
    okumalar: () => [...okunan],
    geciciBagla(d) {
      gecici = d;
    },
    geciciKullanilan: () => [...kullanilan],
    geciciGecersiz: () => [...gecersiz],
    tarifeBagla(c) {
      coz = c;
    },
    // only the days of tables that really answered (a table that is not entered is not "read on a day")
    tarifeGunleri: () => gunler.filter((g) => okunan.some((o) => o.tablo === g.tablo)),
    tarifeOnaylari: () => onaylariOku(depo, "tarife"),
  };
}
