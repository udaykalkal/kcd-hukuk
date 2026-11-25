import { liraMetni, type Kurus } from "../../../cekirdek/para";
import { ayinSonGunu } from "../../../cekirdek/donem";
import type { Para } from "../../../alan/mali/tip";

/** The places of the Mali page, as the address names them (`#mali?s=ozet`). */
export const SEKMELER = [
  { id: "ozet", ad: "Özet" },
  { id: "gelir", ad: "Gelir" },
  { id: "masraf", ad: "Masraf" },
  { id: "anlasma", ad: "Anlaşmalar" },
  { id: "muvekkil", ad: "Müvekkile göre" },
] as const;
export type SekmeId = (typeof SEKMELER)[number]["id"];

export const DONEMLER = [
  { id: "buAy", ad: "Bu ay" },
  { id: "buYil", ad: "Bu yıl" },
  { id: "gecenYil", ad: "Geçen yıl" },
  { id: "tumu", ad: "Tümü" },
  { id: "aralik", ad: "İki tarih arası" },
] as const;
export type DonemId = (typeof DONEMLER)[number]["id"];

export type GorunumId = "muvekkil" | "dosya" | "ay";
export type ChipId = "hepsi" | "borclu" | "alacakli" | "hareketsiz";

/** Everything the Mali page keeps in its address: tab, period, filters, view, sort, search. */
export interface MaliDurum {
  sekme: SekmeId;
  donem: DonemId;
  bas: string;
  bit: string;
  buro: string[];
  sorumlu: string[];
  gorunum: GorunumId;
  chip: ChipId;
  sira: string;
  azalan: boolean;
  ara: string;
  /** The name the Eşleşmemiş pop-up is opened with (the Müvekkil page's link). */
  es: string | null;
  /** The Eşleşmemiş pop-up of the Gelir or Masraf tab is open. */
  p: boolean;
}

export const ILK_DURUM: MaliDurum = { sekme: "ozet", donem: "buYil", bas: "", bit: "", buro: [], sorumlu: [], gorunum: "muvekkil", chip: "hepsi", sira: "tahsilat", azalan: true, ara: "", es: null, p: false };

const sec = <T extends string>(l: readonly { id: T }[], v: string | null, yedek: T): T => l.find((x) => x.id === v)?.id ?? yedek;
const liste = (v: string | null): string[] => (v ? v.split("|").filter(Boolean) : []);

export function durumOku(hash: string): MaliDurum {
  const p = new URLSearchParams(hash.split("?")[1] ?? "");
  const es = p.get("e");
  // the old links (`?e=<ad>`, `?s=eslesmemis`) open the Gelir tab with the pop-up open
  const eski = es !== null || p.get("s") === "eslesmemis";
  return {
    sekme: eski ? "gelir" : sec(SEKMELER, p.get("s"), ILK_DURUM.sekme),
    p: eski || p.get("p") === "eslesmemis",
    donem: sec(DONEMLER, p.get("d"), ILK_DURUM.donem),
    bas: p.get("bas") ?? "",
    bit: p.get("bit") ?? "",
    buro: liste(p.get("buro")),
    sorumlu: liste(p.get("sor")),
    gorunum: (["muvekkil", "dosya", "ay"] as const).find((x) => x === p.get("g")) ?? ILK_DURUM.gorunum,
    chip: (["borclu", "alacakli", "hareketsiz"] as const).find((x) => x === p.get("c")) ?? "hepsi",
    sira: p.get("o") ?? ILK_DURUM.sira,
    azalan: p.get("y") !== "a",
    ara: p.get("q") ?? "",
    es,
  };
}

/** The address of a state: only what differs from the first state is written. */
export function durumAdresi(d: MaliDurum): string {
  const p = new URLSearchParams();
  if (d.sekme !== ILK_DURUM.sekme) p.set("s", d.sekme);
  if (d.donem !== ILK_DURUM.donem) p.set("d", d.donem);
  if (d.donem === "aralik") {
    if (d.bas) p.set("bas", d.bas);
    if (d.bit) p.set("bit", d.bit);
  }
  if (d.buro.length) p.set("buro", d.buro.join("|"));
  if (d.sorumlu.length) p.set("sor", d.sorumlu.join("|"));
  if (d.gorunum !== ILK_DURUM.gorunum) p.set("g", d.gorunum);
  if (d.chip !== "hepsi") p.set("c", d.chip);
  if (d.sira !== ILK_DURUM.sira) p.set("o", d.sira);
  if (!d.azalan) p.set("y", "a");
  if (d.ara) p.set("q", d.ara);
  if (d.p) p.set("p", "eslesmemis");
  if (d.es !== null && d.p) p.set("e", d.es);
  const s = p.toString();
  return s ? `#mali?${s}` : "#mali";
}

/** The first and last day of the chosen period; none is open on that side. */
export function donemAraligi(d: Pick<MaliDurum, "donem" | "bas" | "bit">, bugun: string): { bas?: string; bit?: string } {
  const yil = bugun.slice(0, 4);
  if (d.donem === "buAy") return { bas: `${bugun.slice(0, 7)}-01`, bit: ayinSonGunu(bugun.slice(0, 7)) };
  if (d.donem === "buYil") return { bas: `${yil}-01-01`, bit: `${yil}-12-31` };
  if (d.donem === "gecenYil") return { bas: `${Number(yil) - 1}-01-01`, bit: `${Number(yil) - 1}-12-31` };
  if (d.donem === "aralik") return { ...(d.bas ? { bas: d.bas } : {}), ...(d.bit ? { bit: d.bit } : {}) };
  return {};
}

const AY_ADI = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
/** "2026-02" → "Şubat 2026". */
export const ayAdi = (ay: string): string => (/^\d{4}-\d{2}$/.test(ay) ? `${AY_ADI[Number(ay.slice(5)) - 1] ?? ay.slice(5)} ${ay.slice(0, 4)}` : ay);
/** The short month for a chart axis: "Şub 26". */
export const ayKisa = (ay: string): string => `${(AY_ADI[Number(ay.slice(5)) - 1] ?? "").slice(0, 3)} ${ay.slice(2, 4)}`;
/** A day as "GG.AA.YYYY", a month-only row as "Şubat 2026", nothing as "". */
export const gunMetni = (tarih: string, ay = ""): string => (tarih ? `${tarih.slice(8, 10)}.${tarih.slice(5, 7)}.${tarih.slice(0, 4)}` : ay ? ayAdi(ay) : "");
/** The last movement of a group: a day, or "Kas 2026" for a row that has only a month. */
export const sonMetni = (s: string): string => (s.length === 7 ? `${(AY_ADI[Number(s.slice(5)) - 1] ?? "").slice(0, 3)} ${s.slice(0, 4)}` : gunMetni(s));

const birim = (k: string): string => (k === "TRY" ? "TL" : k);
/** "1.250,50 TL", or one amount per currency joined with " · "; "—" for nothing. */
export function paraMetni(p: Para): string {
  const l = Object.entries(p)
    .filter(([, v]) => v !== 0)
    .sort(([a], [b]) => (a === "TRY" ? -1 : b === "TRY" ? 1 : a.localeCompare(b)));
  return l.length === 0 ? "—" : l.map(([k, v]) => `${liraMetni(v as Kurus)} ${birim(k)}`).join(" · ");
}
export const kurusMetni = (k: number): string => (k === 0 ? "—" : `${liraMetni(k as Kurus)} TL`);
export const olumsuzMu = (p: Para | number): boolean => (typeof p === "number" ? p < 0 : Object.values(p).some((v) => v < 0));
/** The lira part of a per-currency amount, for sorting. */
export const lira = (p: Para): number => p.TRY ?? 0;

/** A figure with a value: an amount in at least one currency. */
export const paraVar = (p: Para): boolean => Object.values(p).some((v) => v !== 0);
export const paraEsit = (a: Para, b: Para): boolean => {
  const k = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...k].every((c) => (a[c] ?? 0) === (b[c] ?? 0));
};
