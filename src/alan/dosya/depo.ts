import { kayitAnahtari, type KayitNo, type RowRef } from "../../cekirdek/kayit";
import type { OkunanKayit } from "../../veri/oku";
import type { Adim, Hucre } from "../../veri/plan";
import { arabulucuMu, birlestirildiMi, kapandiMi } from "../../sema/durumlar";
import { damga } from "../ortak";

/** One tab as a planner sees it: the records read, where the tab lives, and which fields it has no column for. */
export interface Tablo {
  /** The Drive id of the file and the tab's numeric sheet id: what a plan's references hold. */
  dosya: string;
  sekmeId: number;
  kayitlar: readonly OkunanKayit[];
  /** Fields of the schema with no column in the sheet: a plan that writes one is refused with `sutun_yok`. */
  eksik: ReadonlySet<string>;
  /** Numbers the removal log has retired. Their rows are left out of `kayitlar`, yet a new number must still pass them. */
  emekliNo?: ReadonlySet<string>;
}

export type DosyaTuru = "dava" | "icra" | "sorusturma" | "arabuluculuk";
export const DOSYA_TURLERI: readonly DosyaTuru[] = ["dava", "icra", "sorusturma", "arabuluculuk"];

/** What the dosya and müvekkil planners read. Built from the session's store, after a fresh read of the sheet (D-62). */
/** One bound ledger file of a year. */
export interface MasrafDefteri {
  defter: Tablo;
  /** The year of the ledger (its `masraf:<year>` role); null when unknown. */
  yil: number | null;
  yazilabilir: boolean;
}

/** What the masraf commands read. `defter`, `yil` and `yazilabilir` are those of the newest ledger. */
export interface MasrafDeposu {
  defter: Tablo;
  /** The year of the newest ledger file (its `masraf:<year>` role); null or absent when unknown. A later date needs that year's ledger to be opened first. */
  yil?: number | null;
  /** False for a live year ledger until the owner turns `masrafCanliYaz` on (Y-30) and for none the program opened itself: every writer refuses. */
  yazilabilir: boolean;
  /** Every bound ledger, newest first: an expense is written to the ledger of its own year and found by the ledger that holds it. */
  defterler?: readonly MasrafDefteri[];
  /** Clients whose lines are still in an old tab of their own (M-3). */
  eskiSekmede: ReadonlySet<string>;
  /** Clients that have a row in MÜVEKKİL BAKİYELERİ; undefined when that tab is not read. */
  bakiyeSatiri?: ReadonlySet<string>;
  /** The ÖDEYEN list: Büro, Müvekkil, the partner büro codes and `<ad> (şahsen)` for each active team member. */
  odeyenler: readonly string[];
}

export interface DosyaDeposu {
  dosyalar: Record<DosyaTuru, Tablo>;
  muvekkil: Tablo;
  /** Hearing rows, for the mirrors of K-095 (future rows only are rewritten). */
  durusma?: Tablo;
  /** Kayıt nos retired in each file's SİLİNENLER: never issued again. */
  emekli: { dosya: ReadonlySet<string>; muvekkil: ReadonlySet<string>; durusma: ReadonlySet<string> };
  /** The NUMARALAR floors. */
  tavan: { D: number; M: number; E: number };
  burolar: readonly string[];
  anaBuro: string;
  /** Short names of active team members. */
  ekip: readonly string[];
  /** Their full names by short name, for the writing rules. */
  ekipAdlari?: Readonly<Record<string, string>>;
  /** Every link to another record held by a live row of any bound tab. */
  referanslar: readonly Referans[];
  /** Clients that have an old per-client masraf tab: they cannot be merged (K-094). */
  eskiMasraf: ReadonlySet<string>;
  /** Instalments taken out (their rows stay in the tab), each with why: kept out of every plan, brought back with their agreement. */
  taksitKaldirilan?: readonly { kayit: OkunanKayit; neden: string }[];
  /** Removed records whose row still stands in its tab: "Kaldırılanlar" can bring them back. */
  kaldirilan?: readonly { tur: "dosya" | "muvekkil"; tablo: Tablo; kayit: OkunanKayit }[];
  /** Records whose row vanished from the sheet since this session read it (K-069): they can be brought back. */
  pasif: readonly PasifKayit[];
  /** Old `BİTEN {yıl}` tabs of the hearing file, by year: read and edited where they stand; no hearing is added to them. */
  biten: readonly { yil: number; tablo: Tablo }[];
  /** E-mail of the team members that have one, by short name (Q-20). */
  ekipEposta: Readonly<Record<string, string>>;
  /** The device tag of new hearing numbers (`E-0612-k2`). */
  cihazEki: string;
  /** The tabs of the application-records file that the kayıt commands write (yazışma, özet, emsal, hata). */
  kayitTablolari: Readonly<Partial<Record<"yazisma" | "ozet" | "emsal" | "hata" | "belge" | "gorev" | "sure", Tablo>>>;
  /** The tabs of the gelir file the money commands write. A tab whose schema has no stamp column says so in `eksik`. */
  gelirTablolari: Readonly<Partial<Record<"tahsilat" | "anlasma" | "taksit", Tablo>>>;
  /** The masraf ledger and what its commands check. Absent when the file has no ledger tab. */
  masraf?: MasrafDeposu;
  /** Drive folder ids bound for another büro: a place may never point at one. */
  yabanciKlasorler?: ReadonlySet<string>;
  /** The connection file's AYARLAR and EKİP rows: settings, team and the Resmî tablolar. Absent when the file has not got them. */
  baglantiTablolari?: Readonly<Partial<Record<"ayar" | "ekip", Tablo>>>;
  /** The floors of the numbers made for those tabs, by prefix (`YZ`, `EM`, `HT`). */
  seriTavan: Readonly<Record<string, number>>;
  /** The other readable tabs (notes, tahsilat…), so a plan that rewrites their rows can stamp them. */
  digerTablolar: readonly Tablo[];
}

/** One live row's link field and the kayıt nos in it (canonical), with the label next to it when the row has one. */
export interface Referans {
  /** The tab kind word (`DAVALAR`, `NOTLAR`…). */
  sekme: string;
  dosya: string;
  sekmeId: number;
  kayitNo: string;
  alan: string;
  numaralar: readonly string[];
  /** The cell as it reads, so a plan can compare and rewrite it. */
  ham: string;
  /** The `muvekkil` name label of the row, when it has one. */
  etiket: string | null;
}

export interface PasifKayit {
  tur: "dosya" | "muvekkil";
  kayitNo: string;
  dosya: string;
  sekmeId: number;
  /** The cells as last read, by field. */
  degerler: Readonly<Record<string, string>>;
}

export interface Baglam {
  simdi: Date;
  kim: string;
  /** Today in Istanbul, `YYYY-AA-GG`. */
  bugun: string;
  depo: DosyaDeposu;
}

export interface Bulunan {
  kayit: OkunanKayit;
  tablo: Tablo;
  tur: DosyaTuru;
}

/** The team as the writing rules want it: short name and full name. */
export const ekipUyeleri = (d: DosyaDeposu): { kisa: string; ad: string }[] => d.ekip.map((kisa) => ({ kisa, ad: d.ekipAdlari?.[kisa] ?? "" }));

export const metin = (k: OkunanKayit, alan: string): string => (k.alanlar[alan]?.ham ?? "").trim();

export function dosyaBul(depo: DosyaDeposu, no: string): Bulunan | null {
  const a = kayitAnahtari(no);
  for (const tur of DOSYA_TURLERI) {
    const kayit = depo.dosyalar[tur].kayitlar.find((k) => kayitAnahtari(k.kayitNo) === a);
    if (kayit) return { kayit, tablo: depo.dosyalar[tur], tur };
  }
  return null;
}

export function muvekkilBul(depo: DosyaDeposu, no: string): OkunanKayit | null {
  const a = kayitAnahtari(no);
  return depo.muvekkil.kayitlar.find((k) => kayitAnahtari(k.kayitNo) === a) ?? null;
}

/** The numbers of a link cell (`M-0037; M-0038`), main client first. */
export function baglantilar(k: OkunanKayit, alan: string): string[] {
  const d = k.alanlar[alan]?.deger;
  return Array.isArray(d) ? d.map(String) : metin(k, alan) ? metin(k, alan).split(/[\s;,]+/).filter(Boolean) : [];
}

export const refOf = (t: Tablo, no: string): RowRef => ({ dosya: t.dosya, sekmeId: t.sekmeId, kayitNo: no as KayitNo });

/** A cell as the plan's `once`: the text the sheet shows now (empty cell → empty text). */
export const once = (k: OkunanKayit, alan: string): string => metin(k, alan);

/** `yaz` of one row's cells. A cell that already holds the value is left out. */
export function yazAdimi(t: Tablo, k: OkunanKayit, degisiklikler: Record<string, string>): Adim | null {
  const hucreler: Hucre[] = [];
  for (const [alan, sonra] of Object.entries(degisiklikler)) {
    const eski = once(k, alan);
    if (eski === sonra) continue;
    hucreler.push({ alan, once: eski, sonra });
  }
  return hucreler.length ? { tur: "yaz", ref: refOf(t, k.kayitNo), hucreler } : null;
}

/** The stamp on every touched row whose tab has the column; a stamp is written, never compared. */
export function damgala(adimlar: Adim[], tablolar: readonly Tablo[], ctx: Baglam): Adim[] {
  const stamp = damga(ctx.simdi, ctx.kim);
  return adimlar.map((a) => {
    if (a.tur === "yaz") {
      const t = tablolar.find((x) => x.dosya === a.ref.dosya && x.sekmeId === a.ref.sekmeId);
      if (!t || t.eksik.has("guncelleme") || a.hucreler.some((h) => h.alan === "guncelleme")) return a;
      const k = t.kayitlar.find((x) => kayitAnahtari(x.kayitNo) === kayitAnahtari(a.ref.kayitNo));
      return { ...a, hucreler: [...a.hucreler, { alan: "guncelleme", once: k ? once(k, "guncelleme") : "", sonra: stamp }] };
    }
    if (a.tur === "ekle") {
      const t = tablolar.find((x) => x.dosya === a.sekme.dosya && x.sekmeId === a.sekme.sekmeId);
      if (!t || t.eksik.has("guncelleme")) return a;
      return { ...a, degerler: { ...a.degerler, guncelleme: stamp } };
    }
    return a;
  });
}

/** Next number of a prefix: one past the highest of the live rows, the retired numbers and the NUMARALAR floor. */
export function sonrakiNo(onek: "D" | "M", depo: DosyaDeposu): string {
  const sayilar: number[] = [onek === "D" ? depo.tavan.D : depo.tavan.M];
  const al = (n: string) => {
    const m = new RegExp(`^${onek}-(\\d+)`, "i").exec(n.trim());
    if (m?.[1]) sayilar.push(Number(m[1]));
  };
  if (onek === "D") {
    for (const tur of DOSYA_TURLERI) for (const k of depo.dosyalar[tur].kayitlar) al(k.kayitNo);
    for (const n of depo.emekli.dosya) al(n);
  } else {
    for (const k of depo.muvekkil.kayitlar) al(k.kayitNo);
    for (const n of depo.emekli.muvekkil) al(n);
  }
  return `${onek}-${String(Math.max(...sayilar) + 1).padStart(4, "0")}`;
}

/**
 * The müvekkil's counts: open dosyalar (Derdest, İstinaf, Yargıtay, Karara çıktı) and all. A dosya listing several clients
 * counts for each; a dosya merged into another (Birleştirildi) counts for nobody; a mediation dosya where we are the mediator (ROL ARABULUCU) is not counted.
 */
export function sayilar(depo: DosyaDeposu, m: string | readonly string[], haric: ReadonlySet<string> = new Set()): { derdest: number; toplam: number } {
  const a = new Set((typeof m === "string" ? [m] : m).map(kayitAnahtari));
  let derdest = 0;
  let toplam = 0;
  for (const tur of DOSYA_TURLERI) {
    for (const k of depo.dosyalar[tur].kayitlar) {
      if (haric.has(kayitAnahtari(k.kayitNo)) || birlestirildiMi(metin(k, "durum"))) continue;
      if (!baglantilar(k, "muvekkilNo").some((x) => a.has(kayitAnahtari(x)))) continue;
      if (tur === "arabuluculuk" && arabulucuMu(metin(k, "sifat"))) continue;
      toplam++;
      if (!kapandiMi(metin(k, "durum"))) derdest++;
    }
  }
  return { derdest, toplam };
}

export const kapaliMi = (k: OkunanKayit): boolean => kapandiMi(metin(k, "durum"));

/** The next number of a prefix: above the floor and every row of the tab, with this device's tag. */
export function yeniNo(ctx: Baglam, onek: string, t: Tablo): string {
  let en = ctx.depo.seriTavan[onek] ?? 0;
  for (const n of [...t.kayitlar.map((k) => k.kayitNo), ...(t.emekliNo ?? [])]) en = Math.max(en, Number(new RegExp(`^${onek}-(\\d+)`, "i").exec(n)?.[1] ?? 0));
  return `${onek}-${String(en + 1).padStart(4, "0")}-${ctx.depo.cihazEki}`;
}
